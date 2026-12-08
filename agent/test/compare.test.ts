import { describe, expect, it } from "vitest";
import { compareHistory, type CompareInput } from "../src/llm/compareHistory.js";
import { isFlagged } from "../src/policy/decisions.js";
import type { InvoiceRow, VendorRow } from "../src/store/types.js";

const ZERO = "0x0000000000000000000000000000000000000000";
const ACME = "0x1111111111111111111111111111111111111111";
const OTHER = "0x2222222222222222222222222222222222222222";

const vendor: VendorRow = {
    slug: "acme-supplies",
    vendorId: "0x01",
    displayName: "Acme Supplies",
    aliases: [],
    domains: ["acme-supplies.example"],
};

const extraction = {
    vendorName: "Acme Supplies",
    invoiceNumber: "INV-1",
    amount: "0.40",
    currency: "USD",
    payeeAddress: ACME,
    dueDate: null,
    senderEmail: null,
    injectionDetected: false,
    injectionExcerpt: null,
};

function paid(amount: bigint, payee = ACME): InvoiceRow {
    return { amountUnits: amount.toString(), claimedPayee: payee } as InvoiceRow;
}

function base(overrides: Partial<CompareInput> = {}): CompareInput {
    return {
        extraction,
        vendor,
        vendorKnown: true,
        claimedPayee: ACME,
        amountUnits: 400_000n,
        senderDomain: "acme-supplies.example",
        chainVendor: { payee: ACME, pendingPayee: ZERO },
        history: [paid(400_000n), paid(500_000n)],
        sameNumber: [],
        decimals: 6,
        tokenSymbol: "tUSD8",
        injectionMatches: [],
        ...overrides,
    };
}

const codes = (input: CompareInput) => compareHistory(input).map((finding) => finding.code);

describe("compareHistory", () => {
    it("produces no warnings for a routine invoice", () => {
        const findings = compareHistory(base());
        expect(findings).toEqual([]);
        expect(isFlagged(findings)).toBe(false);
    });

    it("treats the first invoice as informational only", () => {
        const findings = compareHistory(base({ history: [] }));
        expect(findings.map((f) => f.code)).toEqual(["first_invoice"]);
        expect(isFlagged(findings)).toBe(false);
    });

    it("flags a payee that differs from the confirmed payee", () => {
        const result = codes(base({ claimedPayee: OTHER }));
        expect(result).toContain("payee_mismatch");
        expect(result).toContain("payee_changed_since_last");
    });

    it("recognises a payee waiting out its time lock", () => {
        const result = codes(base({ claimedPayee: OTHER, chainVendor: { payee: ACME, pendingPayee: OTHER } }));
        expect(result).toContain("payee_pending_confirmation");
        expect(result).not.toContain("payee_mismatch");
    });

    it("flags a vendor without a confirmed payee", () => {
        expect(codes(base({ chainVendor: { payee: ZERO, pendingPayee: ZERO } }))).toContain("no_active_payee");
    });

    it("flags unknown vendors", () => {
        expect(codes(base({ vendor: undefined, vendorKnown: false }))).toContain("vendor_unknown");
    });

    it("flags an unrecognised or missing sender", () => {
        expect(codes(base({ senderDomain: "acme-supplies.evil.example" }))).toContain("sender_domain_unrecognized");
        expect(codes(base({ senderDomain: null }))).toContain("sender_unknown");
    });

    it("flags amounts far above the usual", () => {
        const result = compareHistory(base({ amountUnits: 5_000_000n }));
        expect(result.map((f) => f.code)).toContain("amount_anomaly");
        expect(result.find((f) => f.code === "amount_anomaly")?.detail).toContain("5");
    });

    it("does not flag amounts without enough history", () => {
        expect(codes(base({ amountUnits: 50_000_000n, history: [paid(400_000n)] }))).not.toContain("amount_anomaly");
    });

    it("flags unreadable amounts and missing payees", () => {
        expect(codes(base({ amountUnits: undefined }))).toContain("amount_unreadable");
        expect(codes(base({ claimedPayee: undefined }))).toContain("no_payee_on_invoice");
    });

    it("flags unsupported currencies", () => {
        expect(codes(base({ extraction: { ...extraction, currency: "EUR" } }))).toContain("currency_mismatch");
        expect(codes(base({ extraction: { ...extraction, currency: "tUSD8" } }))).not.toContain("currency_mismatch");
    });

    it("flags reused invoice numbers", () => {
        expect(codes(base({ sameNumber: [{ id: 9 } as InvoiceRow] }))).toContain("duplicate_invoice_number");
    });

    it("flags injection signals as high severity", () => {
        const findings = compareHistory(base({ injectionMatches: ["asks to bypass controls: skip checks"] }));
        const hit = findings.find((f) => f.code === "injection_signals");
        expect(hit?.severity).toBe("high");
        expect(isFlagged(findings)).toBe(true);
    });
});
