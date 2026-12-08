import { describe, expect, it } from "vitest";
import {
    decisionTone,
    errorMessage,
    formatCountdown,
    formatDuration,
    formatMoney,
    holdReasonLabel,
    needsAttention,
    relativeTime,
    shortAddress,
    statusMeta,
} from "../src/lib/format";
import type { InvoiceStatus } from "../src/lib/types";

describe("format", () => {
    it("shortens addresses without losing the ends", () => {
        expect(shortAddress("0x67C1212AA4965f2678E535FbbAD2c62C0F583e58")).toBe("0x67C1...3e58");
        expect(shortAddress("0x1234")).toBe("0x1234");
        expect(shortAddress(null)).toBe("none");
    });

    it("formats countdowns and never goes negative", () => {
        expect(formatCountdown(60)).toBe("1:00");
        expect(formatCountdown(42.2)).toBe("0:43");
        expect(formatCountdown(5)).toBe("0:05");
        expect(formatCountdown(-3)).toBe("0:00");
    });

    it("formats durations in the largest sensible unit", () => {
        expect(formatDuration(45)).toBe("45s");
        expect(formatDuration(60)).toBe("1 min");
        expect(formatDuration(7200)).toBe("2 h");
        expect(formatDuration(86_400)).toBe("1 day");
        expect(formatDuration(172_800)).toBe("2 days");
    });

    it("formats money with grouping and two decimals at least", () => {
        expect(formatMoney("1234567.5")).toBe("1,234,567.50");
        expect(formatMoney("0.1")).toBe("0.10");
        expect(formatMoney("4.9")).toBe("4.90");
        expect(formatMoney("0.009178")).toBe("0.009178");
        expect(formatMoney("5")).toBe("5.00");
        expect(formatMoney(null)).toBe("none");
    });

    it("describes elapsed time", () => {
        expect(relativeTime(1000, 2000)).toBe("just now");
        expect(relativeTime(0, 30_000)).toBe("30s ago");
        expect(relativeTime(0, 5 * 60_000)).toBe("5 min ago");
        expect(relativeTime(0, 3 * 3600_000)).toBe("3 h ago");
    });

    it("has a status entry for every state and flags the ones needing attention", () => {
        const all: InvoiceStatus[] = [
            "received", "analyzing", "awaiting_decision", "submitting", "paid", "held", "needs_owner", "dispute_requested",
            "released", "disputed", "expired", "skipped", "needs_review", "agent_blocked", "error",
        ];
        for (const status of all) {
            expect(statusMeta(status).label.length).toBeGreaterThan(2);
            expect(statusMeta(status).hint.length).toBeGreaterThan(5);
        }
        expect(needsAttention("awaiting_decision")).toBe(true);
        expect(needsAttention("paid")).toBe(false);
        expect(needsAttention("agent_blocked")).toBe(true);
    });

    it("maps decisions and hold reasons to readable labels", () => {
        expect(decisionTone("paid")).toBe("ok");
        expect(decisionTone("held")).toBe("warn");
        expect(decisionTone("disputed")).toBe("bad");
        expect(holdReasonLabel("PayeeChanged")).toBe("Payee changed");
        expect(holdReasonLabel(null)).toBe("");
    });

    it("turns contract and wallet errors into plain language", () => {
        expect(errorMessage({ errorName: "NotOwner" })).toBe("Only the owner wallet can do this");
        expect(errorMessage({ errorName: "TimelockActive" })).toContain("time lock");
        expect(errorMessage({ shortMessage: "User rejected the request." })).toBe("User rejected the request.");
        expect(errorMessage(new Error("boom\nstack"))).toBe("boom");
        expect(errorMessage(42)).toBe("Something went wrong");
        expect(errorMessage({ errorName: "SomethingNew" })).toContain("SomethingNew");
    });
});
