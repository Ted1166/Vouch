import type { Address } from "viem";
import { HoldReason, Verdict, type Policy, type Vendor } from "./types.js";

export const SECONDS_PER_DAY = 86_400n;

export interface PolicySnapshot {
    policy: Policy;
    vendor: Vendor;
    spentToday: bigint;
    vaultBalance: bigint;
    paused: boolean;
    invoiceSeen: boolean;
}

export interface PaymentRequest {
    payee: Address;
    amount: bigint;
}

export interface Recommendation {
    action: "pay" | "hold" | "skip";
    reason: HoldReason;
}

const ZERO_ADDRESS = "0x0000000000000000000000000000000000000000";

export function dayBucket(timestamp: bigint): bigint {
    return timestamp / SECONDS_PER_DAY;
}

export function effectiveLimit(policy: Policy, vendor: Vendor): bigint {
    const global = policy.perInvoiceLimit;
    return vendor.limit !== 0n && vendor.limit < global ? vendor.limit : global;
}

export function evaluate(snapshot: PolicySnapshot, request: PaymentRequest): Verdict {
    const { policy, vendor } = snapshot;
    if (snapshot.paused) return Verdict.Paused;
    if (snapshot.invoiceSeen) return Verdict.DuplicateInvoice;
    if (request.amount === 0n) return Verdict.ZeroAmount;
    if (vendor.payee.toLowerCase() === ZERO_ADDRESS) return Verdict.NoActivePayee;
    if (request.payee.toLowerCase() !== vendor.payee.toLowerCase()) return Verdict.PayeeMismatch;
    if (request.amount > effectiveLimit(policy, vendor)) return Verdict.OverInvoiceLimit;
    if (snapshot.spentToday + request.amount > policy.dailyCap) return Verdict.DailyCapExceeded;
    if (snapshot.vaultBalance < request.amount) return Verdict.InsufficientBalance;
    return Verdict.Approved;
}

export function recommend(verdict: Verdict): Recommendation {
    switch (verdict) {
        case Verdict.Approved:
            return { action: "pay", reason: HoldReason.None };
        case Verdict.PayeeMismatch:
            return { action: "hold", reason: HoldReason.PayeeChanged };
        case Verdict.NoActivePayee:
            return { action: "hold", reason: HoldReason.PayeeUnknown };
        case Verdict.OverInvoiceLimit:
            return { action: "hold", reason: HoldReason.OverLimit };
        case Verdict.DailyCapExceeded:
            return { action: "hold", reason: HoldReason.DailyCap };
        case Verdict.Paused:
        case Verdict.InsufficientBalance:
            return { action: "hold", reason: HoldReason.Flagged };
        case Verdict.DuplicateInvoice:
        case Verdict.ZeroAmount:
            return { action: "skip", reason: HoldReason.None };
    }
}

export function describeVerdict(verdict: Verdict): string {
    switch (verdict) {
        case Verdict.Approved:
            return "Payee confirmed and within limits";
        case Verdict.Paused:
            return "Payments are paused by the owner";
        case Verdict.DuplicateInvoice:
            return "This invoice has already been processed";
        case Verdict.ZeroAmount:
            return "Invoice amount is zero";
        case Verdict.NoActivePayee:
            return "No confirmed payee exists for this vendor";
        case Verdict.PayeeMismatch:
            return "The payment address does not match the confirmed payee";
        case Verdict.OverInvoiceLimit:
            return "Amount is above the per-invoice limit";
        case Verdict.DailyCapExceeded:
            return "Payment would exceed the daily cap";
        case Verdict.InsufficientBalance:
            return "The vault balance is too low";
    }
}

export function timelockRemaining(vendor: Vendor, now: bigint): bigint {
    if (vendor.pendingEligibleAt === 0n) return 0n;
    return vendor.pendingEligibleAt > now ? vendor.pendingEligibleAt - now : 0n;
}
