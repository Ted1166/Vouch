import type { Address } from "viem";
import { HoldReason, Verdict, type Policy, type Vendor } from "./types.js";
export declare const SECONDS_PER_DAY = 86400n;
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
export declare function dayBucket(timestamp: bigint): bigint;
export declare function effectiveLimit(policy: Policy, vendor: Vendor): bigint;
export declare function evaluate(snapshot: PolicySnapshot, request: PaymentRequest): Verdict;
export declare function recommend(verdict: Verdict): Recommendation;
export declare function describeVerdict(verdict: Verdict): string;
export declare function timelockRemaining(vendor: Vendor, now: bigint): bigint;
