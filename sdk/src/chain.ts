import { defineChain, type Chain } from "viem";
import type { Deployment } from "./types.js";

export interface ChainOptions {
    id: number;
    name: string;
    rpcUrl: string;
    explorerUrl?: string;
    currencySymbol?: string;
}

export function createChain(options: ChainOptions): Chain {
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

export function explorerTxUrl(explorerUrl: string, hash: string): string {
    return `${explorerUrl.replace(/\/$/, "")}/tx/${hash}`;
}

export function explorerAddressUrl(explorerUrl: string, address: string): string {
    return `${explorerUrl.replace(/\/$/, "")}/address/${address}`;
}

export function parseDeployment(source: string | Record<string, unknown>): Deployment {
    const data = typeof source === "string" ? (JSON.parse(source) as Record<string, unknown>) : source;
    const required = ["chainId", "token", "guard", "sessionKeys", "receipts"];
    for (const key of required) {
        if (data[key] === undefined) throw new Error(`deployment is missing ${key}`);
    }
    return {
        chainId: Number(data.chainId),
        deployer: data.deployer as Deployment["deployer"],
        token: data.token as Deployment["token"],
        guard: data.guard as Deployment["guard"],
        sessionKeys: data.sessionKeys as Deployment["sessionKeys"],
        receipts: data.receipts as Deployment["receipts"],
        identityAdapter: data.identityAdapter as Deployment["identityAdapter"],
        identityRegistry: (data.identityRegistry ??
            "0x0000000000000000000000000000000000000000") as Deployment["identityRegistry"],
    };
}
