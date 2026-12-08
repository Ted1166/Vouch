// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

interface IPayeeGuard {
    struct Policy {
        uint128 perInvoiceLimit;
        uint128 dailyCap;
        uint32 timelock;
        uint32 holdWindow;
        bool requireVerifiedPayee;
    }

    struct Vendor {
        address payee;
        address pendingPayee;
        address previousPayee;
        uint64 activatedAt;
        uint64 pendingEligibleAt;
        uint128 limit;
        uint256 pendingIdentityId;
        bool payeeVerified;
        bool pendingVerified;
    }

    enum PaymentStatus {
        None,
        Paid,
        Held,
        Released,
        Disputed,
        Expired
    }

    enum HoldReason {
        None,
        PayeeChanged,
        PayeeUnknown,
        OverLimit,
        DailyCap,
        Flagged
    }

    enum Verdict {
        Approved,
        Paused,
        DuplicateInvoice,
        ZeroAmount,
        NoActivePayee,
        PayeeMismatch,
        OverInvoiceLimit,
        DailyCapExceeded,
        InsufficientBalance
    }

    struct Payment {
        bytes32 vendorId;
        address payee;
        uint128 amount;
        PaymentStatus status;
        HoldReason reason;
        uint64 createdAt;
        uint64 decideBy;
    }

    event PolicyUpdated(
        uint128 perInvoiceLimit,
        uint128 dailyCap,
        uint32 timelock,
        uint32 holdWindow,
        bool requireVerifiedPayee
    );
    event PayeeProposed(
        bytes32 indexed vendorId,
        address indexed payee,
        uint64 eligibleAt,
        bool verified
    );
    event PayeeConfirmed(
        bytes32 indexed vendorId,
        address indexed previousPayee,
        address indexed payee
    );
    event PayeeCancelled(bytes32 indexed vendorId, address indexed payee);
    event PayeeRemoved(bytes32 indexed vendorId, address indexed payee);
    event VendorLimitSet(bytes32 indexed vendorId, uint128 limit);
    event PaymentExecuted(
        bytes32 indexed invoiceHash,
        bytes32 indexed vendorId,
        address indexed payee,
        uint128 amount,
        address agent
    );
    event PaymentHeld(
        bytes32 indexed invoiceHash,
        bytes32 indexed vendorId,
        address indexed claimedPayee,
        uint128 amount,
        HoldReason reason,
        uint64 decideBy
    );
    event HoldReleased(
        bytes32 indexed invoiceHash,
        bytes32 indexed vendorId,
        address indexed payee,
        uint128 amount
    );
    event HoldDisputed(bytes32 indexed invoiceHash, bytes32 indexed vendorId);
    event HoldExpired(bytes32 indexed invoiceHash, bytes32 indexed vendorId);
    event Funded(address indexed from, uint256 amount);
    event Withdrawn(address indexed to, uint256 amount);
    event PausedSet(bool paused);

    error Paused();
    error Reentrancy();
    error ZeroAddress();
    error ZeroAmount();
    error InvalidVendor();
    error InvalidPolicy();
    error InvalidPayee();
    error PayeeNotVerified(address payee, uint256 identityId);
    error NoPendingPayee(bytes32 vendorId);
    error TimelockActive(uint64 eligibleAt);
    error PayeeNotActive(bytes32 vendorId);
    error PayeeMismatch(address expected, address provided);
    error OverInvoiceLimit(uint256 amount, uint256 limit);
    error DailyCapExceeded(uint256 attempted, uint256 cap);
    error DuplicateInvoice(bytes32 invoiceHash);
    error InvalidReason();
    error NotHeld(bytes32 invoiceHash);
    error HoldWindowClosed(uint64 decideBy);
    error HoldWindowOpen(uint64 decideBy);

    function pay(
        bytes32 vendorId,
        address to,
        uint128 amount,
        bytes32 invoiceHash
    ) external;
    function hold(
        bytes32 vendorId,
        address claimedPayee,
        uint128 amount,
        bytes32 invoiceHash,
        HoldReason reason
    ) external;
    function preflight(
        bytes32 vendorId,
        address to,
        uint128 amount,
        bytes32 invoiceHash
    ) external view returns (Verdict);
    function policy() external view returns (Policy memory);
    function vendor(bytes32 vendorId) external view returns (Vendor memory);
    function payment(
        bytes32 invoiceHash
    ) external view returns (Payment memory);
    function effectiveLimit(bytes32 vendorId) external view returns (uint256);
    function spentToday() external view returns (uint256);
    function remainingToday() external view returns (uint256);
}
