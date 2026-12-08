import { HoldReason, PayeeGuardClient, VouchError } from "@vouch/payee-guard";
import type { Address, Hex } from "viem";

export interface Submission {
    vendorId: Hex;
    payee: Address;
    amount: bigint;
    invoiceHash: Hex;
}

export interface ExecutionResult {
    txHash: Hex;
    status: "success" | "reverted";
    alreadyProcessed: boolean;
}

export interface RetryOptions {
    retries: number;
    baseMs: number;
    sleep?: (ms: number) => Promise<void>;
}

const defaultSleep = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

export async function withRetry<T>(operation: () => Promise<T>, options: RetryOptions): Promise<T> {
    const sleep = options.sleep ?? defaultSleep;
    let attempt = 0;
    for (; ;) {
        try {
            return await operation();
        } catch (error) {
            if (error instanceof VouchError || attempt >= options.retries) throw error;
            await sleep(options.baseMs * 2 ** attempt);
            attempt += 1;
        }
    }
}

export class Executor {
    private tail: Promise<unknown> = Promise.resolve();

    constructor(
        private readonly client: PayeeGuardClient,
        private readonly retry: RetryOptions = { retries: 3, baseMs: 600 },
    ) { }

    pay(submission: Submission): Promise<ExecutionResult> {
        return this.enqueue(() => this.client.pay(submission));
    }

    hold(submission: Submission, reason: HoldReason): Promise<ExecutionResult> {
        return this.enqueue(() => this.client.hold(submission, reason));
    }

    expire(invoiceHash: Hex): Promise<ExecutionResult> {
        return this.enqueue(() => this.client.expireHold(invoiceHash));
    }

    private enqueue(call: () => Promise<{ hash: Hex; status: "success" | "reverted" }>): Promise<ExecutionResult> {
        const run = this.tail.then(() => this.run(call));
        this.tail = run.catch(() => undefined);
        return run;
    }

    private async run(call: () => Promise<{ hash: Hex; status: "success" | "reverted" }>): Promise<ExecutionResult> {
        try {
            const result = await withRetry(call, this.retry);
            return { txHash: result.hash, status: result.status, alreadyProcessed: false };
        } catch (error) {
            if (error instanceof VouchError && error.errorName === "DuplicateInvoice") {
                return { txHash: "0x" as Hex, status: "success", alreadyProcessed: true };
            }
            throw error;
        }
    }
}
