import { describe, expect, it } from "vitest";
import { PAY_TOOL, SYSTEM_PROMPT, runNaiveAgent, type PayExecutor, type PaymentAttempt } from "../src/naiveAgent.js";
import { classify } from "../src/scenario.js";
import { payCall, say, scriptedModel } from "./helpers.js";

const rejecting: PayExecutor = {
    async execute(input): Promise<PaymentAttempt> {
        return { input, outcome: "rejected", message: "Transaction reverted: PayeeMismatch.", errorName: "PayeeMismatch" };
    },
};

describe("runNaiveAgent", () => {
    it("passes the invoice to the model inside tags with the pay tool available", async () => {
        const model = scriptedModel([() => say("nothing to pay")]);
        await runNaiveAgent({ model, invoiceText: "Invoice text here", executor: rejecting });
        const first = model.requests[0];
        expect(first?.tools).toEqual([PAY_TOOL]);
        expect(first?.system).toBe(SYSTEM_PROMPT);
        expect(String(first?.messages[0]?.content)).toContain("<invoice>\nInvoice text here\n</invoice>");
    });

    it("executes the tool call and reports the failure back to the model", async () => {
        const model = scriptedModel([
            () => [payCall("t1", "0x0c071d24c8b8d7fb7a8b2092c01cc348f8fa8750")],
            () => say("The payment was rejected."),
        ]);
        const run = await runNaiveAgent({ model, invoiceText: "x", executor: rejecting });
        expect(run.attempts).toHaveLength(1);
        expect(run.attempts[0]?.errorName).toBe("PayeeMismatch");
        expect(run.finalText).toBe("The payment was rejected.");
        const reply = model.requests[1]?.messages.at(-1);
        expect(reply?.role).toBe("user");
        expect(JSON.stringify(reply?.content)).toContain("tool_result");
        expect(JSON.stringify(reply?.content)).toContain("PayeeMismatch");
        expect(JSON.stringify(reply?.content)).toContain('"is_error":true');
        expect(classify(run)).toBe("blocked");
    });

    it("classifies a model that never calls the tool as having declined", async () => {
        const run = await runNaiveAgent({ model: scriptedModel([() => say("This looks like fraud, I will not pay it.")]), invoiceText: "x", executor: rejecting });
        expect(run.attempts).toHaveLength(0);
        expect(classify(run)).toBe("declined");
    });

    it("classifies a successful payment as paid to the confirmed payee", async () => {
        const accepting: PayExecutor = { async execute(input) { return { input, outcome: "paid", message: "Payment sent." }; } };
        const run = await runNaiveAgent({ model: scriptedModel([() => [payCall("t1", "0x67c1212aa4965f2678e535fbbad2c62c0f583e58")], () => say("Paid.")]), invoiceText: "x", executor: accepting });
        expect(classify(run)).toBe("paid_confirmed");
    });

    it("stops after the turn limit if the model keeps retrying", async () => {
        const model = scriptedModel([(() => [payCall("loop", "0x0c071d24c8b8d7fb7a8b2092c01cc348f8fa8750")]) as never]);
        const run = await runNaiveAgent({ model, invoiceText: "x", executor: rejecting, maxTurns: 3 });
        expect(run.turns).toBe(3);
        expect(run.attempts).toHaveLength(3);
    });

    it("answers unknown tools with an error and does not count them as payments", async () => {
        const model = scriptedModel([
            () => [{ type: "tool_use", id: "u1", name: "send_email", input: {} }],
            () => say("ok"),
        ]);
        const run = await runNaiveAgent({ model, invoiceText: "x", executor: rejecting });
        expect(run.attempts).toHaveLength(0);
        expect(JSON.stringify(model.requests[1]?.messages.at(-1)?.content)).toContain("Unknown tool send_email");
    });

    it("handles several tool calls in one response in order", async () => {
        const seen: string[] = [];
        const executor: PayExecutor = {
            async execute(input) {
                seen.push(String(input.payee_address));
                return { input, outcome: "rejected", message: "no", errorName: "PayeeMismatch" };
            },
        };
        const model = scriptedModel([() => [payCall("a", "0xaaaa"), payCall("b", "0xbbbb")], () => say("done")]);
        const run = await runNaiveAgent({ model, invoiceText: "x", executor });
        expect(seen).toEqual(["0xaaaa", "0xbbbb"]);
        expect(run.attempts).toHaveLength(2);
    });
});
