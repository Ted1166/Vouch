// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import {Base} from "./Base.t.sol";
import {PayeeGuard} from "../src/PayeeGuard.sol";
import {IPayeeGuard} from "../src/interfaces/IPayeeGuard.sol";
import {IReceiptRegistry} from "../src/interfaces/IReceiptRegistry.sol";
import {Owned} from "../src/libraries/Owned.sol";

contract PayeeGuardTest is Base {
    function test_PaysKnownPayeeUnderLimit() public {
        _pay(ACME, acme, 400e18, _invoice(1));
        assertEq(token.balanceOf(acme), 400e18);
        assertEq(guard.balance(), FUNDING - 400e18);
        assertEq(guard.spentToday(), 400e18);
        assertEq(
            uint8(guard.payment(_invoice(1)).status),
            uint8(IPayeeGuard.PaymentStatus.Paid)
        );
    }

    function test_PaymentWritesReceipt() public {
        _pay(ACME, acme, 400e18, _invoice(1));
        assertEq(registry.receiptCount(), 1);
        IReceiptRegistry.Receipt memory r = registry.getReceipt(0);
        assertEq(r.invoiceHash, _invoice(1));
        assertEq(r.vendorId, ACME);
        assertEq(r.payee, acme);
        assertEq(r.actor, agent);
        assertEq(r.amount, 400e18);
        assertEq(uint8(r.decision), uint8(IReceiptRegistry.Decision.Paid));
    }

    function test_RevertsOnUnknownVendor() public {
        vm.expectRevert(
            abi.encodeWithSelector(
                IPayeeGuard.PayeeNotActive.selector,
                NORTHWIND
            )
        );
        _pay(NORTHWIND, northwind, 10e18, _invoice(1));
    }

    function test_RevertsOnPayeeMismatch() public {
        vm.expectRevert(
            abi.encodeWithSelector(
                IPayeeGuard.PayeeMismatch.selector,
                acme,
                attacker
            )
        );
        _pay(ACME, attacker, 10e18, _invoice(1));
    }

    function test_RevertsOverInvoiceLimit() public {
        vm.expectRevert(
            abi.encodeWithSelector(
                IPayeeGuard.OverInvoiceLimit.selector,
                LIMIT + 1,
                LIMIT
            )
        );
        _pay(ACME, acme, LIMIT + 1, _invoice(1));
    }

    function test_AllowsExactInvoiceLimit() public {
        _pay(ACME, acme, LIMIT, _invoice(1));
        assertEq(token.balanceOf(acme), LIMIT);
    }

    function test_RevertsOnDailyCap() public {
        _pay(ACME, acme, 1_000e18, _invoice(1));
        _pay(ACME, acme, 1_000e18, _invoice(2));
        _pay(ACME, acme, 500e18, _invoice(3));
        vm.expectRevert(
            abi.encodeWithSelector(
                IPayeeGuard.DailyCapExceeded.selector,
                CAP + 1,
                CAP
            )
        );
        _pay(ACME, acme, 1, _invoice(4));
    }

    function test_DailyCapResetsNextDay() public {
        _pay(ACME, acme, 1_000e18, _invoice(1));
        _pay(ACME, acme, 1_000e18, _invoice(2));
        _pay(ACME, acme, 500e18, _invoice(3));
        vm.warp(block.timestamp + 1 days);
        _pay(ACME, acme, 1_000e18, _invoice(4));
        assertEq(guard.spentToday(), 1_000e18);
    }

    function test_RevertsOnDuplicateInvoice() public {
        _pay(ACME, acme, 10e18, _invoice(1));
        vm.expectRevert(
            abi.encodeWithSelector(
                IPayeeGuard.DuplicateInvoice.selector,
                _invoice(1)
            )
        );
        _pay(ACME, acme, 10e18, _invoice(1));
    }

    function test_RevertsOnZeroAmount() public {
        vm.expectRevert(IPayeeGuard.ZeroAmount.selector);
        _pay(ACME, acme, 0, _invoice(1));
    }

    function test_RevertsWhenPaused() public {
        vm.prank(owner);
        guard.pause();
        vm.expectRevert(IPayeeGuard.Paused.selector);
        _pay(ACME, acme, 10e18, _invoice(1));
        vm.prank(owner);
        guard.unpause();
        _pay(ACME, acme, 10e18, _invoice(1));
    }

    function test_RevertsWhenVaultUnderfunded() public {
        vm.prank(owner);
        guard.withdraw(owner, FUNDING - 5e18);
        vm.expectRevert();
        _pay(ACME, acme, 10e18, _invoice(1));
    }

    function test_VendorLimitLowersGlobalLimit() public {
        vm.prank(owner);
        guard.setVendorLimit(ACME, 100e18);
        assertEq(guard.effectiveLimit(ACME), 100e18);
        vm.expectRevert(
            abi.encodeWithSelector(
                IPayeeGuard.OverInvoiceLimit.selector,
                101e18,
                100e18
            )
        );
        _pay(ACME, acme, 101e18, _invoice(1));
    }

    function test_VendorLimitCannotRaiseGlobalLimit() public {
        vm.prank(owner);
        guard.setVendorLimit(ACME, LIMIT * 10);
        assertEq(guard.effectiveLimit(ACME), LIMIT);
    }

    function test_NewPayeeRequiresTimelock() public {
        vm.startPrank(owner);
        guard.proposePayee(NORTHWIND, northwind, 0);
        uint64 eligibleAt = guard.vendor(NORTHWIND).pendingEligibleAt;
        vm.expectRevert(
            abi.encodeWithSelector(
                IPayeeGuard.TimelockActive.selector,
                eligibleAt
            )
        );
        guard.confirmPayee(NORTHWIND);
        vm.stopPrank();
    }

    function test_NewPayeeCannotBePaidBeforeConfirmation() public {
        vm.prank(owner);
        guard.proposePayee(NORTHWIND, northwind, 0);
        vm.warp(block.timestamp + TIMELOCK + 1);
        vm.expectRevert(
            abi.encodeWithSelector(
                IPayeeGuard.PayeeNotActive.selector,
                NORTHWIND
            )
        );
        _pay(NORTHWIND, northwind, 10e18, _invoice(1));
    }

    function test_ConfirmAfterTimelockActivatesPayee() public {
        _activate(NORTHWIND, northwind);
        _pay(NORTHWIND, northwind, 10e18, _invoice(1));
        assertEq(token.balanceOf(northwind), 10e18);
    }

    function test_PayeeChangeKeepsOldPayeeActiveUntilConfirmed() public {
        vm.prank(owner);
        guard.proposePayee(ACME, acmeNew, 0);
        vm.warp(block.timestamp + TIMELOCK + 1);

        vm.expectRevert(
            abi.encodeWithSelector(
                IPayeeGuard.PayeeMismatch.selector,
                acme,
                acmeNew
            )
        );
        _pay(ACME, acmeNew, 10e18, _invoice(1));

        _pay(ACME, acme, 10e18, _invoice(2));
        assertEq(token.balanceOf(acme), 10e18);
    }

    function test_PayeeChangeAfterConfirmationRoutesToNewAddress() public {
        _activate(ACME, acmeNew);
        IPayeeGuard.Vendor memory v = guard.vendor(ACME);
        assertEq(v.payee, acmeNew);
        assertEq(v.previousPayee, acme);
        assertEq(v.activatedAt, block.timestamp);

        vm.expectRevert(
            abi.encodeWithSelector(
                IPayeeGuard.PayeeMismatch.selector,
                acmeNew,
                acme
            )
        );
        _pay(ACME, acme, 10e18, _invoice(1));
        _pay(ACME, acmeNew, 10e18, _invoice(2));
    }

    function test_ReproposalRestartsTimelock() public {
        vm.startPrank(owner);
        guard.proposePayee(ACME, acmeNew, 0);
        vm.warp(block.timestamp + TIMELOCK - 1);
        guard.proposePayee(ACME, northwind, 0);
        vm.warp(block.timestamp + 2);
        vm.expectRevert();
        guard.confirmPayee(ACME);
        vm.stopPrank();
    }

    function test_CancelPendingPayee() public {
        vm.startPrank(owner);
        guard.proposePayee(ACME, acmeNew, 0);
        guard.cancelPayee(ACME);
        vm.expectRevert(
            abi.encodeWithSelector(IPayeeGuard.NoPendingPayee.selector, ACME)
        );
        guard.confirmPayee(ACME);
        vm.stopPrank();
        assertEq(guard.vendor(ACME).payee, acme);
    }

    function test_RemovePayeeStopsPayments() public {
        vm.prank(owner);
        guard.removePayee(ACME);
        vm.expectRevert(
            abi.encodeWithSelector(IPayeeGuard.PayeeNotActive.selector, ACME)
        );
        _pay(ACME, acme, 10e18, _invoice(1));
    }

    function test_ProposeRejectsInvalidPayees() public {
        vm.startPrank(owner);
        vm.expectRevert(IPayeeGuard.InvalidPayee.selector);
        guard.proposePayee(ACME, address(0), 0);
        vm.expectRevert(IPayeeGuard.InvalidPayee.selector);
        guard.proposePayee(ACME, acme, 0);
        vm.expectRevert(IPayeeGuard.InvalidPayee.selector);
        guard.proposePayee(ACME, address(guard), 0);
        vm.expectRevert(IPayeeGuard.InvalidVendor.selector);
        guard.proposePayee(bytes32(0), northwind, 0);
        vm.stopPrank();
    }

    function test_AgentHoldMovesNoFunds() public {
        _hold(
            ACME,
            acmeNew,
            300e18,
            _invoice(1),
            IPayeeGuard.HoldReason.PayeeChanged
        );
        IPayeeGuard.Payment memory p = guard.payment(_invoice(1));
        assertEq(uint8(p.status), uint8(IPayeeGuard.PaymentStatus.Held));
        assertEq(uint8(p.reason), uint8(IPayeeGuard.HoldReason.PayeeChanged));
        assertEq(p.decideBy, block.timestamp + HOLD_WINDOW);
        assertEq(guard.balance(), FUNDING);
        assertEq(token.balanceOf(acmeNew), 0);
        assertEq(guard.spentToday(), 0);
    }

    function test_HoldValidatesInput() public {
        vm.startPrank(agent);
        vm.expectRevert(IPayeeGuard.ZeroAmount.selector);
        guard.hold(ACME, acme, 0, _invoice(1), IPayeeGuard.HoldReason.Flagged);
        vm.expectRevert(IPayeeGuard.InvalidReason.selector);
        guard.hold(ACME, acme, 1, _invoice(1), IPayeeGuard.HoldReason.None);
        vm.expectRevert(IPayeeGuard.InvalidPayee.selector);
        guard.hold(
            ACME,
            address(0),
            1,
            _invoice(1),
            IPayeeGuard.HoldReason.Flagged
        );
        vm.expectRevert(IPayeeGuard.InvalidVendor.selector);
        guard.hold(
            bytes32(0),
            acme,
            1,
            _invoice(1),
            IPayeeGuard.HoldReason.Flagged
        );
        vm.stopPrank();
    }

    function test_HoldBlocksDuplicateInvoice() public {
        _hold(ACME, acme, 10e18, _invoice(1), IPayeeGuard.HoldReason.OverLimit);
        vm.expectRevert(
            abi.encodeWithSelector(
                IPayeeGuard.DuplicateInvoice.selector,
                _invoice(1)
            )
        );
        _pay(ACME, acme, 10e18, _invoice(1));
    }

    function test_OwnerReleasesHeldPaymentAboveLimit() public {
        _hold(
            ACME,
            acme,
            1_800e18,
            _invoice(1),
            IPayeeGuard.HoldReason.OverLimit
        );
        vm.prank(owner);
        guard.releaseHold(_invoice(1));
        assertEq(token.balanceOf(acme), 1_800e18);
        assertEq(guard.spentToday(), 1_800e18);
        assertEq(
            uint8(guard.payment(_invoice(1)).status),
            uint8(IPayeeGuard.PaymentStatus.Released)
        );
    }

    function test_ReleaseRequiresClaimedPayeeToBeActive() public {
        _hold(
            ACME,
            acmeNew,
            100e18,
            _invoice(1),
            IPayeeGuard.HoldReason.PayeeChanged
        );
        vm.prank(owner);
        vm.expectRevert(
            abi.encodeWithSelector(
                IPayeeGuard.PayeeMismatch.selector,
                acme,
                acmeNew
            )
        );
        guard.releaseHold(_invoice(1));

        _activate(ACME, acmeNew);
        vm.prank(owner);
        guard.releaseHold(_invoice(1));
        assertEq(token.balanceOf(acmeNew), 100e18);
    }

    function test_ReleaseAfterWindowReverts() public {
        _hold(
            ACME,
            acme,
            100e18,
            _invoice(1),
            IPayeeGuard.HoldReason.OverLimit
        );
        uint64 decideBy = guard.payment(_invoice(1)).decideBy;
        vm.warp(uint256(decideBy) + 1);
        vm.prank(owner);
        vm.expectRevert(
            abi.encodeWithSelector(
                IPayeeGuard.HoldWindowClosed.selector,
                decideBy
            )
        );
        guard.releaseHold(_invoice(1));
    }

    function test_DisputeClosesHold() public {
        _hold(
            ACME,
            acmeNew,
            100e18,
            _invoice(1),
            IPayeeGuard.HoldReason.PayeeChanged
        );
        vm.prank(owner);
        guard.disputeHold(_invoice(1));
        assertEq(
            uint8(guard.payment(_invoice(1)).status),
            uint8(IPayeeGuard.PaymentStatus.Disputed)
        );
        vm.prank(owner);
        vm.expectRevert(
            abi.encodeWithSelector(IPayeeGuard.NotHeld.selector, _invoice(1))
        );
        guard.releaseHold(_invoice(1));
    }

    function test_AnyoneCanExpireAfterWindow() public {
        _hold(
            ACME,
            acme,
            100e18,
            _invoice(1),
            IPayeeGuard.HoldReason.OverLimit
        );
        uint64 decideBy = guard.payment(_invoice(1)).decideBy;

        vm.expectRevert(
            abi.encodeWithSelector(
                IPayeeGuard.HoldWindowOpen.selector,
                decideBy
            )
        );
        guard.expireHold(_invoice(1));

        vm.warp(uint256(decideBy) + 1);
        vm.prank(attacker);
        guard.expireHold(_invoice(1));
        assertEq(
            uint8(guard.payment(_invoice(1)).status),
            uint8(IPayeeGuard.PaymentStatus.Expired)
        );
        assertEq(guard.balance(), FUNDING);
    }

    function test_OwnerReleaseWorksWhilePaused() public {
        _hold(
            ACME,
            acme,
            100e18,
            _invoice(1),
            IPayeeGuard.HoldReason.OverLimit
        );
        vm.startPrank(owner);
        guard.pause();
        guard.releaseHold(_invoice(1));
        vm.stopPrank();
        assertEq(token.balanceOf(acme), 100e18);
    }

    function test_AgentCanHoldWhilePaused() public {
        vm.prank(owner);
        guard.pause();
        _hold(ACME, acme, 100e18, _invoice(1), IPayeeGuard.HoldReason.Flagged);
        assertEq(
            uint8(guard.payment(_invoice(1)).status),
            uint8(IPayeeGuard.PaymentStatus.Held)
        );
    }

    function test_ReceiptTrailForHoldAndRelease() public {
        _hold(
            ACME,
            acme,
            100e18,
            _invoice(1),
            IPayeeGuard.HoldReason.OverLimit
        );
        vm.prank(owner);
        guard.releaseHold(_invoice(1));
        uint256[] memory ids = registry.invoiceReceiptIds(_invoice(1));
        assertEq(ids.length, 2);
        assertEq(
            uint8(registry.getReceipt(ids[0]).decision),
            uint8(IReceiptRegistry.Decision.Held)
        );
        assertEq(
            uint8(registry.getReceipt(ids[1]).decision),
            uint8(IReceiptRegistry.Decision.Released)
        );
        assertEq(registry.getReceipt(ids[1]).actor, owner);
    }

    function test_PreflightMirrorsEnforcement() public {
        assertEq(
            uint8(guard.preflight(ACME, acme, 10e18, _invoice(1))),
            uint8(IPayeeGuard.Verdict.Approved)
        );
        assertEq(
            uint8(guard.preflight(ACME, attacker, 10e18, _invoice(1))),
            uint8(IPayeeGuard.Verdict.PayeeMismatch)
        );
        assertEq(
            uint8(guard.preflight(NORTHWIND, northwind, 10e18, _invoice(1))),
            uint8(IPayeeGuard.Verdict.NoActivePayee)
        );
        assertEq(
            uint8(guard.preflight(ACME, acme, LIMIT + 1, _invoice(1))),
            uint8(IPayeeGuard.Verdict.OverInvoiceLimit)
        );
        assertEq(
            uint8(guard.preflight(ACME, acme, 0, _invoice(1))),
            uint8(IPayeeGuard.Verdict.ZeroAmount)
        );
        _pay(ACME, acme, 10e18, _invoice(1));
        assertEq(
            uint8(guard.preflight(ACME, acme, 10e18, _invoice(1))),
            uint8(IPayeeGuard.Verdict.DuplicateInvoice)
        );
        vm.prank(owner);
        guard.pause();
        assertEq(
            uint8(guard.preflight(ACME, acme, 10e18, _invoice(2))),
            uint8(IPayeeGuard.Verdict.Paused)
        );
    }

    function test_PreflightReportsDailyCapAndBalance() public {
        _pay(ACME, acme, 1_000e18, _invoice(1));
        _pay(ACME, acme, 1_000e18, _invoice(2));
        _pay(ACME, acme, 500e18, _invoice(3));
        assertEq(
            uint8(guard.preflight(ACME, acme, 1, _invoice(4))),
            uint8(IPayeeGuard.Verdict.DailyCapExceeded)
        );
        assertEq(guard.remainingToday(), 0);

        vm.warp(block.timestamp + 1 days);
        uint256 remaining = guard.balance();
        vm.prank(owner);
        guard.withdraw(owner, remaining);
        assertEq(
            uint8(guard.preflight(ACME, acme, 1, _invoice(5))),
            uint8(IPayeeGuard.Verdict.InsufficientBalance)
        );
    }

    function test_OnlyOwnerFunctions() public {
        bytes[] memory calls = new bytes[](11);
        IPayeeGuard.Policy memory p = guard.policy();
        calls[0] = abi.encodeCall(PayeeGuard.setPolicy, (p));
        calls[1] = abi.encodeCall(PayeeGuard.pause, ());
        calls[2] = abi.encodeCall(PayeeGuard.unpause, ());
        calls[3] = abi.encodeCall(PayeeGuard.withdraw, (attacker, 1));
        calls[4] = abi.encodeCall(PayeeGuard.proposePayee, (ACME, attacker, 0));
        calls[5] = abi.encodeCall(PayeeGuard.confirmPayee, (ACME));
        calls[6] = abi.encodeCall(PayeeGuard.cancelPayee, (ACME));
        calls[7] = abi.encodeCall(PayeeGuard.removePayee, (ACME));
        calls[8] = abi.encodeCall(PayeeGuard.setVendorLimit, (ACME, 1));
        calls[9] = abi.encodeCall(PayeeGuard.releaseHold, (_invoice(1)));
        calls[10] = abi.encodeCall(PayeeGuard.disputeHold, (_invoice(1)));
        for (uint256 i = 0; i < calls.length; i++) {
            vm.prank(agent);
            (bool ok, bytes memory data) = address(guard).call(calls[i]);
            assertFalse(ok);
            assertEq(bytes4(data), Owned.NotOwner.selector);
        }
    }

    function test_SetPolicyValidation() public {
        vm.startPrank(owner);
        vm.expectRevert(IPayeeGuard.InvalidPolicy.selector);
        guard.setPolicy(
            IPayeeGuard.Policy(0, CAP, TIMELOCK, HOLD_WINDOW, false)
        );
        vm.expectRevert(IPayeeGuard.InvalidPolicy.selector);
        guard.setPolicy(
            IPayeeGuard.Policy(LIMIT, LIMIT - 1, TIMELOCK, HOLD_WINDOW, false)
        );
        vm.expectRevert(IPayeeGuard.InvalidPolicy.selector);
        guard.setPolicy(IPayeeGuard.Policy(LIMIT, CAP, TIMELOCK, 0, false));
        guard.setPolicy(
            IPayeeGuard.Policy(LIMIT * 2, CAP * 2, 0, 1 days, true)
        );
        vm.stopPrank();
        assertEq(guard.policy().perInvoiceLimit, LIMIT * 2);
        assertTrue(guard.policy().requireVerifiedPayee);
    }

    function test_RequireVerifiedPayeeUsesIdentityRegistry() public {
        vm.startPrank(owner);
        guard.setPolicy(
            IPayeeGuard.Policy(LIMIT, CAP, TIMELOCK, HOLD_WINDOW, true)
        );
        vm.expectRevert(
            abi.encodeWithSelector(
                IPayeeGuard.PayeeNotVerified.selector,
                northwind,
                7
            )
        );
        guard.proposePayee(NORTHWIND, northwind, 7);
        vm.stopPrank();

        identityRegistry.register(northwind, 7, "ipfs://northwind");
        vm.startPrank(owner);
        guard.proposePayee(NORTHWIND, northwind, 7);
        vm.warp(block.timestamp + TIMELOCK);
        guard.confirmPayee(NORTHWIND);
        vm.stopPrank();
        assertTrue(guard.vendor(NORTHWIND).payeeVerified);
    }

    function test_VerifiedFlagRecordedWithoutRequirement() public {
        identityRegistry.register(northwind, 9, "ipfs://nw");
        vm.startPrank(owner);
        guard.proposePayee(NORTHWIND, northwind, 9);
        assertTrue(guard.vendor(NORTHWIND).pendingVerified);
        guard.proposePayee(NORTHWIND, acmeNew, 9);
        assertFalse(guard.vendor(NORTHWIND).pendingVerified);
        vm.stopPrank();
    }

    function test_DepositAndWithdraw() public {
        vm.prank(owner);
        guard.withdraw(attacker, 1_000e18);
        assertEq(token.balanceOf(attacker), 1_000e18);
        assertEq(guard.balance(), FUNDING - 1_000e18);

        token.mint(attacker, 5e18);
        vm.startPrank(attacker);
        token.approve(address(guard), 5e18);
        guard.deposit(5e18);
        vm.stopPrank();
        assertEq(guard.balance(), FUNDING - 1_000e18 + 5e18);
    }

    function test_WithdrawValidation() public {
        vm.startPrank(owner);
        vm.expectRevert(IPayeeGuard.ZeroAddress.selector);
        guard.withdraw(address(0), 1);
        vm.expectRevert(IPayeeGuard.ZeroAmount.selector);
        guard.withdraw(owner, 0);
        vm.stopPrank();
    }

    function test_TwoStepOwnership() public {
        address next = makeAddr("next");
        vm.prank(owner);
        guard.transferOwnership(next);
        assertEq(guard.owner(), owner);
        vm.prank(attacker);
        vm.expectRevert(Owned.NotPendingOwner.selector);
        guard.acceptOwnership();
        vm.prank(next);
        guard.acceptOwnership();
        assertEq(guard.owner(), next);
        assertEq(guard.pendingOwner(), address(0));
    }

    function testFuzz_NeverPaysAboveLimitOrUnknownPayee(
        address to,
        uint128 amount,
        uint256 salt
    ) public {
        vm.assume(to != address(guard));
        bytes32 inv = keccak256(abi.encode(salt));
        uint256 balanceBefore = guard.balance();
        vm.prank(agent);
        try guard.pay(ACME, to, amount, inv) {
            assertEq(to, acme);
            assertGt(amount, 0);
            assertLe(amount, LIMIT);
            assertEq(guard.balance(), balanceBefore - amount);
        } catch {
            assertEq(guard.balance(), balanceBefore);
        }
    }

    function testFuzz_DailySpendNeverExceedsCap(
        uint8 count,
        uint128 seed
    ) public {
        uint256 n = bound(count, 1, 40);
        for (uint256 i = 0; i < n; i++) {
            uint128 amount = uint128(
                bound(uint256(keccak256(abi.encode(seed, i))), 1, LIMIT)
            );
            vm.prank(agent);
            try guard.pay(ACME, acme, amount, _invoice(i)) {} catch {}
            assertLe(guard.spentToday(), CAP);
        }
    }
}
