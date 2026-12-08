// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import {Owned} from "./libraries/Owned.sol";
import {IReceiptRegistry} from "./interfaces/IReceiptRegistry.sol";

contract ReceiptRegistry is Owned, IReceiptRegistry {
    address public writer;

    Receipt[] private _receipts;
    mapping(bytes32 => uint256[]) private _byInvoice;
    mapping(bytes32 => uint256[]) private _byVendor;

    modifier onlyWriter() {
        if (msg.sender != writer) revert NotWriter();
        _;
    }

    constructor(address initialOwner) Owned(initialOwner) {}

    function setWriter(address writer_) external onlyOwner {
        if (writer != address(0)) revert WriterAlreadySet();
        if (writer_ == address(0)) revert NotWriter();
        writer = writer_;
        emit WriterSet(writer_);
    }

    function record(
        bytes32 invoiceHash,
        bytes32 vendorId,
        address payee,
        uint128 amount,
        Decision decision,
        address actor
    ) external onlyWriter returns (uint256 id) {
        id = _receipts.length;
        _receipts.push(
            Receipt({
                invoiceHash: invoiceHash,
                vendorId: vendorId,
                payee: payee,
                actor: actor,
                amount: amount,
                decision: decision,
                timestamp: uint64(block.timestamp)
            })
        );
        _byInvoice[invoiceHash].push(id);
        _byVendor[vendorId].push(id);
        emit ReceiptRecorded(
            id,
            invoiceHash,
            vendorId,
            decision,
            payee,
            amount,
            actor
        );
    }

    function receiptCount() external view returns (uint256) {
        return _receipts.length;
    }

    function getReceipt(uint256 id) external view returns (Receipt memory) {
        if (id >= _receipts.length) revert UnknownReceipt(id);
        return _receipts[id];
    }

    function getReceipts(
        uint256 offset,
        uint256 limit
    ) external view returns (Receipt[] memory page) {
        uint256 total = _receipts.length;
        if (offset >= total || limit == 0) return new Receipt[](0);
        uint256 end = offset + limit;
        if (end > total) end = total;
        page = new Receipt[](end - offset);
        for (uint256 i = offset; i < end; i++) {
            page[i - offset] = _receipts[i];
        }
    }

    function invoiceReceiptIds(
        bytes32 invoiceHash
    ) external view returns (uint256[] memory) {
        return _byInvoice[invoiceHash];
    }

    function vendorReceiptIds(
        bytes32 vendorId
    ) external view returns (uint256[] memory) {
        return _byVendor[vendorId];
    }

    function latestDecision(
        bytes32 invoiceHash
    ) external view returns (bool exists, Decision decision) {
        uint256[] storage ids = _byInvoice[invoiceHash];
        if (ids.length == 0) return (false, Decision.Paid);
        return (true, _receipts[ids[ids.length - 1]].decision);
    }
}
