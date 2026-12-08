export const receiptRegistryAbi = [
    {
        "type": "constructor",
        "inputs": [
            {
                "name": "initialOwner",
                "type": "address",
                "internalType": "address"
            }
        ],
        "stateMutability": "nonpayable"
    },
    {
        "type": "function",
        "name": "acceptOwnership",
        "inputs": [],
        "outputs": [],
        "stateMutability": "nonpayable"
    },
    {
        "type": "function",
        "name": "getReceipt",
        "inputs": [
            {
                "name": "id",
                "type": "uint256",
                "internalType": "uint256"
            }
        ],
        "outputs": [
            {
                "name": "",
                "type": "tuple",
                "internalType": "struct IReceiptRegistry.Receipt",
                "components": [
                    {
                        "name": "invoiceHash",
                        "type": "bytes32",
                        "internalType": "bytes32"
                    },
                    {
                        "name": "vendorId",
                        "type": "bytes32",
                        "internalType": "bytes32"
                    },
                    {
                        "name": "payee",
                        "type": "address",
                        "internalType": "address"
                    },
                    {
                        "name": "actor",
                        "type": "address",
                        "internalType": "address"
                    },
                    {
                        "name": "amount",
                        "type": "uint128",
                        "internalType": "uint128"
                    },
                    {
                        "name": "decision",
                        "type": "uint8",
                        "internalType": "enum IReceiptRegistry.Decision"
                    },
                    {
                        "name": "timestamp",
                        "type": "uint64",
                        "internalType": "uint64"
                    }
                ]
            }
        ],
        "stateMutability": "view"
    },
    {
        "type": "function",
        "name": "getReceipts",
        "inputs": [
            {
                "name": "offset",
                "type": "uint256",
                "internalType": "uint256"
            },
            {
                "name": "limit",
                "type": "uint256",
                "internalType": "uint256"
            }
        ],
        "outputs": [
            {
                "name": "page",
                "type": "tuple[]",
                "internalType": "struct IReceiptRegistry.Receipt[]",
                "components": [
                    {
                        "name": "invoiceHash",
                        "type": "bytes32",
                        "internalType": "bytes32"
                    },
                    {
                        "name": "vendorId",
                        "type": "bytes32",
                        "internalType": "bytes32"
                    },
                    {
                        "name": "payee",
                        "type": "address",
                        "internalType": "address"
                    },
                    {
                        "name": "actor",
                        "type": "address",
                        "internalType": "address"
                    },
                    {
                        "name": "amount",
                        "type": "uint128",
                        "internalType": "uint128"
                    },
                    {
                        "name": "decision",
                        "type": "uint8",
                        "internalType": "enum IReceiptRegistry.Decision"
                    },
                    {
                        "name": "timestamp",
                        "type": "uint64",
                        "internalType": "uint64"
                    }
                ]
            }
        ],
        "stateMutability": "view"
    },
    {
        "type": "function",
        "name": "invoiceReceiptIds",
        "inputs": [
            {
                "name": "invoiceHash",
                "type": "bytes32",
                "internalType": "bytes32"
            }
        ],
        "outputs": [
            {
                "name": "",
                "type": "uint256[]",
                "internalType": "uint256[]"
            }
        ],
        "stateMutability": "view"
    },
    {
        "type": "function",
        "name": "latestDecision",
        "inputs": [
            {
                "name": "invoiceHash",
                "type": "bytes32",
                "internalType": "bytes32"
            }
        ],
        "outputs": [
            {
                "name": "exists",
                "type": "bool",
                "internalType": "bool"
            },
            {
                "name": "decision",
                "type": "uint8",
                "internalType": "enum IReceiptRegistry.Decision"
            }
        ],
        "stateMutability": "view"
    },
    {
        "type": "function",
        "name": "owner",
        "inputs": [],
        "outputs": [
            {
                "name": "",
                "type": "address",
                "internalType": "address"
            }
        ],
        "stateMutability": "view"
    },
    {
        "type": "function",
        "name": "pendingOwner",
        "inputs": [],
        "outputs": [
            {
                "name": "",
                "type": "address",
                "internalType": "address"
            }
        ],
        "stateMutability": "view"
    },
    {
        "type": "function",
        "name": "receiptCount",
        "inputs": [],
        "outputs": [
            {
                "name": "",
                "type": "uint256",
                "internalType": "uint256"
            }
        ],
        "stateMutability": "view"
    },
    {
        "type": "function",
        "name": "record",
        "inputs": [
            {
                "name": "invoiceHash",
                "type": "bytes32",
                "internalType": "bytes32"
            },
            {
                "name": "vendorId",
                "type": "bytes32",
                "internalType": "bytes32"
            },
            {
                "name": "payee",
                "type": "address",
                "internalType": "address"
            },
            {
                "name": "amount",
                "type": "uint128",
                "internalType": "uint128"
            },
            {
                "name": "decision",
                "type": "uint8",
                "internalType": "enum IReceiptRegistry.Decision"
            },
            {
                "name": "actor",
                "type": "address",
                "internalType": "address"
            }
        ],
        "outputs": [
            {
                "name": "id",
                "type": "uint256",
                "internalType": "uint256"
            }
        ],
        "stateMutability": "nonpayable"
    },
    {
        "type": "function",
        "name": "setWriter",
        "inputs": [
            {
                "name": "writer_",
                "type": "address",
                "internalType": "address"
            }
        ],
        "outputs": [],
        "stateMutability": "nonpayable"
    },
    {
        "type": "function",
        "name": "transferOwnership",
        "inputs": [
            {
                "name": "newOwner",
                "type": "address",
                "internalType": "address"
            }
        ],
        "outputs": [],
        "stateMutability": "nonpayable"
    },
    {
        "type": "function",
        "name": "vendorReceiptIds",
        "inputs": [
            {
                "name": "vendorId",
                "type": "bytes32",
                "internalType": "bytes32"
            }
        ],
        "outputs": [
            {
                "name": "",
                "type": "uint256[]",
                "internalType": "uint256[]"
            }
        ],
        "stateMutability": "view"
    },
    {
        "type": "function",
        "name": "writer",
        "inputs": [],
        "outputs": [
            {
                "name": "",
                "type": "address",
                "internalType": "address"
            }
        ],
        "stateMutability": "view"
    },
    {
        "type": "event",
        "name": "OwnershipTransferStarted",
        "inputs": [
            {
                "name": "previousOwner",
                "type": "address",
                "indexed": true,
                "internalType": "address"
            },
            {
                "name": "newOwner",
                "type": "address",
                "indexed": true,
                "internalType": "address"
            }
        ],
        "anonymous": false
    },
    {
        "type": "event",
        "name": "OwnershipTransferred",
        "inputs": [
            {
                "name": "previousOwner",
                "type": "address",
                "indexed": true,
                "internalType": "address"
            },
            {
                "name": "newOwner",
                "type": "address",
                "indexed": true,
                "internalType": "address"
            }
        ],
        "anonymous": false
    },
    {
        "type": "event",
        "name": "ReceiptRecorded",
        "inputs": [
            {
                "name": "id",
                "type": "uint256",
                "indexed": true,
                "internalType": "uint256"
            },
            {
                "name": "invoiceHash",
                "type": "bytes32",
                "indexed": true,
                "internalType": "bytes32"
            },
            {
                "name": "vendorId",
                "type": "bytes32",
                "indexed": true,
                "internalType": "bytes32"
            },
            {
                "name": "decision",
                "type": "uint8",
                "indexed": false,
                "internalType": "enum IReceiptRegistry.Decision"
            },
            {
                "name": "payee",
                "type": "address",
                "indexed": false,
                "internalType": "address"
            },
            {
                "name": "amount",
                "type": "uint128",
                "indexed": false,
                "internalType": "uint128"
            },
            {
                "name": "actor",
                "type": "address",
                "indexed": false,
                "internalType": "address"
            }
        ],
        "anonymous": false
    },
    {
        "type": "event",
        "name": "WriterSet",
        "inputs": [
            {
                "name": "writer",
                "type": "address",
                "indexed": true,
                "internalType": "address"
            }
        ],
        "anonymous": false
    },
    {
        "type": "error",
        "name": "InvalidOwner",
        "inputs": []
    },
    {
        "type": "error",
        "name": "NotOwner",
        "inputs": []
    },
    {
        "type": "error",
        "name": "NotPendingOwner",
        "inputs": []
    },
    {
        "type": "error",
        "name": "NotWriter",
        "inputs": []
    },
    {
        "type": "error",
        "name": "UnknownReceipt",
        "inputs": [
            {
                "name": "id",
                "type": "uint256",
                "internalType": "uint256"
            }
        ]
    },
    {
        "type": "error",
        "name": "WriterAlreadySet",
        "inputs": []
    }
];
