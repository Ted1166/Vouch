import { VouchError, type PayeeGuardClient } from "@vouch/payee-guard";
import { describe, expect, it } from "vitest";
import { Executor, withRetry } from "../src/chain/executor.js";

const noSleep = async () => undefined;
const submission = {
    vendorId: "0x01",
    payee: "0x1111111111111111111111111111111111111111",
    amount: 1n,
    invoiceHash: "0x02",
} as const;

describe("withRetry", () => {
    it("retries transient failures with backoff", async () => {
        let calls = 0;
        const delays: number[] = [];
        const result = await withRetry(
            async () => {
                calls += 1;
                if (calls < 3) throw new Error("network");
                return "ok";
            },
            { retries: 3, baseMs: 100, sleep: async (ms) => void delays.push(ms) },
        );
        expect(result).toBe("ok");
        expect(calls).toBe(3);
        expect(delays).toEqual([100, 200]);
    });

    it("gives up after the retry budget", async () => {
        let calls = 0;
        await expect(
            withRetry(async () => {
                calls += 1;
                throw new Error("network");
            }, { retries: 2, baseMs: 1, sleep: noSleep }),
        ).rejects.toThrow("network");
        expect(calls).toBe(3);
    });

    it("never retries a contract revert", async () => {
        let calls = 0;
        await expect(
            withRetry(async () => {
                calls += 1;
                throw new VouchError("PayeeMismatch", []);
            }, { retries: 5, baseMs: 1, sleep: noSleep }),
        ).rejects.toBeInstanceOf(VouchError);
        expect(calls).toBe(1);
    });
});

describe("Executor", () => {
    it("runs transactions one at a time in order", async () => {
        const order: string[] = [];
        let active = 0;
        let maxActive = 0;
        const slow = (label: string) => async () => {
            active += 1;
            maxActive = Math.max(maxActive, active);
            order.push(`start ${label}`);
            await new Promise((resolve) => setTimeout(resolve, 15));
            order.push(`end ${label}`);
            active -= 1;
            return { hash: `0x${label}` as `0x${string}`, status: "success" as const };
        };
        const client = { pay: slow("a"), hold: slow("b"), expireHold: slow("c") } as unknown as PayeeGuardClient;
        const executor = new Executor(client, { retries: 0, baseMs: 1, sleep: noSleep });
        await Promise.all([executor.pay(submission), executor.hold(submission, 1), executor.expire("0x03")]);
        expect(maxActive).toBe(1);
        expect(order).toEqual(["start a", "end a", "start b", "end b", "start c", "end c"]);
    });

    it("treats a duplicate invoice as already processed", async () => {
        const client = {
            pay: async () => {
                throw new VouchError("DuplicateInvoice", []);
            },
        } as unknown as PayeeGuardClient;
        const executor = new Executor(client, { retries: 0, baseMs: 1, sleep: noSleep });
        const result = await executor.pay(submission);
        expect(result.alreadyProcessed).toBe(true);
    });

    it("keeps the queue alive after a failure", async () => {
        let calls = 0;
        const client = {
            pay: async () => {
                calls += 1;
                if (calls === 1) throw new VouchError("PayeeMismatch", []);
                return { hash: "0xaa" as `0x${string}`, status: "success" as const };
            },
        } as unknown as PayeeGuardClient;
        const executor = new Executor(client, { retries: 0, baseMs: 1, sleep: noSleep });
        await expect(executor.pay(submission)).rejects.toBeInstanceOf(VouchError);
        expect((await executor.pay(submission)).txHash).toBe("0xaa");
    });
});
