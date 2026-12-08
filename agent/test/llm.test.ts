import { describe, expect, it } from "vitest";
import { AnthropicLlm, LlmError, createLlm } from "../src/llm/client.js";
import { explainAlert, sanitizeText, templateAlert, type AlertContext } from "../src/llm/explainAlert.js";

const context: AlertContext = {
    invoiceNumber: "212",
    vendorName: "Acme Supplies",
    amountText: "0.90",
    tokenSymbol: "tUSD8",
    findings: [
        { code: "payee_mismatch", severity: "high", title: "Payee address differs from the confirmed payee", detail: "confirmed 0x1111...1111, invoice asks for 0x2222...2222" },
        { code: "first_invoice", severity: "low", title: "First invoice from this vendor", detail: "no history" },
    ],
    verdictLabel: "The payment address does not match the confirmed payee",
    seconds: 60,
};

describe("templateAlert", () => {
    it("leads with the most serious finding", () => {
        const text = templateAlert(context);
        expect(text).toContain("Invoice #212 from Acme Supplies");
        expect(text).toContain("0.90 tUSD8");
        expect(text).toContain("Payee address differs");
        expect(text).toContain("Pay, hold or dispute? 60s.");
    });
});

describe("sanitizeText", () => {
    it("removes markup and control characters and caps length", () => {
        expect(sanitizeText("<b>hi</b>\n\u0007 `x` #12")).toBe("bhi/b x #12");
        expect(sanitizeText("a".repeat(1000), 50)).toHaveLength(50);
    });
});

describe("explainAlert", () => {
    it("falls back to the template when there is no model", async () => {
        expect(await explainAlert(context)).toBe(templateAlert(context));
    });

    it("uses model prose and adds the countdown", async () => {
        const llm = {
            name: "fake",
            async complete() {
                return "The address on this Acme invoice is not the one we confirmed for 0.90 tUSD8. Pay, hold or dispute?";
            },
        };
        const text = await explainAlert(context, llm);
        expect(text).toContain("not the one we confirmed");
        expect(text.endsWith("(60s)")).toBe(true);
    });

    it("never lets the model see the raw document", async () => {
        let user = "";
        const llm = {
            name: "spy",
            async complete(request: { user: string }) {
                user = request.user;
                return "A fine alert sentence that is long enough to use. Pay, hold or dispute?";
            },
        };
        await explainAlert(context, llm);
        expect(JSON.parse(user).findings).toHaveLength(2);
        expect(user).not.toContain("document");
    });

    it("falls back when the model fails or returns junk", async () => {
        const failing = { name: "f", async complete(): Promise<string> { throw new Error("down"); } };
        const junk = { name: "j", async complete() { return "ok"; } };
        expect(await explainAlert(context, failing)).toBe(templateAlert(context));
        expect(await explainAlert(context, junk)).toBe(templateAlert(context));
    });
});

describe("AnthropicLlm", () => {
    const make = (impl: typeof fetch) => new AnthropicLlm({ apiKey: "k", model: "m", fetchImpl: impl });
    const ok = (body: unknown, status = 200) => async () => new Response(JSON.stringify(body), { status });

    it("sends the key, model and a zero temperature and joins text parts", async () => {
        let seen: { headers: Record<string, string>; body: Record<string, unknown> } | undefined;
        const llm = make(async (_url, init) => {
            seen = {
                headers: init?.headers as Record<string, string>,
                body: JSON.parse(String(init?.body)) as Record<string, unknown>,
            };
            return new Response(JSON.stringify({ content: [{ type: "text", text: "he" }, { type: "text", text: "llo" }] }), { status: 200 });
        });
        expect(await llm.complete({ system: "s", user: "u" })).toBe("hello");
        expect(seen?.headers["x-api-key"]).toBe("k");
        expect(seen?.body.model).toBe("m");
        expect(seen?.body.temperature).toBe(0);
        expect(seen?.body.system).toBe("s");
    });

    it("marks rate limits and server errors as retryable", async () => {
        await expect(make(ok({}, 429)).complete({ system: "s", user: "u" })).rejects.toMatchObject({ retryable: true });
        await expect(make(ok({}, 400)).complete({ system: "s", user: "u" })).rejects.toMatchObject({ retryable: false });
    });

    it("rejects empty responses", async () => {
        await expect(make(ok({ content: [] })).complete({ system: "s", user: "u" })).rejects.toBeInstanceOf(LlmError);
    });
});

describe("createLlm", () => {
    it("returns nothing unless a provider and key are configured", () => {
        expect(createLlm({ LLM_PROVIDER: "none", LLM_MODEL: "m" })).toBeUndefined();
        expect(createLlm({ LLM_PROVIDER: "anthropic", LLM_MODEL: "m" })).toBeUndefined();
        expect(createLlm({ LLM_PROVIDER: "anthropic", ANTHROPIC_API_KEY: "k", LLM_MODEL: "m" })?.name).toBe("anthropic:m");
    });
});
