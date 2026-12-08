// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import {Test} from "forge-std/Test.sol";
import {PayeeGuard} from "../src/PayeeGuard.sol";
import {SessionKeyModule} from "../src/SessionKeyModule.sol";
import {ReceiptRegistry} from "../src/ReceiptRegistry.sol";
import {PayeeIdentityAdapter} from "../src/PayeeIdentityAdapter.sol";
import {MockTUSD8} from "../src/mocks/MockTUSD8.sol";
import {MockIdentityRegistry} from "../src/mocks/MockIdentityRegistry.sol";
import {IPayeeGuard} from "../src/interfaces/IPayeeGuard.sol";
import {
    PERMISSION_PAY,
    PERMISSION_HOLD
} from "../src/interfaces/ISessionKeyModule.sol";

abstract contract Base is Test {
    PayeeGuard internal guard;
    SessionKeyModule internal keys;
    ReceiptRegistry internal registry;
    PayeeIdentityAdapter internal adapter;
    MockTUSD8 internal token;
    MockIdentityRegistry internal identityRegistry;

    address internal owner = makeAddr("owner");
    address internal agent = makeAddr("agent");
    address internal attacker = makeAddr("attacker");
    address internal acme = makeAddr("acme");
    address internal acmeNew = makeAddr("acmeNew");
    address internal northwind = makeAddr("northwind");

    bytes32 internal constant ACME = keccak256("acme-supplies");
    bytes32 internal constant NORTHWIND = keccak256("northwind-logistics");

    uint128 internal constant LIMIT = 1_000e18;
    uint128 internal constant CAP = 2_500e18;
    uint32 internal constant TIMELOCK = 1 days;
    uint32 internal constant HOLD_WINDOW = 3 days;
    uint128 internal constant SESSION_CAP = 5_000e18;
    uint256 internal constant FUNDING = 50_000e18;

    function setUp() public virtual {
        vm.warp(1_700_000_000);

        token = new MockTUSD8();
        identityRegistry = new MockIdentityRegistry();
        adapter = new PayeeIdentityAdapter(address(identityRegistry));
        keys = new SessionKeyModule(owner);
        registry = new ReceiptRegistry(owner);

        IPayeeGuard.Policy memory p = IPayeeGuard.Policy({
            perInvoiceLimit: LIMIT,
            dailyCap: CAP,
            timelock: TIMELOCK,
            holdWindow: HOLD_WINDOW,
            requireVerifiedPayee: false
        });
        guard = new PayeeGuard(
            owner,
            address(token),
            address(keys),
            address(registry),
            address(adapter),
            p
        );

        vm.startPrank(owner);
        keys.setGuard(address(guard));
        registry.setWriter(address(guard));
        keys.grant(
            agent,
            uint64(block.timestamp + 30 days),
            PERMISSION_PAY | PERMISSION_HOLD,
            SESSION_CAP
        );
        vm.stopPrank();

        token.mint(owner, FUNDING * 2);
        vm.startPrank(owner);
        token.approve(address(guard), type(uint256).max);
        guard.deposit(FUNDING);
        vm.stopPrank();

        _activate(ACME, acme);
    }

    function _activate(bytes32 vendorId, address payee) internal {
        vm.startPrank(owner);
        guard.proposePayee(vendorId, payee, 0);
        vm.warp(block.timestamp + TIMELOCK);
        guard.confirmPayee(vendorId);
        vm.stopPrank();
    }

    function _invoice(uint256 n) internal pure returns (bytes32) {
        return keccak256(abi.encodePacked("invoice", n));
    }

    function _pay(
        bytes32 vendorId,
        address to,
        uint128 amount,
        bytes32 invoiceHash
    ) internal {
        vm.prank(agent);
        guard.pay(vendorId, to, amount, invoiceHash);
    }

    function _hold(
        bytes32 vendorId,
        address to,
        uint128 amount,
        bytes32 invoiceHash,
        IPayeeGuard.HoldReason reason
    ) internal {
        vm.prank(agent);
        guard.hold(vendorId, to, amount, invoiceHash, reason);
    }
}
