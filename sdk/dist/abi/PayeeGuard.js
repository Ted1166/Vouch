export const payeeGuardAbi = [
    {
        "type": "constructor",
        "inputs": [
            {
                "name": "initialOwner",
                "type": "address",
                "internalType": "address"
            },
            {
                "name": "token_",
                "type": "address",
                "internalType": "address"
            },
            {
                "name": "sessionKeys_",
                "type": "address",
                "internalType": "address"
            },
            {
                "name": "receipts_",
                "type": "address",
                "internalType": "address"
            },
            {
                "name": "identity_",
                "type": "address",
                "internalType": "address"
            },
            {
                "name": "initialPolicy",
                "type": "tuple",
                "internalType": "struct IPayeeGuard.Policy",
                "components": [
                    {
                        "name": "perInvoiceLimit",
                        "type": "uint128",
                        "internalType": "uint128"
                    },
                    {
                        "name": "dailyCap",
                        "type": "uint128",
                        "internalType": "uint128"
                    },
                    {
                        "name": "timelock",
                        "type": "uint32",
                        "internalType": "uint32"
                    },
                    {
                        "name": "holdWindow",
                        "type": "uint32",
                        "internalType": "uint32"
                    },
                    {
                        "name": "requireVerifiedPayee",
                        "type": "bool",
                        "internalType": "bool"
                    }
                ]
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
        "name": "balance",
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
        "name": "cancelPayee",
        "inputs": [
            {
                "name": "vendorId",
                "type": "bytes32",
                "internalType": "bytes32"
            }
        ],
        "outputs": [],
        "stateMutability": "nonpayable"
    },
    {
        "type": "function",
        "name": "confirmPayee",
        "inputs": [
            {
                "name": "vendorId",
                "type": "bytes32",
                "internalType": "bytes32"
            }
        ],
        "outputs": [],
        "stateMutability": "nonpayable"
    },
    {
        "type": "function",
        "name": "deposit",
        "inputs": [
            {
                "name": "amount",
                "type": "uint256",
                "internalType": "uint256"
            }
        ],
        "outputs": [],
        "stateMutability": "nonpayable"
    },
    {
        "type": "function",
        "name": "disputeHold",
        "inputs": [
            {
                "name": "invoiceHash",
                "type": "bytes32",
                "internalType": "bytes32"
            }
        ],
        "outputs": [],
        "stateMutability": "nonpayable"
    },
    {
        "type": "function",
        "name": "effectiveLimit",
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
                "type": "uint256",
                "internalType": "uint256"
            }
        ],
        "stateMutability": "view"
    },
    {
        "type": "function",
        "name": "expireHold",
        "inputs": [
            {
                "name": "invoiceHash",
                "type": "bytes32",
                "internalType": "bytes32"
            }
        ],
        "outputs": [],
        "stateMutability": "nonpayable"
    },
    {
        "type": "function",
        "name": "hold",
        "inputs": [
            {
                "name": "vendorId",
                "type": "bytes32",
                "internalType": "bytes32"
            },
            {
                "name": "claimedPayee",
                "type": "address",
                "internalType": "address"
            },
            {
                "name": "amount",
                "type": "uint128",
                "internalType": "uint128"
            },
            {
                "name": "invoiceHash",
                "type": "bytes32",
                "internalType": "bytes32"
            },
            {
                "name": "reason",
                "type": "uint8",
                "internalType": "enum IPayeeGuard.HoldReason"
            }
        ],
        "outputs": [],
        "stateMutability": "nonpayable"
    },
    {
        "type": "function",
        "name": "identity",
        "inputs": [],
        "outputs": [
            {
                "name": "",
                "type": "address",
                "internalType": "contract IPayeeIdentity"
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
        "name": "pause",
        "inputs": [],
        "outputs": [],
        "stateMutability": "nonpayable"
    },
    {
        "type": "function",
        "name": "paused",
        "inputs": [],
        "outputs": [
            {
                "name": "",
                "type": "bool",
                "internalType": "bool"
            }
        ],
        "stateMutability": "view"
    },
    {
        "type": "function",
        "name": "pay",
        "inputs": [
            {
                "name": "vendorId",
                "type": "bytes32",
                "internalType": "bytes32"
            },
            {
                "name": "to",
                "type": "address",
                "internalType": "address"
            },
            {
                "name": "amount",
                "type": "uint128",
                "internalType": "uint128"
            },
            {
                "name": "invoiceHash",
                "type": "bytes32",
                "internalType": "bytes32"
            }
        ],
        "outputs": [],
        "stateMutability": "nonpayable"
    },
    {
        "type": "function",
        "name": "payment",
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
                "type": "tuple",
                "internalType": "struct IPayeeGuard.Payment",
                "components": [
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
                        "name": "status",
                        "type": "uint8",
                        "internalType": "enum IPayeeGuard.PaymentStatus"
                    },
                    {
                        "name": "reason",
                        "type": "uint8",
                        "internalType": "enum IPayeeGuard.HoldReason"
                    },
                    {
                        "name": "createdAt",
                        "type": "uint64",
                        "internalType": "uint64"
                    },
                    {
                        "name": "decideBy",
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
        "name": "policy",
        "inputs": [],
        "outputs": [
            {
                "name": "",
                "type": "tuple",
                "internalType": "struct IPayeeGuard.Policy",
                "components": [
                    {
                        "name": "perInvoiceLimit",
                        "type": "uint128",
                        "internalType": "uint128"
                    },
                    {
                        "name": "dailyCap",
                        "type": "uint128",
                        "internalType": "uint128"
                    },
                    {
                        "name": "timelock",
                        "type": "uint32",
                        "internalType": "uint32"
                    },
                    {
                        "name": "holdWindow",
                        "type": "uint32",
                        "internalType": "uint32"
                    },
                    {
                        "name": "requireVerifiedPayee",
                        "type": "bool",
                        "internalType": "bool"
                    }
                ]
            }
        ],
        "stateMutability": "view"
    },
    {
        "type": "function",
        "name": "preflight",
        "inputs": [
            {
                "name": "vendorId",
                "type": "bytes32",
                "internalType": "bytes32"
            },
            {
                "name": "to",
                "type": "address",
                "internalType": "address"
            },
            {
                "name": "amount",
                "type": "uint128",
                "internalType": "uint128"
            },
            {
                "name": "invoiceHash",
                "type": "bytes32",
                "internalType": "bytes32"
            }
        ],
        "outputs": [
            {
                "name": "",
                "type": "uint8",
                "internalType": "enum IPayeeGuard.Verdict"
            }
        ],
        "stateMutability": "view"
    },
    {
        "type": "function",
        "name": "proposePayee",
        "inputs": [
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
                "name": "identityId",
                "type": "uint256",
                "internalType": "uint256"
            }
        ],
        "outputs": [],
        "stateMutability": "nonpayable"
    },
    {
        "type": "function",
        "name": "receipts",
        "inputs": [],
        "outputs": [
            {
                "name": "",
                "type": "address",
                "internalType": "contract IReceiptRegistry"
            }
        ],
        "stateMutability": "view"
    },
    {
        "type": "function",
        "name": "releaseHold",
        "inputs": [
            {
                "name": "invoiceHash",
                "type": "bytes32",
                "internalType": "bytes32"
            }
        ],
        "outputs": [],
        "stateMutability": "nonpayable"
    },
    {
        "type": "function",
        "name": "remainingToday",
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
        "name": "removePayee",
        "inputs": [
            {
                "name": "vendorId",
                "type": "bytes32",
                "internalType": "bytes32"
            }
        ],
        "outputs": [],
        "stateMutability": "nonpayable"
    },
    {
        "type": "function",
        "name": "sessionKeys",
        "inputs": [],
        "outputs": [
            {
                "name": "",
                "type": "address",
                "internalType": "contract ISessionKeyModule"
            }
        ],
        "stateMutability": "view"
    },
    {
        "type": "function",
        "name": "setPolicy",
        "inputs": [
            {
                "name": "newPolicy",
                "type": "tuple",
                "internalType": "struct IPayeeGuard.Policy",
                "components": [
                    {
                        "name": "perInvoiceLimit",
                        "type": "uint128",
                        "internalType": "uint128"
                    },
                    {
                        "name": "dailyCap",
                        "type": "uint128",
                        "internalType": "uint128"
                    },
                    {
                        "name": "timelock",
                        "type": "uint32",
                        "internalType": "uint32"
                    },
                    {
                        "name": "holdWindow",
                        "type": "uint32",
                        "internalType": "uint32"
                    },
                    {
                        "name": "requireVerifiedPayee",
                        "type": "bool",
                        "internalType": "bool"
                    }
                ]
            }
        ],
        "outputs": [],
        "stateMutability": "nonpayable"
    },
    {
        "type": "function",
        "name": "setVendorLimit",
        "inputs": [
            {
                "name": "vendorId",
                "type": "bytes32",
                "internalType": "bytes32"
            },
            {
                "name": "limit",
                "type": "uint128",
                "internalType": "uint128"
            }
        ],
        "outputs": [],
        "stateMutability": "nonpayable"
    },
    {
        "type": "function",
        "name": "spentToday",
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
        "name": "token",
        "inputs": [],
        "outputs": [
            {
                "name": "",
                "type": "address",
                "internalType": "contract IERC20"
            }
        ],
        "stateMutability": "view"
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
        "name": "unpause",
        "inputs": [],
        "outputs": [],
        "stateMutability": "nonpayable"
    },
    {
        "type": "function",
        "name": "vendor",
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
                "type": "tuple",
                "internalType": "struct IPayeeGuard.Vendor",
                "components": [
                    {
                        "name": "payee",
                        "type": "address",
                        "internalType": "address"
                    },
                    {
                        "name": "pendingPayee",
                        "type": "address",
                        "internalType": "address"
                    },
                    {
                        "name": "previousPayee",
                        "type": "address",
                        "internalType": "address"
                    },
                    {
                        "name": "activatedAt",
                        "type": "uint64",
                        "internalType": "uint64"
                    },
                    {
                        "name": "pendingEligibleAt",
                        "type": "uint64",
                        "internalType": "uint64"
                    },
                    {
                        "name": "limit",
                        "type": "uint128",
                        "internalType": "uint128"
                    },
                    {
                        "name": "pendingIdentityId",
                        "type": "uint256",
                        "internalType": "uint256"
                    },
                    {
                        "name": "payeeVerified",
                        "type": "bool",
                        "internalType": "bool"
                    },
                    {
                        "name": "pendingVerified",
                        "type": "bool",
                        "internalType": "bool"
                    }
                ]
            }
        ],
        "stateMutability": "view"
    },
    {
        "type": "function",
        "name": "withdraw",
        "inputs": [
            {
                "name": "to",
                "type": "address",
                "internalType": "address"
            },
            {
                "name": "amount",
                "type": "uint256",
                "internalType": "uint256"
            }
        ],
        "outputs": [],
        "stateMutability": "nonpayable"
    },
    {
        "type": "event",
        "name": "Funded",
        "inputs": [
            {
                "name": "from",
                "type": "address",
                "indexed": true,
                "internalType": "address"
            },
            {
                "name": "amount",
                "type": "uint256",
                "indexed": false,
                "internalType": "uint256"
            }
        ],
        "anonymous": false
    },
    {
        "type": "event",
        "name": "HoldDisputed",
        "inputs": [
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
            }
        ],
        "anonymous": false
    },
    {
        "type": "event",
        "name": "HoldExpired",
        "inputs": [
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
            }
        ],
        "anonymous": false
    },
    {
        "type": "event",
        "name": "HoldReleased",
        "inputs": [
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
                "name": "payee",
                "type": "address",
                "indexed": true,
                "internalType": "address"
            },
            {
                "name": "amount",
                "type": "uint128",
                "indexed": false,
                "internalType": "uint128"
            }
        ],
        "anonymous": false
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
        "name": "PausedSet",
        "inputs": [
            {
                "name": "paused",
                "type": "bool",
                "indexed": false,
                "internalType": "bool"
            }
        ],
        "anonymous": false
    },
    {
        "type": "event",
        "name": "PayeeCancelled",
        "inputs": [
            {
                "name": "vendorId",
                "type": "bytes32",
                "indexed": true,
                "internalType": "bytes32"
            },
            {
                "name": "payee",
                "type": "address",
                "indexed": true,
                "internalType": "address"
            }
        ],
        "anonymous": false
    },
    {
        "type": "event",
        "name": "PayeeConfirmed",
        "inputs": [
            {
                "name": "vendorId",
                "type": "bytes32",
                "indexed": true,
                "internalType": "bytes32"
            },
            {
                "name": "previousPayee",
                "type": "address",
                "indexed": true,
                "internalType": "address"
            },
            {
                "name": "payee",
                "type": "address",
                "indexed": true,
                "internalType": "address"
            }
        ],
        "anonymous": false
    },
    {
        "type": "event",
        "name": "PayeeProposed",
        "inputs": [
            {
                "name": "vendorId",
                "type": "bytes32",
                "indexed": true,
                "internalType": "bytes32"
            },
            {
                "name": "payee",
                "type": "address",
                "indexed": true,
                "internalType": "address"
            },
            {
                "name": "eligibleAt",
                "type": "uint64",
                "indexed": false,
                "internalType": "uint64"
            },
            {
                "name": "verified",
                "type": "bool",
                "indexed": false,
                "internalType": "bool"
            }
        ],
        "anonymous": false
    },
    {
        "type": "event",
        "name": "PayeeRemoved",
        "inputs": [
            {
                "name": "vendorId",
                "type": "bytes32",
                "indexed": true,
                "internalType": "bytes32"
            },
            {
                "name": "payee",
                "type": "address",
                "indexed": true,
                "internalType": "address"
            }
        ],
        "anonymous": false
    },
    {
        "type": "event",
        "name": "PaymentExecuted",
        "inputs": [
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
                "name": "payee",
                "type": "address",
                "indexed": true,
                "internalType": "address"
            },
            {
                "name": "amount",
                "type": "uint128",
                "indexed": false,
                "internalType": "uint128"
            },
            {
                "name": "agent",
                "type": "address",
                "indexed": false,
                "internalType": "address"
            }
        ],
        "anonymous": false
    },
    {
        "type": "event",
        "name": "PaymentHeld",
        "inputs": [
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
                "name": "claimedPayee",
                "type": "address",
                "indexed": true,
                "internalType": "address"
            },
            {
                "name": "amount",
                "type": "uint128",
                "indexed": false,
                "internalType": "uint128"
            },
            {
                "name": "reason",
                "type": "uint8",
                "indexed": false,
                "internalType": "enum IPayeeGuard.HoldReason"
            },
            {
                "name": "decideBy",
                "type": "uint64",
                "indexed": false,
                "internalType": "uint64"
            }
        ],
        "anonymous": false
    },
    {
        "type": "event",
        "name": "PolicyUpdated",
        "inputs": [
            {
                "name": "perInvoiceLimit",
                "type": "uint128",
                "indexed": false,
                "internalType": "uint128"
            },
            {
                "name": "dailyCap",
                "type": "uint128",
                "indexed": false,
                "internalType": "uint128"
            },
            {
                "name": "timelock",
                "type": "uint32",
                "indexed": false,
                "internalType": "uint32"
            },
            {
                "name": "holdWindow",
                "type": "uint32",
                "indexed": false,
                "internalType": "uint32"
            },
            {
                "name": "requireVerifiedPayee",
                "type": "bool",
                "indexed": false,
                "internalType": "bool"
            }
        ],
        "anonymous": false
    },
    {
        "type": "event",
        "name": "VendorLimitSet",
        "inputs": [
            {
                "name": "vendorId",
                "type": "bytes32",
                "indexed": true,
                "internalType": "bytes32"
            },
            {
                "name": "limit",
                "type": "uint128",
                "indexed": false,
                "internalType": "uint128"
            }
        ],
        "anonymous": false
    },
    {
        "type": "event",
        "name": "Withdrawn",
        "inputs": [
            {
                "name": "to",
                "type": "address",
                "indexed": true,
                "internalType": "address"
            },
            {
                "name": "amount",
                "type": "uint256",
                "indexed": false,
                "internalType": "uint256"
            }
        ],
        "anonymous": false
    },
    {
        "type": "error",
        "name": "DailyCapExceeded",
        "inputs": [
            {
                "name": "attempted",
                "type": "uint256",
                "internalType": "uint256"
            },
            {
                "name": "cap",
                "type": "uint256",
                "internalType": "uint256"
            }
        ]
    },
    {
        "type": "error",
        "name": "DuplicateInvoice",
        "inputs": [
            {
                "name": "invoiceHash",
                "type": "bytes32",
                "internalType": "bytes32"
            }
        ]
    },
    {
        "type": "error",
        "name": "HoldWindowClosed",
        "inputs": [
            {
                "name": "decideBy",
                "type": "uint64",
                "internalType": "uint64"
            }
        ]
    },
    {
        "type": "error",
        "name": "HoldWindowOpen",
        "inputs": [
            {
                "name": "decideBy",
                "type": "uint64",
                "internalType": "uint64"
            }
        ]
    },
    {
        "type": "error",
        "name": "InvalidOwner",
        "inputs": []
    },
    {
        "type": "error",
        "name": "InvalidPayee",
        "inputs": []
    },
    {
        "type": "error",
        "name": "InvalidPolicy",
        "inputs": []
    },
    {
        "type": "error",
        "name": "InvalidReason",
        "inputs": []
    },
    {
        "type": "error",
        "name": "InvalidVendor",
        "inputs": []
    },
    {
        "type": "error",
        "name": "NoPendingPayee",
        "inputs": [
            {
                "name": "vendorId",
                "type": "bytes32",
                "internalType": "bytes32"
            }
        ]
    },
    {
        "type": "error",
        "name": "NotHeld",
        "inputs": [
            {
                "name": "invoiceHash",
                "type": "bytes32",
                "internalType": "bytes32"
            }
        ]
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
        "name": "OverInvoiceLimit",
        "inputs": [
            {
                "name": "amount",
                "type": "uint256",
                "internalType": "uint256"
            },
            {
                "name": "limit",
                "type": "uint256",
                "internalType": "uint256"
            }
        ]
    },
    {
        "type": "error",
        "name": "Paused",
        "inputs": []
    },
    {
        "type": "error",
        "name": "PayeeMismatch",
        "inputs": [
            {
                "name": "expected",
                "type": "address",
                "internalType": "address"
            },
            {
                "name": "provided",
                "type": "address",
                "internalType": "address"
            }
        ]
    },
    {
        "type": "error",
        "name": "PayeeNotActive",
        "inputs": [
            {
                "name": "vendorId",
                "type": "bytes32",
                "internalType": "bytes32"
            }
        ]
    },
    {
        "type": "error",
        "name": "PayeeNotVerified",
        "inputs": [
            {
                "name": "payee",
                "type": "address",
                "internalType": "address"
            },
            {
                "name": "identityId",
                "type": "uint256",
                "internalType": "uint256"
            }
        ]
    },
    {
        "type": "error",
        "name": "Reentrancy",
        "inputs": []
    },
    {
        "type": "error",
        "name": "TimelockActive",
        "inputs": [
            {
                "name": "eligibleAt",
                "type": "uint64",
                "internalType": "uint64"
            }
        ]
    },
    {
        "type": "error",
        "name": "TokenCallFailed",
        "inputs": []
    },
    {
        "type": "error",
        "name": "ZeroAddress",
        "inputs": []
    },
    {
        "type": "error",
        "name": "ZeroAmount",
        "inputs": []
    }
];
