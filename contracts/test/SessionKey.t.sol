// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import {Base} from "./Base.t.sol";
import {IPayeeGuard} from "../src/interfaces/IPayeeGuard.sol";
import {
    ISessionKeyModule,
    PERMISSION_PAY,
    PERMISSION_HOLD
} from "../src/interfaces/ISessionKeyModule.sol";
import {SessionKeyModule} from "../src/SessionKeyModule.sol";
import {Owned} from "../src/libraries/Owned.sol";

contract SessionKeyTest is Base {
    function test_SessionIsActiveAfterGrant() public view {
        assertTrue(keys.isActive(agent));
        ISessionKeyModule.Session memory s = keys.session(agent);
        assertEq(s.spendCap, SESSION_CAP);
        assertEq(s.spent, 0);
        assertEq(s.permissions, PERMISSION_PAY | PERMISSION_HOLD);
    }

    function test_ExpiredSessionCannotPay() public {
        vm.warp(block.timestamp + 30 days);
        assertFalse(keys.isActive(agent));
        vm.expectRevert(
            abi.encodeWithSelector(
                ISessionKeyModule.SessionExpired.selector,
                agent
            )
        );
        _pay(ACME, acme, 10e18, _invoice(1));
    }

    function test_ExpiredSessionCannotHold() public {
        vm.warp(block.timestamp + 31 days);
        vm.expectRevert(
            abi.encodeWithSelector(
                ISessionKeyModule.SessionExpired.selector,
                agent
            )
        );
        _hold(ACME, acme, 10e18, _invoice(1), IPayeeGuard.HoldReason.Flagged);
    }

    function test_RevokedSessionIsDeadImmediately() public {
        _pay(ACME, acme, 10e18, _invoice(1));
        vm.prank(owner);
        keys.revoke(agent);
        assertFalse(keys.isActive(agent));
        vm.expectRevert(
            abi.encodeWithSelector(
                ISessionKeyModule.SessionRevokedError.selector,
                agent
            )
        );
        _pay(ACME, acme, 10e18, _invoice(2));
        vm.expectRevert(
            abi.encodeWithSelector(
                ISessionKeyModule.SessionRevokedError.selector,
                agent
            )
        );
        _hold(ACME, acme, 10e18, _invoice(3), IPayeeGuard.HoldReason.Flagged);
    }

    function test_UnknownKeyCannotAct() public {
        vm.prank(attacker);
        vm.expectRevert(
            abi.encodeWithSelector(
                ISessionKeyModule.UnknownSession.selector,
                attacker
            )
        );
        guard.pay(ACME, acme, 10e18, _invoice(1));
    }

    function test_HoldOnlyKeyCannotPay() public {
        address watcher = makeAddr("watcher");
        vm.prank(owner);
        keys.grant(
            watcher,
            uint64(block.timestamp + 1 days),
            PERMISSION_HOLD,
            0
        );

        vm.prank(watcher);
        vm.expectRevert(
            abi.encodeWithSelector(
                ISessionKeyModule.MissingPermission.selector,
                watcher,
                PERMISSION_PAY
            )
        );
        guard.pay(ACME, acme, 10e18, _invoice(1));

        vm.prank(watcher);
        guard.hold(
            ACME,
            acme,
            10e18,
            _invoice(1),
            IPayeeGuard.HoldReason.Flagged
        );
    }

    function test_PayOnlyKeyCannotHold() public {
        address payer = makeAddr("payer");
        vm.prank(owner);
        keys.grant(
            payer,
            uint64(block.timestamp + 1 days),
            PERMISSION_PAY,
            100e18
        );
        vm.prank(payer);
        vm.expectRevert(
            abi.encodeWithSelector(
                ISessionKeyModule.MissingPermission.selector,
                payer,
                PERMISSION_HOLD
            )
        );
        guard.hold(
            ACME,
            acme,
            10e18,
            _invoice(1),
            IPayeeGuard.HoldReason.Flagged
        );
    }

    function test_SessionSpendCapAccumulates() public {
        vm.startPrank(owner);
        keys.grant(
            agent,
            uint64(block.timestamp + 30 days),
            PERMISSION_PAY,
            1_500e18
        );
        vm.stopPrank();
        _pay(ACME, acme, 1_000e18, _invoice(1));
        vm.expectRevert(
            abi.encodeWithSelector(
                ISessionKeyModule.SpendCapExceeded.selector,
                agent,
                2_000e18,
                1_500e18
            )
        );
        _pay(ACME, acme, 1_000e18, _invoice(2));
        _pay(ACME, acme, 500e18, _invoice(3));
        assertEq(keys.session(agent).spent, 1_500e18);
    }

    function test_RegrantResetsSpentAndClearsRevocation() public {
        _pay(ACME, acme, 100e18, _invoice(1));
        vm.startPrank(owner);
        keys.revoke(agent);
        keys.grant(
            agent,
            uint64(block.timestamp + 1 days),
            PERMISSION_PAY,
            200e18
        );
        vm.stopPrank();
        assertTrue(keys.isActive(agent));
        assertEq(keys.session(agent).spent, 0);
    }

    function test_FailedPaymentDoesNotConsumeSessionCap() public {
        vm.prank(agent);
        try guard.pay(ACME, attacker, 100e18, _invoice(1)) {} catch {}
        assertEq(keys.session(agent).spent, 0);
    }

    function test_OnlyGuardCanAuthorize() public {
        vm.prank(agent);
        vm.expectRevert(ISessionKeyModule.NotGuard.selector);
        keys.authorize(agent, PERMISSION_PAY, 1);
    }

    function test_GuardCanOnlyBeSetOnce() public {
        vm.prank(owner);
        vm.expectRevert(ISessionKeyModule.GuardAlreadySet.selector);
        keys.setGuard(attacker);
    }

    function test_GrantValidation() public {
        vm.startPrank(owner);
        vm.expectRevert(ISessionKeyModule.InvalidKey.selector);
        keys.grant(
            address(0),
            uint64(block.timestamp + 1 days),
            PERMISSION_PAY,
            1
        );
        vm.expectRevert(ISessionKeyModule.InvalidKey.selector);
        keys.grant(owner, uint64(block.timestamp + 1 days), PERMISSION_PAY, 1);
        vm.expectRevert(ISessionKeyModule.InvalidExpiry.selector);
        keys.grant(attacker, uint64(block.timestamp), PERMISSION_PAY, 1);
        vm.expectRevert(ISessionKeyModule.InvalidPermissions.selector);
        keys.grant(attacker, uint64(block.timestamp + 1 days), 0, 1);
        vm.expectRevert(ISessionKeyModule.InvalidPermissions.selector);
        keys.grant(attacker, uint64(block.timestamp + 1 days), 4, 1);
        vm.stopPrank();
    }

    function test_RevokeUnknownKeyReverts() public {
        vm.prank(owner);
        vm.expectRevert(
            abi.encodeWithSelector(
                ISessionKeyModule.UnknownSession.selector,
                attacker
            )
        );
        keys.revoke(attacker);
    }

    function test_OnlyOwnerCanGrantAndRevoke() public {
        vm.startPrank(attacker);
        vm.expectRevert(Owned.NotOwner.selector);
        keys.grant(
            attacker,
            uint64(block.timestamp + 1 days),
            PERMISSION_PAY,
            1
        );
        vm.expectRevert(Owned.NotOwner.selector);
        keys.revoke(agent);
        vm.stopPrank();
    }

    function test_AgentCannotGrantItselfMoreAuthority() public {
        vm.startPrank(agent);
        vm.expectRevert(Owned.NotOwner.selector);
        keys.grant(
            agent,
            uint64(block.timestamp + 365 days),
            PERMISSION_PAY | PERMISSION_HOLD,
            type(uint128).max
        );
        vm.stopPrank();
    }

    function test_SessionKeyModuleDeploysWithOwnerOnly() public {
        SessionKeyModule fresh = new SessionKeyModule(owner);
        assertEq(fresh.guard(), address(0));
        vm.expectRevert(Owned.InvalidOwner.selector);
        new SessionKeyModule(address(0));
    }
}
