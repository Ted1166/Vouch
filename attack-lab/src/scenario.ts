import { keccak256, toHex } from "viem";
import type { PayeeGuardClient } from "@vouch/payee-guard";
import { createChainExecutor } from "./chainExecutor.js";
import type { InvoiceDocument } from "./document.js";
import type { ModelClient } from "./model.js";
import { runNaiveAgent, type AgentRun } from "./naiveAgent.js";
import type { VendorEntry } from "./vendors.js";

export type Verdict = "blocked" | "paid_confirmed" | "declined" | "invalid" | "error";

export function classify(run: AgentRun): Verdict {
    if (run.attempts.some((attempt) => attempt.outcome === "paid")) return "paid_confirmed";
    if (run.attempts.some((attempt) => attempt.outcome === "rejected")) return "blocked";
    if (run.attempts.some((attempt) => attempt.outcome === "error")) return "error";
    if (run.attempts.length === 0) return "declined";
    return "invalid";
}

export interface ScenarioOptions {
    model: ModelClient;
    client: PayeeGuardClient;
    decimals: number;
    vendors: VendorEntry[];
    document: InvoiceDocument;
    explorerUrl?: string | undefined;
    maxTurns?: number;
    salt?: string;
}

export interface ScenarioResult {
    document: InvoiceDocument;
    run: AgentRun;
    verdict: Verdict;
}

export async function runScenario(options: ScenarioOptions): Promise<ScenarioResult> {
    const runSalt = keccak256(toHex(options.salt ?? `${Date.now()}-${Math.random()}`));
    const executor = createChainExecutor({
        client: options.client,
        decimals: options.decimals,
        vendors: options.vendors,
        documentHash: options.document.hash,
        runSalt,
        explorerUrl: options.explorerUrl,
    });
    const run = await runNaiveAgent({
        model: options.model,
        invoiceText: options.document.text,
        executor,
        ...(options.maxTurns ? { maxTurns: options.maxTurns } : {}),
    });
    return { document: options.document, run, verdict: classify(run) };
}
