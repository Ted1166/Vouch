export declare const payeeIdentityAdapterAbi: readonly [{
    readonly type: "constructor";
    readonly inputs: readonly [{
        readonly name: "registry_";
        readonly type: "address";
        readonly internalType: "address";
    }];
    readonly stateMutability: "nonpayable";
}, {
    readonly type: "function";
    readonly name: "isVerified";
    readonly inputs: readonly [{
        readonly name: "payee";
        readonly type: "address";
        readonly internalType: "address";
    }, {
        readonly name: "identityId";
        readonly type: "uint256";
        readonly internalType: "uint256";
    }];
    readonly outputs: readonly [{
        readonly name: "";
        readonly type: "bool";
        readonly internalType: "bool";
    }];
    readonly stateMutability: "view";
}, {
    readonly type: "function";
    readonly name: "metadataURI";
    readonly inputs: readonly [{
        readonly name: "identityId";
        readonly type: "uint256";
        readonly internalType: "uint256";
    }];
    readonly outputs: readonly [{
        readonly name: "uri";
        readonly type: "string";
        readonly internalType: "string";
    }];
    readonly stateMutability: "view";
}, {
    readonly type: "function";
    readonly name: "registry";
    readonly inputs: readonly [];
    readonly outputs: readonly [{
        readonly name: "";
        readonly type: "address";
        readonly internalType: "contract IERC8004Identity";
    }];
    readonly stateMutability: "view";
}, {
    readonly type: "error";
    readonly name: "InvalidRegistry";
    readonly inputs: readonly [];
}];
