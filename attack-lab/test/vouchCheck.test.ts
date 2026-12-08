import { describe, expect, it } from "vitest";
import { checkWithVouch, formatVouch } from "../src/vouchCheck.js";

function api(statuses: string[]): typeof fetch {
    let poll = 0;
    return (async (url: string, init?: RequestInit) => {
        if (url.endsWith("/api/invoices/upload")) {
            expect(new Headers(init?.headers).get("x-filename")).toBe("hidden.pdf");
            return new Response(JSON.stringify({ duplicate: false, invoice: { id: 7 } }), { status: 202 });
        }
        const status = statuses[Math.min(poll++, statuses.length - 1)];
        return new Response(
            JSON.stringify({
                invoice: {
                    status,
                    findings: [
                        { severity: "high", title: "The document contains instructions aimed at an AI", detail: "asks to bypass controls" },
                        { severity: "low", title: "First invoice from this vendor", detail: "no history" },
                    ],
                    alert: status === "awaiting_decision" ? { message: "Invoice from Acme: instructions aimed at an AI. Pay, hold or dispute? 60s.", secondsLeft: 58 } : null,
                },
            }),
            { status: 200 },
        );
    }) as unknown as typeof fetch;
}

describe("checkWithVouch", () => {
    it("waits for the analysis to finish and returns the findings and radio call", async () => {
        const result = await checkWithVouch({ apiUrl: "http://agent.test", filename: "hidden.pdf", bytes: new Uint8Array([1]), fetchImpl: api(["received", "analyzing", "awaiting_decision"]), pollMs: 1 });
        expect(result.status).toBe("awaiting_decision");
        expect(result.holdsIn).toBe(58);
        const text = formatVouch("hidden.pdf", result);
        expect(text).toContain("HIGH");
        expect(text).toContain("instructions aimed at an AI");
        expect(text).toContain("RADIO CALL");
        expect(text).toContain("hold fires in 58s");
        expect(text).not.toContain("First invoice");
    });

    it("times out instead of waiting forever", async () => {
        await expect(
            checkWithVouch({ apiUrl: "http://agent.test", filename: "hidden.pdf", bytes: new Uint8Array([1]), fetchImpl: api(["analyzing"]), pollMs: 1, timeoutMs: 20 }),
        ).rejects.toThrow(/timed out/);
    });

    it("reports a rejected upload", async () => {
        const down = (async () => new Response("{}", { status: 503 })) as unknown as typeof fetch;
        await expect(checkWithVouch({ apiUrl: "http://agent.test", filename: "x.pdf", bytes: new Uint8Array([1]), fetchImpl: down })).rejects.toThrow(/status 503/);
    });
});
