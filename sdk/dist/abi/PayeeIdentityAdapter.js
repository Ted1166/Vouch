export const payeeIdentityAdapterAbi = [
    {
        "type": "constructor",
        "inputs": [
            {
                "name": "registry_",
                "type": "address",
                "internalType": "address"
            }
        ],
        "stateMutability": "nonpayable"
    },
    {
        "type": "function",
        "name": "isVerified",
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
        "name": "metadataURI",
        "inputs": [
            {
                "name": "identityId",
                "type": "uint256",
                "internalType": "uint256"
            }
        ],
        "outputs": [
            {
                "name": "uri",
                "type": "string",
                "internalType": "string"
            }
        ],
        "stateMutability": "view"
    },
    {
        "type": "function",
        "name": "registry",
        "inputs": [],
        "outputs": [
            {
                "name": "",
                "type": "address",
                "internalType": "contract IERC8004Identity"
            }
        ],
        "stateMutability": "view"
    },
    {
        "type": "error",
        "name": "InvalidRegistry",
        "inputs": []
    }
];
