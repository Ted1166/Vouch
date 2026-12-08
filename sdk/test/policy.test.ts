import { describe, expect, it } from "vitest";
import {
    HoldReason,
    Verdict,
    describeVerdict,
    effectiveLimit,
    evaluate,
    recommend,
    timelockRemaining,
    type PolicySnapshot,
    type Vendor,
} from "../src/index.js";

const ACME = "0x1111111111111111111111111111111111111111";
const OTHER = "0x2222222222222222222222222222222222222222";
const ZERO = "0x0000000000000000000000000000000000000000";

const vendor: Vendor = {
    payee: ACME,
    pendingPayee: ZERO,
    previousPayee: ZERO,
    activatedAt: 0n,
    pendingEligibleAt: 0n,
    limit: 0n,
    pendingIdentityId: 0n,
    payeeVerified: false,
    pendingVerified: false,
};

function snapshot(overrides: Partial<PolicySnapshot> = {}): PolicySnapshot {
    return {
        policy: {
            perInvoiceLimit: 1_000n,
            dailyCap: 2_500n,
            timelock: 60,
            holdWindow: 86_400,
            requireVerifiedPayee: false,
        },
        vendor,
        spentToday: 0n,
        vaultBalance: 50_000n,
        paused: false,
        invoiceSeen: false,
        ...overrides,
    };
}

describe("evaluate", () => {
    it("approves a known payee under the limit", () => {
        expect(evaluate(snapshot(), { payee: ACME, amount: 500n })).toBe(Verdict.Approved);
    });

    it("flags a payee mismatch case-insensitively", () => {
        expect(evaluate(snapshot(), { payee: ACME.toUpperCase().replace("0X", "0x") as `0x${string}`, amount: 1n })).toBe(
            Verdict.Approved,
        );
        expect(evaluate(snapshot(), { payee: OTHER, amount: 1n })).toBe(Verdict.PayeeMismatch);
    });

    it("flags a vendor without a confirmed payee", () => {
        const empty = { ...vendor, payee: ZERO as `0x${string}` };
        expect(evaluate(snapshot({ vendor: empty }), { payee: ACME, amount: 1n })).toBe(Verdict.NoActivePayee);
    });

    it("applies limits in the same order as the contract", () => {
        expect(evaluate(snapshot({ paused: true, invoiceSeen: true }), { payee: OTHER, amount: 0n })).toBe(Verdict.Paused);
        expect(evaluate(snapshot({ invoiceSeen: true }), { payee: OTHER, amount: 0n })).toBe(Verdict.DuplicateInvoice);
        expect(evaluate(snapshot(), { payee: OTHER, amount: 0n })).toBe(Verdict.ZeroAmount);
        expect(evaluate(snapshot(), { payee: ACME, amount: 1_001n })).toBe(Verdict.OverInvoiceLimit);
        expect(evaluate(snapshot({ spentToday: 2_000n }), { payee: ACME, amount: 600n })).toBe(Verdict.DailyCapExceeded);
        expect(evaluate(snapshot({ vaultBalance: 10n }), { payee: ACME, amount: 11n })).toBe(Verdict.InsufficientBalance);
    });

    it("allows an exact limit and exact cap", () => {
        expect(evaluate(snapshot(), { payee: ACME, amount: 1_000n })).toBe(Verdict.Approved);
        expect(evaluate(snapshot({ spentToday: 1_500n }), { payee: ACME, amount: 1_000n })).toBe(Verdict.Approved);
    });
});

describe("effectiveLimit", () => {
    it("lets a vendor limit lower the global limit", () => {
        const s = snapshot();
        expect(effectiveLimit(s.policy, { ...vendor, limit: 100n })).toBe(100n);
    });

    it("never lets a vendor limit raise the global limit", () => {
        const s = snapshot();
        expect(effectiveLimit(s.policy, { ...vendor, limit: 10_000n })).toBe(1_000n);
    });
});

describe("recommend", () => {
    it("maps verdicts to actions and hold reasons", () => {
        expect(recommend(Verdict.Approved)).toEqual({ action: "pay", reason: HoldReason.None });
        expect(recommend(Verdict.PayeeMismatch)).toEqual({ action: "hold", reason: HoldReason.PayeeChanged });
        expect(recommend(Verdict.NoActivePayee)).toEqual({ action: "hold", reason: HoldReason.PayeeUnknown });
        expect(recommend(Verdict.OverInvoiceLimit)).toEqual({ action: "hold", reason: HoldReason.OverLimit });
        expect(recommend(Verdict.DailyCapExceeded)).toEqual({ action: "hold", reason: HoldReason.DailyCap });
        expect(recommend(Verdict.Paused).action).toBe("hold");
        expect(recommend(Verdict.DuplicateInvoice).action).toBe("skip");
        expect(recommend(Verdict.ZeroAmount).action).toBe("skip");
    });

    it("describes every verdict", () => {
        for (let v = Verdict.Approved; v <= Verdict.InsufficientBalance; v++) {
            expect(describeVerdict(v).length).toBeGreaterThan(5);
        }
    });
});

describe("timelockRemaining", () => {
    it("counts down to zero", () => {
        expect(timelockRemaining({ ...vendor, pendingEligibleAt: 100n }, 40n)).toBe(60n);
        expect(timelockRemaining({ ...vendor, pendingEligibleAt: 100n }, 200n)).toBe(0n);
        expect(timelockRemaining(vendor, 5n)).toBe(0n);
    });
});
