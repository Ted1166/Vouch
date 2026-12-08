// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import {Owned} from "./libraries/Owned.sol";
import {SafeToken} from "./libraries/SafeToken.sol";
import {IERC20} from "./interfaces/IERC20.sol";
import {IPayeeIdentity} from "./interfaces/IERC8004.sol";
import {IPayeeGuard} from "./interfaces/IPayeeGuard.sol";
import {IReceiptRegistry} from "./interfaces/IReceiptRegistry.sol";
import {
    ISessionKeyModule,
    PERMISSION_PAY,
    PERMISSION_HOLD
} from "./interfaces/ISessionKeyModule.sol";

contract PayeeGuard is Owned, IPayeeGuard {
    using SafeToken for IERC20;

    IERC20 public immutable token;
    ISessionKeyModule public immutable sessionKeys;
    IReceiptRegistry public immutable receipts;
    IPayeeIdentity public immutable identity;

    bool public paused;

    Policy private _policy;
    uint256 private _lock = 1;

    mapping(bytes32 => Vendor) private _vendors;
    mapping(bytes32 => Payment) private _payments;
    mapping(uint256 => uint256) private _spentByDay;

    modifier nonReentrant() {
        if (_lock != 1) revert Reentrancy();
        _lock = 2;
        _;
        _lock = 1;
    }

    modifier whenNotPaused() {
        if (paused) revert Paused();
        _;
    }

    constructor(
        address initialOwner,
        address token_,
        address sessionKeys_,
        address receipts_,
        address identity_,
        Policy memory initialPolicy
    ) Owned(initialOwner) {
        if (
            token_ == address(0) ||
            sessionKeys_ == address(0) ||
            receipts_ == address(0)
        ) {
            revert ZeroAddress();
        }
        token = IERC20(token_);
        sessionKeys = ISessionKeyModule(sessionKeys_);
        receipts = IReceiptRegistry(receipts_);
        identity = IPayeeIdentity(identity_);
        _setPolicy(initialPolicy);
    }

    function setPolicy(Policy calldata newPolicy) external onlyOwner {
        _setPolicy(newPolicy);
    }

    function pause() external onlyOwner {
        paused = true;
        emit PausedSet(true);
    }

    function unpause() external onlyOwner {
        paused = false;
        emit PausedSet(false);
    }

    function deposit(uint256 amount) external nonReentrant {
        if (amount == 0) revert ZeroAmount();
        token.safeTransferFrom(msg.sender, address(this), amount);
        emit Funded(msg.sender, amount);
    }

    function withdraw(
        address to,
        uint256 amount
    ) external onlyOwner nonReentrant {
        if (to == address(0)) revert ZeroAddress();
        if (amount == 0) revert ZeroAmount();
        token.safeTransfer(to, amount);
        emit Withdrawn(to, amount);
    }

    function proposePayee(
        bytes32 vendorId,
        address payee,
        uint256 identityId
    ) external onlyOwner {
        if (vendorId == bytes32(0)) revert InvalidVendor();
        Vendor storage v = _vendors[vendorId];
        if (
            payee == address(0) ||
            payee == address(this) ||
            payee == address(token) ||
            payee == v.payee
        ) {
            revert InvalidPayee();
        }
        bool verified = address(identity) != address(0) &&
            identity.isVerified(payee, identityId);
        if (_policy.requireVerifiedPayee && !verified)
            revert PayeeNotVerified(payee, identityId);
        uint64 eligibleAt = uint64(block.timestamp + _policy.timelock);
        v.pendingPayee = payee;
        v.pendingEligibleAt = eligibleAt;
        v.pendingIdentityId = identityId;
        v.pendingVerified = verified;
        emit PayeeProposed(vendorId, payee, eligibleAt, verified);
    }

    function confirmPayee(bytes32 vendorId) external onlyOwner {
        Vendor storage v = _vendors[vendorId];
        address pending = v.pendingPayee;
        if (pending == address(0)) revert NoPendingPayee(vendorId);
        if (block.timestamp < v.pendingEligibleAt)
            revert TimelockActive(v.pendingEligibleAt);
        address previous = v.payee;
        v.previousPayee = previous;
        v.payee = pending;
        v.payeeVerified = v.pendingVerified;
        v.activatedAt = uint64(block.timestamp);
        v.pendingPayee = address(0);
        v.pendingEligibleAt = 0;
        v.pendingIdentityId = 0;
        v.pendingVerified = false;
        emit PayeeConfirmed(vendorId, previous, pending);
    }

    function cancelPayee(bytes32 vendorId) external onlyOwner {
        Vendor storage v = _vendors[vendorId];
        address pending = v.pendingPayee;
        if (pending == address(0)) revert NoPendingPayee(vendorId);
        v.pendingPayee = address(0);
        v.pendingEligibleAt = 0;
        v.pendingIdentityId = 0;
        v.pendingVerified = false;
        emit PayeeCancelled(vendorId, pending);
    }

    function removePayee(bytes32 vendorId) external onlyOwner {
        Vendor storage v = _vendors[vendorId];
        address current = v.payee;
        if (current == address(0)) revert PayeeNotActive(vendorId);
        v.previousPayee = current;
        v.payee = address(0);
        v.payeeVerified = false;
        emit PayeeRemoved(vendorId, current);
    }

    function setVendorLimit(
        bytes32 vendorId,
        uint128 limit
    ) external onlyOwner {
        if (vendorId == bytes32(0)) revert InvalidVendor();
        _vendors[vendorId].limit = limit;
        emit VendorLimitSet(vendorId, limit);
    }

    function pay(
        bytes32 vendorId,
        address to,
        uint128 amount,
        bytes32 invoiceHash
    ) external nonReentrant whenNotPaused {
        sessionKeys.authorize(msg.sender, PERMISSION_PAY, amount);
        if (_payments[invoiceHash].status != PaymentStatus.None)
            revert DuplicateInvoice(invoiceHash);
        if (amount == 0) revert ZeroAmount();

        Vendor storage v = _vendors[vendorId];
        address expected = v.payee;
        if (expected == address(0)) revert PayeeNotActive(vendorId);
        if (to != expected) revert PayeeMismatch(expected, to);

        uint256 limit = _limitFor(v);
        if (amount > limit) revert OverInvoiceLimit(amount, limit);

        uint256 day = block.timestamp / 1 days;
        uint256 attempted = _spentByDay[day] + amount;
        if (attempted > _policy.dailyCap)
            revert DailyCapExceeded(attempted, _policy.dailyCap);
        _spentByDay[day] = attempted;

        _payments[invoiceHash] = Payment({
            vendorId: vendorId,
            payee: to,
            amount: amount,
            status: PaymentStatus.Paid,
            reason: HoldReason.None,
            createdAt: uint64(block.timestamp),
            decideBy: 0
        });

        token.safeTransfer(to, amount);
        receipts.record(
            invoiceHash,
            vendorId,
            to,
            amount,
            IReceiptRegistry.Decision.Paid,
            msg.sender
        );
        emit PaymentExecuted(invoiceHash, vendorId, to, amount, msg.sender);
    }

    function hold(
        bytes32 vendorId,
        address claimedPayee,
        uint128 amount,
        bytes32 invoiceHash,
        HoldReason reason
    ) external nonReentrant {
        sessionKeys.authorize(msg.sender, PERMISSION_HOLD, 0);
        if (_payments[invoiceHash].status != PaymentStatus.None)
            revert DuplicateInvoice(invoiceHash);
        if (amount == 0) revert ZeroAmount();
        if (vendorId == bytes32(0)) revert InvalidVendor();
        if (claimedPayee == address(0)) revert InvalidPayee();
        if (reason == HoldReason.None) revert InvalidReason();

        uint64 decideBy = uint64(block.timestamp + _policy.holdWindow);
        _payments[invoiceHash] = Payment({
            vendorId: vendorId,
            payee: claimedPayee,
            amount: amount,
            status: PaymentStatus.Held,
            reason: reason,
            createdAt: uint64(block.timestamp),
            decideBy: decideBy
        });

        receipts.record(
            invoiceHash,
            vendorId,
            claimedPayee,
            amount,
            IReceiptRegistry.Decision.Held,
            msg.sender
        );
        emit PaymentHeld(
            invoiceHash,
            vendorId,
            claimedPayee,
            amount,
            reason,
            decideBy
        );
    }

    function releaseHold(bytes32 invoiceHash) external onlyOwner nonReentrant {
        Payment storage p = _payments[invoiceHash];
        if (p.status != PaymentStatus.Held) revert NotHeld(invoiceHash);
        if (block.timestamp > p.decideBy) revert HoldWindowClosed(p.decideBy);

        address expected = _vendors[p.vendorId].payee;
        if (expected == address(0)) revert PayeeNotActive(p.vendorId);
        if (expected != p.payee) revert PayeeMismatch(expected, p.payee);

        p.status = PaymentStatus.Released;
        _spentByDay[block.timestamp / 1 days] += p.amount;

        token.safeTransfer(p.payee, p.amount);
        receipts.record(
            invoiceHash,
            p.vendorId,
            p.payee,
            p.amount,
            IReceiptRegistry.Decision.Released,
            msg.sender
        );
        emit HoldReleased(invoiceHash, p.vendorId, p.payee, p.amount);
    }

    function disputeHold(bytes32 invoiceHash) external onlyOwner {
        Payment storage p = _payments[invoiceHash];
        if (p.status != PaymentStatus.Held) revert NotHeld(invoiceHash);
        p.status = PaymentStatus.Disputed;
        receipts.record(
            invoiceHash,
            p.vendorId,
            p.payee,
            p.amount,
            IReceiptRegistry.Decision.Disputed,
            msg.sender
        );
        emit HoldDisputed(invoiceHash, p.vendorId);
    }

    function expireHold(bytes32 invoiceHash) external {
        Payment storage p = _payments[invoiceHash];
        if (p.status != PaymentStatus.Held) revert NotHeld(invoiceHash);
        if (block.timestamp <= p.decideBy) revert HoldWindowOpen(p.decideBy);
        p.status = PaymentStatus.Expired;
        receipts.record(
            invoiceHash,
            p.vendorId,
            p.payee,
            p.amount,
            IReceiptRegistry.Decision.Expired,
            msg.sender
        );
        emit HoldExpired(invoiceHash, p.vendorId);
    }

    function preflight(
        bytes32 vendorId,
        address to,
        uint128 amount,
        bytes32 invoiceHash
    ) external view returns (Verdict) {
        if (paused) return Verdict.Paused;
        if (_payments[invoiceHash].status != PaymentStatus.None)
            return Verdict.DuplicateInvoice;
        if (amount == 0) return Verdict.ZeroAmount;
        Vendor storage v = _vendors[vendorId];
        if (v.payee == address(0)) return Verdict.NoActivePayee;
        if (to != v.payee) return Verdict.PayeeMismatch;
        if (amount > _limitFor(v)) return Verdict.OverInvoiceLimit;
        if (_spentByDay[block.timestamp / 1 days] + amount > _policy.dailyCap)
            return Verdict.DailyCapExceeded;
        if (token.balanceOf(address(this)) < amount)
            return Verdict.InsufficientBalance;
        return Verdict.Approved;
    }

    function policy() external view returns (Policy memory) {
        return _policy;
    }

    function vendor(bytes32 vendorId) external view returns (Vendor memory) {
        return _vendors[vendorId];
    }

    function payment(
        bytes32 invoiceHash
    ) external view returns (Payment memory) {
        return _payments[invoiceHash];
    }

    function effectiveLimit(bytes32 vendorId) external view returns (uint256) {
        return _limitFor(_vendors[vendorId]);
    }

    function spentToday() public view returns (uint256) {
        return _spentByDay[block.timestamp / 1 days];
    }

    function remainingToday() external view returns (uint256) {
        uint256 spent = spentToday();
        return spent >= _policy.dailyCap ? 0 : _policy.dailyCap - spent;
    }

    function balance() external view returns (uint256) {
        return token.balanceOf(address(this));
    }

    function _limitFor(Vendor storage v) private view returns (uint256) {
        uint256 global = _policy.perInvoiceLimit;
        uint256 custom = v.limit;
        return custom != 0 && custom < global ? custom : global;
    }

    function _setPolicy(Policy memory p) private {
        if (
            p.perInvoiceLimit == 0 ||
            p.dailyCap < p.perInvoiceLimit ||
            p.holdWindow == 0
        ) revert InvalidPolicy();
        _policy = p;
        emit PolicyUpdated(
            p.perInvoiceLimit,
            p.dailyCap,
            p.timelock,
            p.holdWindow,
            p.requireVerifiedPayee
        );
    }
}
