// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import {Script, console2} from "forge-std/Script.sol";
import {PayeeGuard} from "../src/PayeeGuard.sol";
import {SessionKeyModule} from "../src/SessionKeyModule.sol";
import {ReceiptRegistry} from "../src/ReceiptRegistry.sol";
import {PayeeIdentityAdapter} from "../src/PayeeIdentityAdapter.sol";
import {MockTUSD8} from "../src/mocks/MockTUSD8.sol";
import {IPayeeGuard} from "../src/interfaces/IPayeeGuard.sol";

contract Deploy is Script {
    function run() external {
        uint256 deployerKey = vm.envUint("PRIVATE_KEY");
        address deployer = vm.addr(deployerKey);

        address tokenAddress = vm.envOr("TOKEN", address(0));
        address identityRegistry = vm.envOr("IDENTITY_REGISTRY", address(0));
        string memory name = vm.envOr(
            "DEPLOYMENT_NAME",
            string("aevum-testnet")
        );

        IPayeeGuard.Policy memory policy = IPayeeGuard.Policy({
            perInvoiceLimit: uint128(
                vm.envOr("PER_INVOICE_LIMIT", uint256(1_000e18))
            ),
            dailyCap: uint128(vm.envOr("DAILY_CAP", uint256(2_500e18))),
            timelock: uint32(vm.envOr("TIMELOCK_SECONDS", uint256(60))),
            holdWindow: uint32(
                vm.envOr("HOLD_WINDOW_SECONDS", uint256(1 days))
            ),
            requireVerifiedPayee: vm.envOr("REQUIRE_VERIFIED_PAYEE", false)
        });

        vm.startBroadcast(deployerKey);

        if (tokenAddress == address(0)) {
            MockTUSD8 mock = new MockTUSD8();
            mock.mint(deployer, vm.envOr("MOCK_MINT", uint256(1_000_000e18)));
            tokenAddress = address(mock);
        }

        SessionKeyModule keys = new SessionKeyModule(deployer);
        ReceiptRegistry registry = new ReceiptRegistry(deployer);
        PayeeIdentityAdapter adapter = new PayeeIdentityAdapter(
            identityRegistry
        );
        PayeeGuard guard = new PayeeGuard(
            deployer,
            tokenAddress,
            address(keys),
            address(registry),
            address(adapter),
            policy
        );

        keys.setGuard(address(guard));
        registry.setWriter(address(guard));

        vm.stopBroadcast();

        string memory key = "deployment";
        vm.serializeUint(key, "chainId", block.chainid);
        vm.serializeAddress(key, "deployer", deployer);
        vm.serializeAddress(key, "token", tokenAddress);
        vm.serializeAddress(key, "identityRegistry", identityRegistry);
        vm.serializeAddress(key, "identityAdapter", address(adapter));
        vm.serializeAddress(key, "sessionKeys", address(keys));
        vm.serializeAddress(key, "receipts", address(registry));
        string memory json = vm.serializeAddress(key, "guard", address(guard));
        vm.writeJson(json, string.concat("deployments/", name, ".json"));

        console2.log("token", tokenAddress);
        console2.log("sessionKeys", address(keys));
        console2.log("receipts", address(registry));
        console2.log("identityAdapter", address(adapter));
        console2.log("guard", address(guard));
    }
}
