// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

interface IReceiptRegistry {
    enum Decision {
        Paid,
        Held,
        Released,
        Disputed,
        Expired
    }

    struct Receipt {
        bytes32 invoiceHash;
        bytes32 vendorId;
        address payee;
        address actor;
        uint128 amount;
        Decision decision;
        uint64 timestamp;
    }

    event WriterSet(address indexed writer);
    event ReceiptRecorded(
        uint256 indexed id,
        bytes32 indexed invoiceHash,
        bytes32 indexed vendorId,
        Decision decision,
        address payee,
        uint128 amount,
        address actor
    );

    error WriterAlreadySet();
    error NotWriter();
    error UnknownReceipt(uint256 id);

    function record(
        bytes32 invoiceHash,
        bytes32 vendorId,
        address payee,
        uint128 amount,
        Decision decision,
        address actor
    ) external returns (uint256 id);

    function receiptCount() external view returns (uint256);
    function getReceipt(uint256 id) external view returns (Receipt memory);
    function getReceipts(
        uint256 offset,
        uint256 limit
    ) external view returns (Receipt[] memory);
    function invoiceReceiptIds(
        bytes32 invoiceHash
    ) external view returns (uint256[] memory);
    function vendorReceiptIds(
        bytes32 vendorId
    ) external view returns (uint256[] memory);
    function latestDecision(
        bytes32 invoiceHash
    ) external view returns (bool exists, Decision decision);
}
