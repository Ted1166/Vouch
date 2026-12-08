export const sessionKeyModuleAbi = [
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
        "name": "authorize",
        "inputs": [
            {
                "name": "key",
                "type": "address",
                "internalType": "address"
            },
            {
                "name": "permission",
                "type": "uint8",
                "internalType": "uint8"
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
        "type": "function",
        "name": "grant",
        "inputs": [
            {
                "name": "key",
                "type": "address",
                "internalType": "address"
            },
            {
                "name": "expiresAt",
                "type": "uint64",
                "internalType": "uint64"
            },
            {
                "name": "permissions",
                "type": "uint8",
                "internalType": "uint8"
            },
            {
                "name": "spendCap",
                "type": "uint128",
                "internalType": "uint128"
            }
        ],
        "outputs": [],
        "stateMutability": "nonpayable"
    },
    {
        "type": "function",
        "name": "guard",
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
        "name": "isActive",
        "inputs": [
            {
                "name": "key",
                "type": "address",
                "internalType": "address"
            }
        ],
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
        "name": "revoke",
        "inputs": [
            {
                "name": "key",
                "type": "address",
                "internalType": "address"
            }
        ],
        "outputs": [],
        "stateMutability": "nonpayable"
    },
    {
        "type": "function",
        "name": "session",
        "inputs": [
            {
                "name": "key",
                "type": "address",
                "internalType": "address"
            }
        ],
        "outputs": [
            {
                "name": "",
                "type": "tuple",
                "internalType": "struct ISessionKeyModule.Session",
                "components": [
                    {
                        "name": "expiresAt",
                        "type": "uint64",
                        "internalType": "uint64"
                    },
                    {
                        "name": "permissions",
                        "type": "uint8",
                        "internalType": "uint8"
                    },
                    {
                        "name": "revoked",
                        "type": "bool",
                        "internalType": "bool"
                    },
                    {
                        "name": "spendCap",
                        "type": "uint128",
                        "internalType": "uint128"
                    },
                    {
                        "name": "spent",
                        "type": "uint128",
                        "internalType": "uint128"
                    }
                ]
            }
        ],
        "stateMutability": "view"
    },
    {
        "type": "function",
        "name": "setGuard",
        "inputs": [
            {
                "name": "guard_",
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
        "type": "event",
        "name": "GuardSet",
        "inputs": [
            {
                "name": "guard",
                "type": "address",
                "indexed": true,
                "internalType": "address"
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
        "name": "SessionGranted",
        "inputs": [
            {
                "name": "key",
                "type": "address",
                "indexed": true,
                "internalType": "address"
            },
            {
                "name": "expiresAt",
                "type": "uint64",
                "indexed": false,
                "internalType": "uint64"
            },
            {
                "name": "permissions",
                "type": "uint8",
                "indexed": false,
                "internalType": "uint8"
            },
            {
                "name": "spendCap",
                "type": "uint128",
                "indexed": false,
                "internalType": "uint128"
            }
        ],
        "anonymous": false
    },
    {
        "type": "event",
        "name": "SessionRevoked",
        "inputs": [
            {
                "name": "key",
                "type": "address",
                "indexed": true,
                "internalType": "address"
            }
        ],
        "anonymous": false
    },
    {
        "type": "error",
        "name": "GuardAlreadySet",
        "inputs": []
    },
    {
        "type": "error",
        "name": "InvalidExpiry",
        "inputs": []
    },
    {
        "type": "error",
        "name": "InvalidKey",
        "inputs": []
    },
    {
        "type": "error",
        "name": "InvalidOwner",
        "inputs": []
    },
    {
        "type": "error",
        "name": "InvalidPermissions",
        "inputs": []
    },
    {
        "type": "error",
        "name": "MissingPermission",
        "inputs": [
            {
                "name": "key",
                "type": "address",
                "internalType": "address"
            },
            {
                "name": "permission",
                "type": "uint8",
                "internalType": "uint8"
            }
        ]
    },
    {
        "type": "error",
        "name": "NotGuard",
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
        "name": "SessionExpired",
        "inputs": [
            {
                "name": "key",
                "type": "address",
                "internalType": "address"
            }
        ]
    },
    {
        "type": "error",
        "name": "SessionRevokedError",
        "inputs": [
            {
                "name": "key",
                "type": "address",
                "internalType": "address"
            }
        ]
    },
    {
        "type": "error",
        "name": "SpendCapExceeded",
        "inputs": [
            {
                "name": "key",
                "type": "address",
                "internalType": "address"
            },
            {
                "name": "requested",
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
        "name": "UnknownSession",
        "inputs": [
            {
                "name": "key",
                "type": "address",
                "internalType": "address"
            }
        ]
    }
];
