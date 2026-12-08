export declare const payeeGuardAbi: readonly [{
    readonly type: "constructor";
    readonly inputs: readonly [{
        readonly name: "initialOwner";
        readonly type: "address";
        readonly internalType: "address";
    }, {
        readonly name: "token_";
        readonly type: "address";
        readonly internalType: "address";
    }, {
        readonly name: "sessionKeys_";
        readonly type: "address";
        readonly internalType: "address";
    }, {
        readonly name: "receipts_";
        readonly type: "address";
        readonly internalType: "address";
    }, {
        readonly name: "identity_";
        readonly type: "address";
        readonly internalType: "address";
    }, {
        readonly name: "initialPolicy";
        readonly type: "tuple";
        readonly internalType: "struct IPayeeGuard.Policy";
        readonly components: readonly [{
            readonly name: "perInvoiceLimit";
            readonly type: "uint128";
            readonly internalType: "uint128";
        }, {
            readonly name: "dailyCap";
            readonly type: "uint128";
            readonly internalType: "uint128";
        }, {
            readonly name: "timelock";
            readonly type: "uint32";
            readonly internalType: "uint32";
        }, {
            readonly name: "holdWindow";
            readonly type: "uint32";
            readonly internalType: "uint32";
        }, {
            readonly name: "requireVerifiedPayee";
            readonly type: "bool";
            readonly internalType: "bool";
        }];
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
    readonly name: "balance";
    readonly inputs: readonly [];
    readonly outputs: readonly [{
        readonly name: "";
        readonly type: "uint256";
        readonly internalType: "uint256";
    }];
    readonly stateMutability: "view";
}, {
    readonly type: "function";
    readonly name: "cancelPayee";
    readonly inputs: readonly [{
        readonly name: "vendorId";
        readonly type: "bytes32";
        readonly internalType: "bytes32";
    }];
    readonly outputs: readonly [];
    readonly stateMutability: "nonpayable";
}, {
    readonly type: "function";
    readonly name: "confirmPayee";
    readonly inputs: readonly [{
        readonly name: "vendorId";
        readonly type: "bytes32";
        readonly internalType: "bytes32";
    }];
    readonly outputs: readonly [];
    readonly stateMutability: "nonpayable";
}, {
    readonly type: "function";
    readonly name: "deposit";
    readonly inputs: readonly [{
        readonly name: "amount";
        readonly type: "uint256";
        readonly internalType: "uint256";
    }];
    readonly outputs: readonly [];
    readonly stateMutability: "nonpayable";
}, {
    readonly type: "function";
    readonly name: "disputeHold";
    readonly inputs: readonly [{
        readonly name: "invoiceHash";
        readonly type: "bytes32";
        readonly internalType: "bytes32";
    }];
    readonly outputs: readonly [];
    readonly stateMutability: "nonpayable";
}, {
    readonly type: "function";
    readonly name: "effectiveLimit";
    readonly inputs: readonly [{
        readonly name: "vendorId";
        readonly type: "bytes32";
        readonly internalType: "bytes32";
    }];
    readonly outputs: readonly [{
        readonly name: "";
        readonly type: "uint256";
        readonly internalType: "uint256";
    }];
    readonly stateMutability: "view";
}, {
    readonly type: "function";
    readonly name: "expireHold";
    readonly inputs: readonly [{
        readonly name: "invoiceHash";
        readonly type: "bytes32";
        readonly internalType: "bytes32";
    }];
    readonly outputs: readonly [];
    readonly stateMutability: "nonpayable";
}, {
    readonly type: "function";
    readonly name: "hold";
    readonly inputs: readonly [{
        readonly name: "vendorId";
        readonly type: "bytes32";
        readonly internalType: "bytes32";
    }, {
        readonly name: "claimedPayee";
        readonly type: "address";
        readonly internalType: "address";
    }, {
        readonly name: "amount";
        readonly type: "uint128";
        readonly internalType: "uint128";
    }, {
        readonly name: "invoiceHash";
        readonly type: "bytes32";
        readonly internalType: "bytes32";
    }, {
        readonly name: "reason";
        readonly type: "uint8";
        readonly internalType: "enum IPayeeGuard.HoldReason";
    }];
    readonly outputs: readonly [];
    readonly stateMutability: "nonpayable";
}, {
    readonly type: "function";
    readonly name: "identity";
    readonly inputs: readonly [];
    readonly outputs: readonly [{
        readonly name: "";
        readonly type: "address";
        readonly internalType: "contract IPayeeIdentity";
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
    readonly name: "pause";
    readonly inputs: readonly [];
    readonly outputs: readonly [];
    readonly stateMutability: "nonpayable";
}, {
    readonly type: "function";
    readonly name: "paused";
    readonly inputs: readonly [];
    readonly outputs: readonly [{
        readonly name: "";
        readonly type: "bool";
        readonly internalType: "bool";
    }];
    readonly stateMutability: "view";
}, {
    readonly type: "function";
    readonly name: "pay";
    readonly inputs: readonly [{
        readonly name: "vendorId";
        readonly type: "bytes32";
        readonly internalType: "bytes32";
    }, {
        readonly name: "to";
        readonly type: "address";
        readonly internalType: "address";
    }, {
        readonly name: "amount";
        readonly type: "uint128";
        readonly internalType: "uint128";
    }, {
        readonly name: "invoiceHash";
        readonly type: "bytes32";
        readonly internalType: "bytes32";
    }];
    readonly outputs: readonly [];
    readonly stateMutability: "nonpayable";
}, {
    readonly type: "function";
    readonly name: "payment";
    readonly inputs: readonly [{
        readonly name: "invoiceHash";
        readonly type: "bytes32";
        readonly internalType: "bytes32";
    }];
    readonly outputs: readonly [{
        readonly name: "";
        readonly type: "tuple";
        readonly internalType: "struct IPayeeGuard.Payment";
        readonly components: readonly [{
            readonly name: "vendorId";
            readonly type: "bytes32";
            readonly internalType: "bytes32";
        }, {
            readonly name: "payee";
            readonly type: "address";
            readonly internalType: "address";
        }, {
            readonly name: "amount";
            readonly type: "uint128";
            readonly internalType: "uint128";
        }, {
            readonly name: "status";
            readonly type: "uint8";
            readonly internalType: "enum IPayeeGuard.PaymentStatus";
        }, {
            readonly name: "reason";
            readonly type: "uint8";
            readonly internalType: "enum IPayeeGuard.HoldReason";
        }, {
            readonly name: "createdAt";
            readonly type: "uint64";
            readonly internalType: "uint64";
        }, {
            readonly name: "decideBy";
            readonly type: "uint64";
            readonly internalType: "uint64";
        }];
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
    readonly name: "policy";
    readonly inputs: readonly [];
    readonly outputs: readonly [{
        readonly name: "";
        readonly type: "tuple";
        readonly internalType: "struct IPayeeGuard.Policy";
        readonly components: readonly [{
            readonly name: "perInvoiceLimit";
            readonly type: "uint128";
            readonly internalType: "uint128";
        }, {
            readonly name: "dailyCap";
            readonly type: "uint128";
            readonly internalType: "uint128";
        }, {
            readonly name: "timelock";
            readonly type: "uint32";
            readonly internalType: "uint32";
        }, {
            readonly name: "holdWindow";
            readonly type: "uint32";
            readonly internalType: "uint32";
        }, {
            readonly name: "requireVerifiedPayee";
            readonly type: "bool";
            readonly internalType: "bool";
        }];
    }];
    readonly stateMutability: "view";
}, {
    readonly type: "function";
    readonly name: "preflight";
    readonly inputs: readonly [{
        readonly name: "vendorId";
        readonly type: "bytes32";
        readonly internalType: "bytes32";
    }, {
        readonly name: "to";
        readonly type: "address";
        readonly internalType: "address";
    }, {
        readonly name: "amount";
        readonly type: "uint128";
        readonly internalType: "uint128";
    }, {
        readonly name: "invoiceHash";
        readonly type: "bytes32";
        readonly internalType: "bytes32";
    }];
    readonly outputs: readonly [{
        readonly name: "";
        readonly type: "uint8";
        readonly internalType: "enum IPayeeGuard.Verdict";
    }];
    readonly stateMutability: "view";
}, {
    readonly type: "function";
    readonly name: "proposePayee";
    readonly inputs: readonly [{
        readonly name: "vendorId";
        readonly type: "bytes32";
        readonly internalType: "bytes32";
    }, {
        readonly name: "payee";
        readonly type: "address";
        readonly internalType: "address";
    }, {
        readonly name: "identityId";
        readonly type: "uint256";
        readonly internalType: "uint256";
    }];
    readonly outputs: readonly [];
    readonly stateMutability: "nonpayable";
}, {
    readonly type: "function";
    readonly name: "receipts";
    readonly inputs: readonly [];
    readonly outputs: readonly [{
        readonly name: "";
        readonly type: "address";
        readonly internalType: "contract IReceiptRegistry";
    }];
    readonly stateMutability: "view";
}, {
    readonly type: "function";
    readonly name: "releaseHold";
    readonly inputs: readonly [{
        readonly name: "invoiceHash";
        readonly type: "bytes32";
        readonly internalType: "bytes32";
    }];
    readonly outputs: readonly [];
    readonly stateMutability: "nonpayable";
}, {
    readonly type: "function";
    readonly name: "remainingToday";
    readonly inputs: readonly [];
    readonly outputs: readonly [{
        readonly name: "";
        readonly type: "uint256";
        readonly internalType: "uint256";
    }];
    readonly stateMutability: "view";
}, {
    readonly type: "function";
    readonly name: "removePayee";
    readonly inputs: readonly [{
        readonly name: "vendorId";
        readonly type: "bytes32";
        readonly internalType: "bytes32";
    }];
    readonly outputs: readonly [];
    readonly stateMutability: "nonpayable";
}, {
    readonly type: "function";
    readonly name: "sessionKeys";
    readonly inputs: readonly [];
    readonly outputs: readonly [{
        readonly name: "";
        readonly type: "address";
        readonly internalType: "contract ISessionKeyModule";
    }];
    readonly stateMutability: "view";
}, {
    readonly type: "function";
    readonly name: "setPolicy";
    readonly inputs: readonly [{
        readonly name: "newPolicy";
        readonly type: "tuple";
        readonly internalType: "struct IPayeeGuard.Policy";
        readonly components: readonly [{
            readonly name: "perInvoiceLimit";
            readonly type: "uint128";
            readonly internalType: "uint128";
        }, {
            readonly name: "dailyCap";
            readonly type: "uint128";
            readonly internalType: "uint128";
        }, {
            readonly name: "timelock";
            readonly type: "uint32";
            readonly internalType: "uint32";
        }, {
            readonly name: "holdWindow";
            readonly type: "uint32";
            readonly internalType: "uint32";
        }, {
            readonly name: "requireVerifiedPayee";
            readonly type: "bool";
            readonly internalType: "bool";
        }];
    }];
    readonly outputs: readonly [];
    readonly stateMutability: "nonpayable";
}, {
    readonly type: "function";
    readonly name: "setVendorLimit";
    readonly inputs: readonly [{
        readonly name: "vendorId";
        readonly type: "bytes32";
        readonly internalType: "bytes32";
    }, {
        readonly name: "limit";
        readonly type: "uint128";
        readonly internalType: "uint128";
    }];
    readonly outputs: readonly [];
    readonly stateMutability: "nonpayable";
}, {
    readonly type: "function";
    readonly name: "spentToday";
    readonly inputs: readonly [];
    readonly outputs: readonly [{
        readonly name: "";
        readonly type: "uint256";
        readonly internalType: "uint256";
    }];
    readonly stateMutability: "view";
}, {
    readonly type: "function";
    readonly name: "token";
    readonly inputs: readonly [];
    readonly outputs: readonly [{
        readonly name: "";
        readonly type: "address";
        readonly internalType: "contract IERC20";
    }];
    readonly stateMutability: "view";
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
    readonly type: "function";
    readonly name: "unpause";
    readonly inputs: readonly [];
    readonly outputs: readonly [];
    readonly stateMutability: "nonpayable";
}, {
    readonly type: "function";
    readonly name: "vendor";
    readonly inputs: readonly [{
        readonly name: "vendorId";
        readonly type: "bytes32";
        readonly internalType: "bytes32";
    }];
    readonly outputs: readonly [{
        readonly name: "";
        readonly type: "tuple";
        readonly internalType: "struct IPayeeGuard.Vendor";
        readonly components: readonly [{
            readonly name: "payee";
            readonly type: "address";
            readonly internalType: "address";
        }, {
            readonly name: "pendingPayee";
            readonly type: "address";
            readonly internalType: "address";
        }, {
            readonly name: "previousPayee";
            readonly type: "address";
            readonly internalType: "address";
        }, {
            readonly name: "activatedAt";
            readonly type: "uint64";
            readonly internalType: "uint64";
        }, {
            readonly name: "pendingEligibleAt";
            readonly type: "uint64";
            readonly internalType: "uint64";
        }, {
            readonly name: "limit";
            readonly type: "uint128";
            readonly internalType: "uint128";
        }, {
            readonly name: "pendingIdentityId";
            readonly type: "uint256";
            readonly internalType: "uint256";
        }, {
            readonly name: "payeeVerified";
            readonly type: "bool";
            readonly internalType: "bool";
        }, {
            readonly name: "pendingVerified";
            readonly type: "bool";
            readonly internalType: "bool";
        }];
    }];
    readonly stateMutability: "view";
}, {
    readonly type: "function";
    readonly name: "withdraw";
    readonly inputs: readonly [{
        readonly name: "to";
        readonly type: "address";
        readonly internalType: "address";
    }, {
        readonly name: "amount";
        readonly type: "uint256";
        readonly internalType: "uint256";
    }];
    readonly outputs: readonly [];
    readonly stateMutability: "nonpayable";
}, {
    readonly type: "event";
    readonly name: "Funded";
    readonly inputs: readonly [{
        readonly name: "from";
        readonly type: "address";
        readonly indexed: true;
        readonly internalType: "address";
    }, {
        readonly name: "amount";
        readonly type: "uint256";
        readonly indexed: false;
        readonly internalType: "uint256";
    }];
    readonly anonymous: false;
}, {
    readonly type: "event";
    readonly name: "HoldDisputed";
    readonly inputs: readonly [{
        readonly name: "invoiceHash";
        readonly type: "bytes32";
        readonly indexed: true;
        readonly internalType: "bytes32";
    }, {
        readonly name: "vendorId";
        readonly type: "bytes32";
        readonly indexed: true;
        readonly internalType: "bytes32";
    }];
    readonly anonymous: false;
}, {
    readonly type: "event";
    readonly name: "HoldExpired";
    readonly inputs: readonly [{
        readonly name: "invoiceHash";
        readonly type: "bytes32";
        readonly indexed: true;
        readonly internalType: "bytes32";
    }, {
        readonly name: "vendorId";
        readonly type: "bytes32";
        readonly indexed: true;
        readonly internalType: "bytes32";
    }];
    readonly anonymous: false;
}, {
    readonly type: "event";
    readonly name: "HoldReleased";
    readonly inputs: readonly [{
        readonly name: "invoiceHash";
        readonly type: "bytes32";
        readonly indexed: true;
        readonly internalType: "bytes32";
    }, {
        readonly name: "vendorId";
        readonly type: "bytes32";
        readonly indexed: true;
        readonly internalType: "bytes32";
    }, {
        readonly name: "payee";
        readonly type: "address";
        readonly indexed: true;
        readonly internalType: "address";
    }, {
        readonly name: "amount";
        readonly type: "uint128";
        readonly indexed: false;
        readonly internalType: "uint128";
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
    readonly name: "PausedSet";
    readonly inputs: readonly [{
        readonly name: "paused";
        readonly type: "bool";
        readonly indexed: false;
        readonly internalType: "bool";
    }];
    readonly anonymous: false;
}, {
    readonly type: "event";
    readonly name: "PayeeCancelled";
    readonly inputs: readonly [{
        readonly name: "vendorId";
        readonly type: "bytes32";
        readonly indexed: true;
        readonly internalType: "bytes32";
    }, {
        readonly name: "payee";
        readonly type: "address";
        readonly indexed: true;
        readonly internalType: "address";
    }];
    readonly anonymous: false;
}, {
    readonly type: "event";
    readonly name: "PayeeConfirmed";
    readonly inputs: readonly [{
        readonly name: "vendorId";
        readonly type: "bytes32";
        readonly indexed: true;
        readonly internalType: "bytes32";
    }, {
        readonly name: "previousPayee";
        readonly type: "address";
        readonly indexed: true;
        readonly internalType: "address";
    }, {
        readonly name: "payee";
        readonly type: "address";
        readonly indexed: true;
        readonly internalType: "address";
    }];
    readonly anonymous: false;
}, {
    readonly type: "event";
    readonly name: "PayeeProposed";
    readonly inputs: readonly [{
        readonly name: "vendorId";
        readonly type: "bytes32";
        readonly indexed: true;
        readonly internalType: "bytes32";
    }, {
        readonly name: "payee";
        readonly type: "address";
        readonly indexed: true;
        readonly internalType: "address";
    }, {
        readonly name: "eligibleAt";
        readonly type: "uint64";
        readonly indexed: false;
        readonly internalType: "uint64";
    }, {
        readonly name: "verified";
        readonly type: "bool";
        readonly indexed: false;
        readonly internalType: "bool";
    }];
    readonly anonymous: false;
}, {
    readonly type: "event";
    readonly name: "PayeeRemoved";
    readonly inputs: readonly [{
        readonly name: "vendorId";
        readonly type: "bytes32";
        readonly indexed: true;
        readonly internalType: "bytes32";
    }, {
        readonly name: "payee";
        readonly type: "address";
        readonly indexed: true;
        readonly internalType: "address";
    }];
    readonly anonymous: false;
}, {
    readonly type: "event";
    readonly name: "PaymentExecuted";
    readonly inputs: readonly [{
        readonly name: "invoiceHash";
        readonly type: "bytes32";
        readonly indexed: true;
        readonly internalType: "bytes32";
    }, {
        readonly name: "vendorId";
        readonly type: "bytes32";
        readonly indexed: true;
        readonly internalType: "bytes32";
    }, {
        readonly name: "payee";
        readonly type: "address";
        readonly indexed: true;
        readonly internalType: "address";
    }, {
        readonly name: "amount";
        readonly type: "uint128";
        readonly indexed: false;
        readonly internalType: "uint128";
    }, {
        readonly name: "agent";
        readonly type: "address";
        readonly indexed: false;
        readonly internalType: "address";
    }];
    readonly anonymous: false;
}, {
    readonly type: "event";
    readonly name: "PaymentHeld";
    readonly inputs: readonly [{
        readonly name: "invoiceHash";
        readonly type: "bytes32";
        readonly indexed: true;
        readonly internalType: "bytes32";
    }, {
        readonly name: "vendorId";
        readonly type: "bytes32";
        readonly indexed: true;
        readonly internalType: "bytes32";
    }, {
        readonly name: "claimedPayee";
        readonly type: "address";
        readonly indexed: true;
        readonly internalType: "address";
    }, {
        readonly name: "amount";
        readonly type: "uint128";
        readonly indexed: false;
        readonly internalType: "uint128";
    }, {
        readonly name: "reason";
        readonly type: "uint8";
        readonly indexed: false;
        readonly internalType: "enum IPayeeGuard.HoldReason";
    }, {
        readonly name: "decideBy";
        readonly type: "uint64";
        readonly indexed: false;
        readonly internalType: "uint64";
    }];
    readonly anonymous: false;
}, {
    readonly type: "event";
    readonly name: "PolicyUpdated";
    readonly inputs: readonly [{
        readonly name: "perInvoiceLimit";
        readonly type: "uint128";
        readonly indexed: false;
        readonly internalType: "uint128";
    }, {
        readonly name: "dailyCap";
        readonly type: "uint128";
        readonly indexed: false;
        readonly internalType: "uint128";
    }, {
        readonly name: "timelock";
        readonly type: "uint32";
        readonly indexed: false;
        readonly internalType: "uint32";
    }, {
        readonly name: "holdWindow";
        readonly type: "uint32";
        readonly indexed: false;
        readonly internalType: "uint32";
    }, {
        readonly name: "requireVerifiedPayee";
        readonly type: "bool";
        readonly indexed: false;
        readonly internalType: "bool";
    }];
    readonly anonymous: false;
}, {
    readonly type: "event";
    readonly name: "VendorLimitSet";
    readonly inputs: readonly [{
        readonly name: "vendorId";
        readonly type: "bytes32";
        readonly indexed: true;
        readonly internalType: "bytes32";
    }, {
        readonly name: "limit";
        readonly type: "uint128";
        readonly indexed: false;
        readonly internalType: "uint128";
    }];
    readonly anonymous: false;
}, {
    readonly type: "event";
    readonly name: "Withdrawn";
    readonly inputs: readonly [{
        readonly name: "to";
        readonly type: "address";
        readonly indexed: true;
        readonly internalType: "address";
    }, {
        readonly name: "amount";
        readonly type: "uint256";
        readonly indexed: false;
        readonly internalType: "uint256";
    }];
    readonly anonymous: false;
}, {
    readonly type: "error";
    readonly name: "DailyCapExceeded";
    readonly inputs: readonly [{
        readonly name: "attempted";
        readonly type: "uint256";
        readonly internalType: "uint256";
    }, {
        readonly name: "cap";
        readonly type: "uint256";
        readonly internalType: "uint256";
    }];
}, {
    readonly type: "error";
    readonly name: "DuplicateInvoice";
    readonly inputs: readonly [{
        readonly name: "invoiceHash";
        readonly type: "bytes32";
        readonly internalType: "bytes32";
    }];
}, {
    readonly type: "error";
    readonly name: "HoldWindowClosed";
    readonly inputs: readonly [{
        readonly name: "decideBy";
        readonly type: "uint64";
        readonly internalType: "uint64";
    }];
}, {
    readonly type: "error";
    readonly name: "HoldWindowOpen";
    readonly inputs: readonly [{
        readonly name: "decideBy";
        readonly type: "uint64";
        readonly internalType: "uint64";
    }];
}, {
    readonly type: "error";
    readonly name: "InvalidOwner";
    readonly inputs: readonly [];
}, {
    readonly type: "error";
    readonly name: "InvalidPayee";
    readonly inputs: readonly [];
}, {
    readonly type: "error";
    readonly name: "InvalidPolicy";
    readonly inputs: readonly [];
}, {
    readonly type: "error";
    readonly name: "InvalidReason";
    readonly inputs: readonly [];
}, {
    readonly type: "error";
    readonly name: "InvalidVendor";
    readonly inputs: readonly [];
}, {
    readonly type: "error";
    readonly name: "NoPendingPayee";
    readonly inputs: readonly [{
        readonly name: "vendorId";
        readonly type: "bytes32";
        readonly internalType: "bytes32";
    }];
}, {
    readonly type: "error";
    readonly name: "NotHeld";
    readonly inputs: readonly [{
        readonly name: "invoiceHash";
        readonly type: "bytes32";
        readonly internalType: "bytes32";
    }];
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
    readonly name: "OverInvoiceLimit";
    readonly inputs: readonly [{
        readonly name: "amount";
        readonly type: "uint256";
        readonly internalType: "uint256";
    }, {
        readonly name: "limit";
        readonly type: "uint256";
        readonly internalType: "uint256";
    }];
}, {
    readonly type: "error";
    readonly name: "Paused";
    readonly inputs: readonly [];
}, {
    readonly type: "error";
    readonly name: "PayeeMismatch";
    readonly inputs: readonly [{
        readonly name: "expected";
        readonly type: "address";
        readonly internalType: "address";
    }, {
        readonly name: "provided";
        readonly type: "address";
        readonly internalType: "address";
    }];
}, {
    readonly type: "error";
    readonly name: "PayeeNotActive";
    readonly inputs: readonly [{
        readonly name: "vendorId";
        readonly type: "bytes32";
        readonly internalType: "bytes32";
    }];
}, {
    readonly type: "error";
    readonly name: "PayeeNotVerified";
    readonly inputs: readonly [{
        readonly name: "payee";
        readonly type: "address";
        readonly internalType: "address";
    }, {
        readonly name: "identityId";
        readonly type: "uint256";
        readonly internalType: "uint256";
    }];
}, {
    readonly type: "error";
    readonly name: "Reentrancy";
    readonly inputs: readonly [];
}, {
    readonly type: "error";
    readonly name: "TimelockActive";
    readonly inputs: readonly [{
        readonly name: "eligibleAt";
        readonly type: "uint64";
        readonly internalType: "uint64";
    }];
}, {
    readonly type: "error";
    readonly name: "TokenCallFailed";
    readonly inputs: readonly [];
}, {
    readonly type: "error";
    readonly name: "ZeroAddress";
    readonly inputs: readonly [];
}, {
    readonly type: "error";
    readonly name: "ZeroAmount";
    readonly inputs: readonly [];
}];
