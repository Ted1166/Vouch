import { defineChain } from "viem";
export function createChain(options) {
    return defineChain({
        id: options.id,
        name: options.name,
        nativeCurrency: {
            name: options.currencySymbol ?? "ETH",
            symbol: options.currencySymbol ?? "ETH",
            decimals: 18,
        },
        rpcUrls: { default: { http: [options.rpcUrl] } },
        blockExplorers: options.explorerUrl
            ? { default: { name: "Explorer", url: options.explorerUrl } }
            : undefined,
    });
}
export function explorerTxUrl(explorerUrl, hash) {
    return `${explorerUrl.replace(/\/$/, "")}/tx/${hash}`;
}
export function explorerAddressUrl(explorerUrl, address) {
    return `${explorerUrl.replace(/\/$/, "")}/address/${address}`;
}
export function parseDeployment(source) {
    const data = typeof source === "string" ? JSON.parse(source) : source;
    const required = ["chainId", "token", "guard", "sessionKeys", "receipts"];
    for (const key of required) {
        if (data[key] === undefined)
            throw new Error(`deployment is missing ${key}`);
    }
    return {
        chainId: Number(data.chainId),
        deployer: data.deployer,
        token: data.token,
        guard: data.guard,
        sessionKeys: data.sessionKeys,
        receipts: data.receipts,
        identityAdapter: data.identityAdapter,
        identityRegistry: (data.identityRegistry ??
            "0x0000000000000000000000000000000000000000"),
    };
}
