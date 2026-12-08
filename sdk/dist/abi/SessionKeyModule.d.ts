export declare const sessionKeyModuleAbi: readonly [{
    readonly type: "constructor";
    readonly inputs: readonly [{
        readonly name: "initialOwner";
        readonly type: "address";
        readonly internalType: "address";
    }];
    readonly stateMutability: "nonpayable";
}, {
    readonly type: "function";
    readonly name: "acceptOwnership";
    readonly inputs: readonly [];
    readonly outputs: readonly [];
    readonly stateMutability: "nonpayable";
}, {
    readonly type: "function";
    readonly name: "authorize";
    readonly inputs: readonly [{
        readonly name: "key";
        readonly type: "address";
        readonly internalType: "address";
    }, {
        readonly name: "permission";
        readonly type: "uint8";
        readonly internalType: "uint8";
    }, {
        readonly name: "amount";
        readonly type: "uint256";
        readonly internalType: "uint256";
    }];
    readonly outputs: readonly [];
    readonly stateMutability: "nonpayable";
}, {
    readonly type: "function";
    readonly name: "grant";
    readonly inputs: readonly [{
        readonly name: "key";
        readonly type: "address";
        readonly internalType: "address";
    }, {
        readonly name: "expiresAt";
        readonly type: "uint64";
        readonly internalType: "uint64";
    }, {
        readonly name: "permissions";
        readonly type: "uint8";
        readonly internalType: "uint8";
    }, {
        readonly name: "spendCap";
        readonly type: "uint128";
        readonly internalType: "uint128";
    }];
    readonly outputs: readonly [];
    readonly stateMutability: "nonpayable";
}, {
    readonly type: "function";
    readonly name: "guard";
    readonly inputs: readonly [];
    readonly outputs: readonly [{
        readonly name: "";
        readonly type: "address";
        readonly internalType: "address";
    }];
    readonly stateMutability: "view";
}, {
    readonly type: "function";
    readonly name: "isActive";
    readonly inputs: readonly [{
        readonly name: "key";
        readonly type: "address";
        readonly internalType: "address";
    }];
    readonly outputs: readonly [{
        readonly name: "";
        readonly type: "bool";
        readonly internalType: "bool";
    }];
    readonly stateMutability: "view";
}, {
    readonly type: "function";
    readonly name: "owner";
    readonly inputs: readonly [];
    readonly outputs: readonly [{
        readonly name: "";
        readonly type: "address";
        readonly internalType: "address";
    }];
    readonly stateMutability: "view";
}, {
    readonly type: "function";
    readonly name: "pendingOwner";
    readonly inputs: readonly [];
    readonly outputs: readonly [{
        readonly name: "";
        readonly type: "address";
        readonly internalType: "address";
    }];
    readonly stateMutability: "view";
}, {
    readonly type: "function";
    readonly name: "revoke";
    readonly inputs: readonly [{
        readonly name: "key";
        readonly type: "address";
        readonly internalType: "address";
    }];
    readonly outputs: readonly [];
    readonly stateMutability: "nonpayable";
}, {
    readonly type: "function";
    readonly name: "session";
    readonly inputs: readonly [{
        readonly name: "key";
        readonly type: "address";
        readonly internalType: "address";
    }];
    readonly outputs: readonly [{
        readonly name: "";
        readonly type: "tuple";
        readonly internalType: "struct ISessionKeyModule.Session";
        readonly components: readonly [{
            readonly name: "expiresAt";
            readonly type: "uint64";
            readonly internalType: "uint64";
        }, {
            readonly name: "permissions";
            readonly type: "uint8";
            readonly internalType: "uint8";
        }, {
            readonly name: "revoked";
            readonly type: "bool";
            readonly internalType: "bool";
        }, {
            readonly name: "spendCap";
            readonly type: "uint128";
            readonly internalType: "uint128";
        }, {
            readonly name: "spent";
            readonly type: "uint128";
            readonly internalType: "uint128";
        }];
    }];
    readonly stateMutability: "view";
}, {
    readonly type: "function";
    readonly name: "setGuard";
    readonly inputs: readonly [{
        readonly name: "guard_";
        readonly type: "address";
        readonly internalType: "address";
    }];
    readonly outputs: readonly [];
    readonly stateMutability: "nonpayable";
}, {
    readonly type: "function";
    readonly name: "transferOwnership";
    readonly inputs: readonly [{
        readonly name: "newOwner";
        readonly type: "address";
        readonly internalType: "address";
    }];
    readonly outputs: readonly [];
    readonly stateMutability: "nonpayable";
}, {
    readonly type: "event";
    readonly name: "GuardSet";
    readonly inputs: readonly [{
        readonly name: "guard";
        readonly type: "address";
        readonly indexed: true;
        readonly internalType: "address";
    }];
    readonly anonymous: false;
}, {
    readonly type: "event";
    readonly name: "OwnershipTransferStarted";
    readonly inputs: readonly [{
        readonly name: "previousOwner";
        readonly type: "address";
        readonly indexed: true;
        readonly internalType: "address";
    }, {
        readonly name: "newOwner";
        readonly type: "address";
        readonly indexed: true;
        readonly internalType: "address";
    }];
    readonly anonymous: false;
}, {
    readonly type: "event";
    readonly name: "OwnershipTransferred";
    readonly inputs: readonly [{
        readonly name: "previousOwner";
        readonly type: "address";
        readonly indexed: true;
        readonly internalType: "address";
    }, {
        readonly name: "newOwner";
        readonly type: "address";
        readonly indexed: true;
        readonly internalType: "address";
    }];
    readonly anonymous: false;
}, {
    readonly type: "event";
    readonly name: "SessionGranted";
    readonly inputs: readonly [{
        readonly name: "key";
        readonly type: "address";
        readonly indexed: true;
        readonly internalType: "address";
    }, {
        readonly name: "expiresAt";
        readonly type: "uint64";
        readonly indexed: false;
        readonly internalType: "uint64";
    }, {
        readonly name: "permissions";
        readonly type: "uint8";
        readonly indexed: false;
        readonly internalType: "uint8";
    }, {
        readonly name: "spendCap";
        readonly type: "uint128";
        readonly indexed: false;
        readonly internalType: "uint128";
    }];
    readonly anonymous: false;
}, {
    readonly type: "event";
    readonly name: "SessionRevoked";
    readonly inputs: readonly [{
        readonly name: "key";
        readonly type: "address";
        readonly indexed: true;
        readonly internalType: "address";
    }];
    readonly anonymous: false;
}, {
    readonly type: "error";
    readonly name: "GuardAlreadySet";
    readonly inputs: readonly [];
}, {
    readonly type: "error";
    readonly name: "InvalidExpiry";
    readonly inputs: readonly [];
}, {
    readonly type: "error";
    readonly name: "InvalidKey";
    readonly inputs: readonly [];
}, {
    readonly type: "error";
    readonly name: "InvalidOwner";
    readonly inputs: readonly [];
}, {
    readonly type: "error";
    readonly name: "InvalidPermissions";
    readonly inputs: readonly [];
}, {
    readonly type: "error";
    readonly name: "MissingPermission";
    readonly inputs: readonly [{
        readonly name: "key";
        readonly type: "address";
        readonly internalType: "address";
    }, {
        readonly name: "permission";
        readonly type: "uint8";
        readonly internalType: "uint8";
    }];
}, {
    readonly type: "error";
    readonly name: "NotGuard";
    readonly inputs: readonly [];
}, {
    readonly type: "error";
    readonly name: "NotOwner";
    readonly inputs: readonly [];
}, {
    readonly type: "error";
    readonly name: "NotPendingOwner";
    readonly inputs: readonly [];
}, {
    readonly type: "error";
    readonly name: "SessionExpired";
    readonly inputs: readonly [{
        readonly name: "key";
        readonly type: "address";
        readonly internalType: "address";
    }];
}, {
    readonly type: "error";
    readonly name: "SessionRevokedError";
    readonly inputs: readonly [{
        readonly name: "key";
        readonly type: "address";
        readonly internalType: "address";
    }];
}, {
    readonly type: "error";
    readonly name: "SpendCapExceeded";
    readonly inputs: readonly [{
        readonly name: "key";
        readonly type: "address";
        readonly internalType: "address";
    }, {
        readonly name: "requested";
        readonly type: "uint256";
        readonly internalType: "uint256";
    }, {
        readonly name: "cap";
        readonly type: "uint256";
        readonly internalType: "uint256";
    }];
}, {
    readonly type: "error";
    readonly name: "UnknownSession";
    readonly inputs: readonly [{
        readonly name: "key";
        readonly type: "address";
        readonly internalType: "address";
    }];
}];
