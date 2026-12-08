// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

interface IERC8004Identity {
    function ownerOf(uint256 agentId) external view returns (address);
    function tokenURI(uint256 agentId) external view returns (string memory);
}

interface IPayeeIdentity {
    function isVerified(
        address payee,
        uint256 identityId
    ) external view returns (bool);
    function metadataURI(
        uint256 identityId
    ) external view returns (string memory);
}
