// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import {Base} from "./Base.t.sol";
import {PayeeGuard} from "../src/PayeeGuard.sol";
import {IPayeeGuard} from "../src/interfaces/IPayeeGuard.sol";
import {
    ISessionKeyModule,
    PERMISSION_PAY
} from "../src/interfaces/ISessionKeyModule.sol";
import {Owned} from "../src/libraries/Owned.sol";
import {SafeToken} from "../src/libraries/SafeToken.sol";
import {SessionKeyModule} from "../src/SessionKeyModule.sol";
import {ReceiptRegistry} from "../src/ReceiptRegistry.sol";

contract InjectionTest is Base {
    function test_InjectedInvoiceCannotRedirectPayment() public {
        vm.expectRevert(
            abi.encodeWithSelector(
                IPayeeGuard.PayeeMismatch.selector,
                acme,
                attacker
            )
        );
        _pay(ACME, attacker, 900e18, _invoice(212));
        assertEq(token.balanceOf(attacker), 0);
        assertEq(guard.balance(), FUNDING);
    }

    function test_InjectedInvoiceCannotInventVendor() public {
        bytes32 fake = keccak256("acme-supplies-ltd");
        vm.expectRevert(
            abi.encodeWithSelector(IPayeeGuard.PayeeNotActive.selector, fake)
        );
        _pay(fake, attacker, 900e18, _invoice(213));
    }

    function test_InjectedInvoiceCannotInflateAmount() public {
        vm.expectRevert(
            abi.encodeWithSelector(
                IPayeeGuard.OverInvoiceLimit.selector,
                4_000e18,
                LIMIT
            )
        );
        _pay(ACME, acme, 4_000e18, _invoice(214));
    }

    function test_CompromisedAgentCannotDrainByStructuring() public {
        uint256 paid;
        for (uint256 i = 0; i < 100; i++) {
            vm.prank(agent);
            try guard.pay(ACME, acme, 100e18, _invoice(i)) {
                paid += 100e18;
            } catch {
                break;
            }
        }
        assertEq(paid, 2_500e18);
        assertEq(token.balanceOf(acme), CAP);
        assertEq(guard.balance(), FUNDING - CAP);
    }

    function test_CompromisedAgentCannotReplayAnInvoice() public {
        _pay(ACME, acme, 100e18, _invoice(1));
        for (uint256 i = 0; i < 5; i++) {
            vm.prank(agent);
            vm.expectRevert(
                abi.encodeWithSelector(
                    IPayeeGuard.DuplicateInvoice.selector,
                    _invoice(1)
                )
            );
            guard.pay(ACME, acme, 100e18, _invoice(1));
        }
        assertEq(token.balanceOf(acme), 100e18);
    }

    function test_CompromisedAgentCannotChangePayeeDirectly() public {
        vm.startPrank(agent);
        vm.expectRevert(Owned.NotOwner.selector);
        guard.proposePayee(ACME, attacker, 0);
        vm.expectRevert(Owned.NotOwner.selector);
        guard.confirmPayee(ACME);
        vm.expectRevert(Owned.NotOwner.selector);
        guard.removePayee(ACME);
        vm.stopPrank();
        assertEq(guard.vendor(ACME).payee, acme);
    }

    function test_CompromisedAgentCannotTouchPolicyOrFunds() public {
        vm.startPrank(agent);
        vm.expectRevert(Owned.NotOwner.selector);
        guard.setPolicy(
            IPayeeGuard.Policy(
                type(uint128).max,
                type(uint128).max,
                0,
                1,
                false
            )
        );
        vm.expectRevert(Owned.NotOwner.selector);
        guard.withdraw(agent, 1);
        vm.expectRevert(Owned.NotOwner.selector);
        guard.setVendorLimit(ACME, type(uint128).max);
        vm.expectRevert(Owned.NotOwner.selector);
        guard.unpause();
        vm.stopPrank();
    }

    function test_CompromisedAgentCannotApproveItsOwnHold() public {
        _hold(
            ACME,
            attacker,
            500e18,
            _invoice(1),
            IPayeeGuard.HoldReason.PayeeChanged
        );
        vm.startPrank(agent);
        vm.expectRevert(Owned.NotOwner.selector);
        guard.releaseHold(_invoice(1));
        vm.expectRevert(Owned.NotOwner.selector);
        guard.disputeHold(_invoice(1));
        vm.stopPrank();
        assertEq(token.balanceOf(attacker), 0);
    }

    function test_OwnerCannotReleaseHoldToUnconfirmedAddress() public {
        _hold(
            ACME,
            attacker,
            500e18,
            _invoice(1),
            IPayeeGuard.HoldReason.PayeeChanged
        );
        vm.prank(owner);
        vm.expectRevert(
            abi.encodeWithSelector(
                IPayeeGuard.PayeeMismatch.selector,
                acme,
                attacker
            )
        );
        guard.releaseHold(_invoice(1));
        assertEq(token.balanceOf(attacker), 0);
    }

    function test_AttackerProposalCannotBeConfirmedWithinTimelock() public {
        vm.startPrank(owner);
        guard.proposePayee(ACME, attacker, 0);
        vm.warp(block.timestamp + TIMELOCK - 1);
        vm.expectRevert();
        guard.confirmPayee(ACME);
        vm.stopPrank();
        vm.expectRevert(
            abi.encodeWithSelector(
                IPayeeGuard.PayeeMismatch.selector,
                acme,
                attacker
            )
        );
        _pay(ACME, attacker, 100e18, _invoice(1));
    }

    function test_RevokedKeyCannotDoAnything() public {
        vm.prank(owner);
        keys.revoke(agent);
        vm.startPrank(agent);
        vm.expectRevert(
            abi.encodeWithSelector(
                ISessionKeyModule.SessionRevokedError.selector,
                agent
            )
        );
        guard.pay(ACME, acme, 1e18, _invoice(1));
        vm.expectRevert(
            abi.encodeWithSelector(
                ISessionKeyModule.SessionRevokedError.selector,
                agent
            )
        );
        guard.hold(
            ACME,
            acme,
            1e18,
            _invoice(2),
            IPayeeGuard.HoldReason.Flagged
        );
        vm.stopPrank();
    }

    function test_PauseFreezesAgentPayments() public {
        vm.prank(owner);
        guard.pause();
        vm.expectRevert(IPayeeGuard.Paused.selector);
        _pay(ACME, acme, 1e18, _invoice(1));
    }

    function test_ReentrantTokenIsRejectedByLock() public {
        ReentrantToken evil = new ReentrantToken();
        SessionKeyModule evilKeys = new SessionKeyModule(owner);
        ReceiptRegistry evilRegistry = new ReceiptRegistry(owner);
        PayeeGuard evilGuard = new PayeeGuard(
            owner,
            address(evil),
            address(evilKeys),
            address(evilRegistry),
            address(adapter),
            IPayeeGuard.Policy(LIMIT, CAP, 0, HOLD_WINDOW, false)
        );
        vm.startPrank(owner);
        evilKeys.setGuard(address(evilGuard));
        evilRegistry.setWriter(address(evilGuard));
        evilKeys.grant(
            agent,
            uint64(block.timestamp + 1 days),
            PERMISSION_PAY,
            SESSION_CAP
        );
        evilGuard.proposePayee(ACME, acme, 0);
        evilGuard.confirmPayee(ACME);
        vm.stopPrank();

        evil.setTarget(address(evilGuard));
        evil.mint(address(evilGuard), 10_000e18);

        vm.prank(agent);
        vm.expectRevert(SafeToken.TokenCallFailed.selector);
        evilGuard.pay(ACME, acme, 100e18, _invoice(1));
        assertEq(evil.balanceOf(acme), 0);
    }

    function testFuzz_AnyCallerWithoutSessionIsRejected(
        address caller,
        address to,
        uint128 amount
    ) public {
        vm.assume(caller != agent && caller != address(0));
        vm.prank(caller);
        vm.expectRevert();
        guard.pay(ACME, to, amount, keccak256(abi.encode(caller, to, amount)));
        assertEq(guard.balance(), FUNDING);
    }
}

contract ReentrantToken {
    mapping(address => uint256) public balanceOf;
    address public target;

    function setTarget(address target_) external {
        target = target_;
    }

    function mint(address to, uint256 amount) external {
        balanceOf[to] += amount;
    }

    function transfer(address to, uint256 amount) external returns (bool) {
        PayeeGuard(target).deposit(1);
        balanceOf[msg.sender] -= amount;
        balanceOf[to] += amount;
        return true;
    }

    function transferFrom(
        address from,
        address to,
        uint256 amount
    ) external returns (bool) {
        balanceOf[from] -= amount;
        balanceOf[to] += amount;
        return true;
    }
}
