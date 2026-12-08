import { type Chain } from "viem";
import type { Deployment } from "./types.js";
export interface ChainOptions {
    id: number;
    name: string;
    rpcUrl: string;
    explorerUrl?: string;
    currencySymbol?: string;
}
export declare function createChain(options: ChainOptions): Chain;
export declare function explorerTxUrl(explorerUrl: string, hash: string): string;
export declare function explorerAddressUrl(explorerUrl: string, address: string): string;
export declare function parseDeployment(source: string | Record<string, unknown>): Deployment;
