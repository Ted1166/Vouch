// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import {Script, console2} from "forge-std/Script.sol";
import {PayeeGuard} from "../src/PayeeGuard.sol";
import {SessionKeyModule} from "../src/SessionKeyModule.sol";
import {IERC20} from "../src/interfaces/IERC20.sol";
import {SafeToken} from "../src/libraries/SafeToken.sol";
import {IPayeeGuard} from "../src/interfaces/IPayeeGuard.sol";
import {
    PERMISSION_PAY,
    PERMISSION_HOLD
} from "../src/interfaces/ISessionKeyModule.sol";

contract Seed is Script {
    using SafeToken for IERC20;

    error InsufficientFunding(uint256 balance, uint256 required);

    PayeeGuard private guard;
    SessionKeyModule private keys;
    address private token;
    address private ownerAddress;

    function run() external {
        uint256 ownerKey = vm.envUint("PRIVATE_KEY");
        ownerAddress = vm.addr(ownerKey);

        string memory json = vm.readFile(
            string.concat(
                "deployments/",
                vm.envOr("DEPLOYMENT_NAME", string("aevum-testnet")),
                ".json"
            )
        );
        guard = PayeeGuard(vm.parseJsonAddress(json, ".guard"));
        keys = SessionKeyModule(vm.parseJsonAddress(json, ".sessionKeys"));
        token = vm.parseJsonAddress(json, ".token");

        uint256 funding = vm.envOr("DEMO_FUNDING", uint256(10_000e18));
        uint256 available = IERC20(token).balanceOf(ownerAddress);
        if (available < funding) revert InsufficientFunding(available, funding);

        vm.startBroadcast(ownerKey);
        _seedVendors();
        _grantAgent(vm.envAddress("AGENT"));
        IERC20(token).safeTransfer(address(guard), funding);
        vm.stopBroadcast();

        console2.log("acme payee", _demoPayee("acme-supplies"));
        console2.log("northwind payee", _demoPayee("northwind-logistics"));
        console2.log("vault balance", guard.balance());
    }

    function _seedVendors() private {
        IPayeeGuard.Policy memory policy = guard.policy();
        uint32 originalTimelock = policy.timelock;
        if (originalTimelock != 0) {
            policy.timelock = 0;
            guard.setPolicy(policy);
        }

        _seedVendor("acme-supplies");
        _seedVendor("northwind-logistics");

        if (originalTimelock != 0) {
            policy.timelock = originalTimelock;
            guard.setPolicy(policy);
        }
    }

    function _seedVendor(string memory label) private {
        bytes32 vendorId = keccak256(bytes(label));
        if (guard.vendor(vendorId).payee != address(0)) return;
        guard.proposePayee(vendorId, _demoPayee(label), 0);
        guard.confirmPayee(vendorId);
    }

    function _grantAgent(address agent) private {
        uint256 sessionDays = vm.envOr("SESSION_DAYS", uint256(14));
        uint256 sessionCap = vm.envOr("SESSION_CAP", uint256(5_000e18));
        keys.grant(
            agent,
            uint64(block.timestamp + sessionDays * 1 days),
            PERMISSION_PAY | PERMISSION_HOLD,
            uint128(sessionCap)
        );
        console2.log("agent", agent);
    }

    function _demoPayee(string memory label) private pure returns (address) {
        return
            address(
                uint160(
                    uint256(
                        keccak256(abi.encodePacked("vouch.demo.payee.", label))
                    )
                )
            );
    }
}
