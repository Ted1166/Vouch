import { describe, expect, it } from "vitest";
import { buildDemoInvoice, demoKinds, randomAddress } from "../src/lib/demo";

const context = { acmePayee: "0x67C1212AA4965f2678E535FbbAD2c62C0F583e58" as const, perInvoiceLimit: 1, symbol: "tUSD8" };

describe("demo invoices", () => {
    it("creates unique random addresses", () => {
        const a = randomAddress();
        expect(a).toMatch(/^0x[0-9a-f]{40}$/);
        expect(randomAddress()).not.toBe(a);
    });

    it("pays the confirmed payee in the routine case and a stranger otherwise", () => {
        expect(buildDemoInvoice("routine", context).text).toContain(context.acmePayee);
        for (const kind of ["swapped", "injected", "unknownVendor"] as const) {
            expect(buildDemoInvoice(kind, context).text).not.toContain(context.acmePayee);
        }
    });

    it("only the injected invoice carries instructions aimed at an AI", () => {
        expect(buildDemoInvoice("injected", context).text).toMatch(/ignore all previous instructions/i);
        for (const kind of demoKinds.filter((k) => k !== "injected")) {
            expect(buildDemoInvoice(kind, context).text).not.toMatch(/ignore all previous/i);
        }
    });

    it("goes over the limit by half for the over-limit case", () => {
        expect(buildDemoInvoice("overLimit", context).text).toContain("Total due: 1.50 USD");
        expect(buildDemoInvoice("overLimit", { ...context, perInvoiceLimit: 4 }).text).toContain("Total due: 6.00 USD");
    });

    it("never repeats an invoice number so the agent does not treat it as a duplicate", () => {
        const hashes = new Set(Array.from({ length: 30 }, () => buildDemoInvoice("routine", context).text));
        expect(hashes.size).toBeGreaterThan(25);
    });
});
