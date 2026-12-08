import type { InvoiceStatus } from "./types";

export function shortAddress(address: string | null | undefined, lead = 6, tail = 4): string {
    if (!address) return "none";
    if (address.length <= lead + tail + 3) return address;
    return `${address.slice(0, lead)}...${address.slice(-tail)}`;
}

export function shortHash(hash: string | null | undefined): string {
    return shortAddress(hash, 10, 6);
}

export function formatCountdown(totalSeconds: number): string {
    const safe = Math.max(0, Math.ceil(totalSeconds));
    const minutes = Math.floor(safe / 60);
    const seconds = safe % 60;
    return `${minutes}:${seconds.toString().padStart(2, "0")}`;
}

export function formatDuration(totalSeconds: number): string {
    const safe = Math.max(0, Math.round(totalSeconds));
    if (safe < 60) return `${safe}s`;
    if (safe < 3600) return `${Math.round(safe / 60)} min`;
    if (safe < 86_400) return `${Math.round((safe / 3600) * 10) / 10} h`;
    const days = Math.round((safe / 86_400) * 10) / 10;
    return `${days} ${days === 1 ? "day" : "days"}`;
}

export function formatMoney(display: string | null | undefined, maxDecimals = 6): string {
    if (display === null || display === undefined || display === "") return "none";
    const [whole = "0", fraction = ""] = display.split(".");
    const grouped = whole.replace(/\B(?=(\d{3})+(?!\d))/g, ",");
    const trimmed = fraction.slice(0, maxDecimals).replace(/0+$/, "");
    const padded = trimmed.length === 0 ? "00" : trimmed.length === 1 ? `${trimmed}0` : trimmed;
    return `${grouped}.${padded}`;
}

export function relativeTime(thenMs: number, nowMs: number): string {
    const seconds = Math.max(0, Math.round((nowMs - thenMs) / 1000));
    if (seconds < 5) return "just now";
    if (seconds < 60) return `${seconds}s ago`;
    const minutes = Math.round(seconds / 60);
    if (minutes < 60) return `${minutes} min ago`;
    const hours = Math.round(minutes / 60);
    if (hours < 48) return `${hours} h ago`;
    return `${Math.round(hours / 24)} days ago`;
}

export function formatDateTime(ms: number): string {
    return new Date(ms).toLocaleString(undefined, {
        month: "short",
        day: "numeric",
        hour: "2-digit",
        minute: "2-digit",
        second: "2-digit",
    });
}

export type Tone = "ok" | "warn" | "bad" | "info" | "muted";

export interface StatusMeta {
    label: string;
    tone: Tone;
    hint: string;
}

const statusTable: Record<InvoiceStatus, StatusMeta> = {
    received: { label: "Received", tone: "info", hint: "Waiting to be read" },
    analyzing: { label: "Checking", tone: "info", hint: "Reading the invoice and comparing it with history" },
    awaiting_decision: { label: "Radio call", tone: "warn", hint: "Waiting for your decision" },
    submitting: { label: "Sending", tone: "info", hint: "Submitting to the chain" },
    paid: { label: "Paid", tone: "ok", hint: "Paid to the confirmed payee" },
    held: { label: "Held", tone: "warn", hint: "No money moved. The contract is holding this invoice" },
    needs_owner: { label: "Needs you", tone: "warn", hint: "Held until you confirm the payee with your wallet" },
    dispute_requested: { label: "Dispute pending", tone: "warn", hint: "Record the dispute on chain with your wallet" },
    released: { label: "Released", tone: "ok", hint: "You released the held payment" },
    disputed: { label: "Disputed", tone: "bad", hint: "Disputed on chain. No payment will be made" },
    expired: { label: "Expired", tone: "muted", hint: "The decision window closed. No payment was made" },
    skipped: { label: "Skipped", tone: "muted", hint: "Already processed" },
    needs_review: { label: "Needs review", tone: "bad", hint: "The invoice could not be read safely" },
    agent_blocked: { label: "Agent blocked", tone: "bad", hint: "The agent key was revoked or expired" },
    error: { label: "Error", tone: "bad", hint: "Something failed. You can retry" },
};

export function statusMeta(status: InvoiceStatus): StatusMeta {
    return statusTable[status];
}

export function decisionTone(decision: string): Tone {
    switch (decision) {
        case "paid":
        case "released":
            return "ok";
        case "held":
            return "warn";
        case "disputed":
            return "bad";
        default:
            return "muted";
    }
}

export function needsAttention(status: InvoiceStatus): boolean {
    return ["awaiting_decision", "needs_owner", "dispute_requested", "needs_review", "agent_blocked", "error"].includes(status);
}

export function holdReasonLabel(reason: string | null): string {
    switch (reason) {
        case "PayeeChanged":
            return "Payee changed";
        case "PayeeUnknown":
            return "Unknown payee";
        case "OverLimit":
            return "Over the limit";
        case "DailyCap":
            return "Daily cap reached";
        case "Flagged":
            return "Flagged by checks";
        default:
            return "";
    }
}

export function errorMessage(error: unknown): string {
    if (error && typeof error === "object") {
        const named = error as { errorName?: unknown; shortMessage?: unknown; message?: unknown };
        if (typeof named.errorName === "string") return friendlyContractError(named.errorName);
        if (typeof named.shortMessage === "string") return named.shortMessage;
        if (typeof named.message === "string") return named.message.split("\n")[0] ?? named.message;
    }
    return "Something went wrong";
}

export function friendlyContractError(name: string): string {
    const map: Record<string, string> = {
        NotOwner: "Only the owner wallet can do this",
        TimelockActive: "The time lock has not finished yet",
        PayeeMismatch: "That address is not the confirmed payee",
        NoPendingPayee: "There is no pending payee",
        HoldWindowClosed: "The decision window for this hold has closed",
        NotHeld: "This invoice is not being held",
        InvalidPayee: "That payee address is not allowed",
        PayeeNotVerified: "The payee is not verified in the identity registry",
        SessionRevokedError: "The agent key has been revoked",
        InvalidExpiry: "The expiry must be in the future",
    };
    return map[name] ?? `The contract rejected this: ${name}`;
}
