// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import {Base} from "./Base.t.sol";
import {IPayeeGuard} from "../src/interfaces/IPayeeGuard.sol";
import {IReceiptRegistry} from "../src/interfaces/IReceiptRegistry.sol";
import {ReceiptRegistry} from "../src/ReceiptRegistry.sol";
import {Owned} from "../src/libraries/Owned.sol";

contract ReceiptsTest is Base {
    function test_OnlyWriterCanRecord() public {
        vm.prank(attacker);
        vm.expectRevert(IReceiptRegistry.NotWriter.selector);
        registry.record(
            _invoice(1),
            ACME,
            acme,
            1,
            IReceiptRegistry.Decision.Paid,
            attacker
        );
        vm.prank(owner);
        vm.expectRevert(IReceiptRegistry.NotWriter.selector);
        registry.record(
            _invoice(1),
            ACME,
            acme,
            1,
            IReceiptRegistry.Decision.Paid,
            owner
        );
    }

    function test_WriterCanOnlyBeSetOnce() public {
        vm.prank(owner);
        vm.expectRevert(IReceiptRegistry.WriterAlreadySet.selector);
        registry.setWriter(attacker);
    }

    function test_OnlyOwnerSetsWriter() public {
        ReceiptRegistry fresh = new ReceiptRegistry(owner);
        vm.prank(attacker);
        vm.expectRevert(Owned.NotOwner.selector);
        fresh.setWriter(attacker);
        vm.prank(owner);
        vm.expectRevert(IReceiptRegistry.NotWriter.selector);
        fresh.setWriter(address(0));
    }

    function test_ReceiptsAreSequentialAndIndexed() public {
        _activate(NORTHWIND, northwind);
        _pay(ACME, acme, 10e18, _invoice(1));
        _pay(NORTHWIND, northwind, 20e18, _invoice(2));
        _hold(ACME, acme, 30e18, _invoice(3), IPayeeGuard.HoldReason.Flagged);

        assertEq(registry.receiptCount(), 3);
        assertEq(registry.vendorReceiptIds(ACME).length, 2);
        assertEq(registry.vendorReceiptIds(NORTHWIND).length, 1);
        assertEq(registry.getReceipt(1).vendorId, NORTHWIND);
        assertEq(registry.getReceipt(2).amount, 30e18);
    }

    function test_LatestDecisionTracksLifecycle() public {
        (bool exists, ) = registry.latestDecision(_invoice(1));
        assertFalse(exists);

        _hold(ACME, acme, 30e18, _invoice(1), IPayeeGuard.HoldReason.Flagged);
        (bool heldExists, IReceiptRegistry.Decision held) = registry
            .latestDecision(_invoice(1));
        assertTrue(heldExists);
        assertEq(uint8(held), uint8(IReceiptRegistry.Decision.Held));

        vm.prank(owner);
        guard.disputeHold(_invoice(1));
        (, IReceiptRegistry.Decision disputed) = registry.latestDecision(
            _invoice(1)
        );
        assertEq(uint8(disputed), uint8(IReceiptRegistry.Decision.Disputed));
    }

    function test_ExpiryIsRecorded() public {
        _hold(ACME, acme, 30e18, _invoice(1), IPayeeGuard.HoldReason.OverLimit);
        vm.warp(block.timestamp + HOLD_WINDOW + 1);
        vm.prank(attacker);
        guard.expireHold(_invoice(1));
        (, IReceiptRegistry.Decision d) = registry.latestDecision(_invoice(1));
        assertEq(uint8(d), uint8(IReceiptRegistry.Decision.Expired));
        assertEq(registry.getReceipt(1).actor, attacker);
    }

    function test_Pagination() public {
        for (uint256 i = 0; i < 5; i++) {
            _pay(ACME, acme, 1e18, _invoice(i));
        }
        assertEq(registry.getReceipts(0, 2).length, 2);
        assertEq(registry.getReceipts(3, 10).length, 2);
        assertEq(registry.getReceipts(5, 1).length, 0);
        assertEq(registry.getReceipts(0, 0).length, 0);
        assertEq(registry.getReceipts(3, 10)[0].invoiceHash, _invoice(3));
    }

    function test_UnknownReceiptReverts() public {
        vm.expectRevert(
            abi.encodeWithSelector(IReceiptRegistry.UnknownReceipt.selector, 0)
        );
        registry.getReceipt(0);
    }

    function test_ReceiptTimestampMatchesBlock() public {
        _pay(ACME, acme, 1e18, _invoice(1));
        assertEq(registry.getReceipt(0).timestamp, block.timestamp);
    }
}
