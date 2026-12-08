// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import {Test} from "forge-std/Test.sol";
import {PayeeIdentityAdapter} from "../src/PayeeIdentityAdapter.sol";
import {MockIdentityRegistry} from "../src/mocks/MockIdentityRegistry.sol";

contract IdentityTest is Test {
    MockIdentityRegistry internal registry;
    PayeeIdentityAdapter internal adapter;

    address internal vendor = makeAddr("vendor");
    address internal stranger = makeAddr("stranger");

    function setUp() public {
        registry = new MockIdentityRegistry();
        adapter = new PayeeIdentityAdapter(address(registry));
        registry.register(vendor, 1, "ipfs://vendor");
    }

    function test_HolderIsVerified() public view {
        assertTrue(adapter.isVerified(vendor, 1));
    }

    function test_NonHolderIsNotVerified() public view {
        assertFalse(adapter.isVerified(stranger, 1));
    }

    function test_UnregisteredIdentityIsNotVerified() public view {
        assertFalse(adapter.isVerified(vendor, 2));
    }

    function test_ZeroAddressIsNeverVerified() public view {
        assertFalse(adapter.isVerified(address(0), 1));
    }

    function test_MetadataUri() public view {
        assertEq(adapter.metadataURI(1), "ipfs://vendor");
        assertEq(adapter.metadataURI(2), "");
    }

    function test_AdapterWithoutRegistryVerifiesNothing() public {
        PayeeIdentityAdapter empty = new PayeeIdentityAdapter(address(0));
        assertFalse(empty.isVerified(vendor, 1));
        assertEq(empty.metadataURI(1), "");
    }

    function test_AdapterRejectsRegistryWithoutCode() public {
        address eoa = makeAddr("eoa");
        vm.expectRevert(PayeeIdentityAdapter.InvalidRegistry.selector);
        new PayeeIdentityAdapter(eoa);
    }
}
