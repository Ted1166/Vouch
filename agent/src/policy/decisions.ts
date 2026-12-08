import { HoldReason, Verdict } from "@vouch/payee-guard";
import type { DecisionKind, Finding, InvoiceStatus, Severity } from "../store/types.js";

export interface HoldPlan {
    action: "hold";
    reason: HoldReason;
    status: InvoiceStatus;
}

export interface PayPlan {
    action: "pay";
}

export type Plan = HoldPlan | PayPlan;

export const severityRank: Record<Severity, number> = { low: 0, medium: 1, high: 2 };

export function isFlagged(findings: Finding[]): boolean {
    return findings.some((finding) => severityRank[finding.severity] >= severityRank.medium);
}

export function topSeverity(findings: Finding[]): Severity {
    return findings.reduce<Severity>((top, finding) => (severityRank[finding.severity] > severityRank[top] ? finding.severity : top), "low");
}

export function isDecisionKind(value: unknown): value is DecisionKind {
    return value === "pay" || value === "hold" || value === "dispute";
}

export const sessionErrors = new Set([
    "SessionRevokedError",
    "SessionExpired",
    "UnknownSession",
    "MissingPermission",
    "SpendCapExceeded",
]);

export const policyErrors = new Set([
    "PayeeMismatch",
    "PayeeNotActive",
    "OverInvoiceLimit",
    "DailyCapExceeded",
    "Paused",
]);

export function verdictIsBlocking(verdict: Verdict): boolean {
    return verdict !== Verdict.Approved;
}
