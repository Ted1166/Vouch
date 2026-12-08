// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import {IERC8004Identity, IPayeeIdentity} from "./interfaces/IERC8004.sol";

contract PayeeIdentityAdapter is IPayeeIdentity {
    IERC8004Identity public immutable registry;

    error InvalidRegistry();

    constructor(address registry_) {
        if (registry_ != address(0) && registry_.code.length == 0)
            revert InvalidRegistry();
        registry = IERC8004Identity(registry_);
    }

    function isVerified(
        address payee,
        uint256 identityId
    ) external view returns (bool) {
        if (address(registry) == address(0) || payee == address(0))
            return false;
        try registry.ownerOf(identityId) returns (address holder) {
            return holder == payee;
        } catch {
            return false;
        }
    }

    function metadataURI(
        uint256 identityId
    ) external view returns (string memory uri) {
        if (address(registry) == address(0)) return "";
        try registry.tokenURI(identityId) returns (string memory value) {
            return value;
        } catch {
            return "";
        }
    }
}
