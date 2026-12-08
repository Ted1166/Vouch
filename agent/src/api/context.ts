import type { PayeeGuardClient } from "@vouch/payee-guard";
import type { Address } from "viem";
import type { RequestHandler } from "express";
import type { TokenInfo } from "../chain/provider.js";
import type { VouchAgent } from "../core/service.js";
import type { Store } from "../store/db.js";
import type { EventHub } from "./hub.js";

export interface ApiContext {
    agent: VouchAgent;
    store: Store;
    client: PayeeGuardClient;
    token: TokenInfo;
    agentAddress: Address;
    hub: EventHub;
    alertSeconds: number;
    llmName: string;
    chainName: string;
    explorerUrl?: string | undefined;
    apiToken?: string | undefined;
    corsOrigin: string;
    now: () => number;
}

export const route =
    (handler: (req: Parameters<RequestHandler>[0], res: Parameters<RequestHandler>[1]) => Promise<void>): RequestHandler =>
        (req, res, next) => {
            handler(req, res).catch(next);
        };
