// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

contract MockIdentityRegistry {
    mapping(uint256 => address) private _owners;
    mapping(uint256 => string) private _uris;

    function register(
        address holder,
        uint256 agentId,
        string calldata uri
    ) external {
        _owners[agentId] = holder;
        _uris[agentId] = uri;
    }

    function ownerOf(uint256 agentId) external view returns (address) {
        address holder = _owners[agentId];
        require(holder != address(0), "unknown");
        return holder;
    }

    function tokenURI(uint256 agentId) external view returns (string memory) {
        require(_owners[agentId] != address(0), "unknown");
        return _uris[agentId];
    }
}
