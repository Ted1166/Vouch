import type { Address, Hex } from "viem";

export type Severity = "low" | "medium" | "high";

export interface Finding {
    code: string;
    severity: Severity;
    title: string;
    detail: string;
}

export type InvoiceStatus =
    | "received"
    | "analyzing"
    | "awaiting_decision"
    | "submitting"
    | "paid"
    | "held"
    | "needs_owner"
    | "dispute_requested"
    | "released"
    | "disputed"
    | "expired"
    | "skipped"
    | "needs_review"
    | "agent_blocked"
    | "error";

export type DecisionKind = "pay" | "hold" | "dispute";

export interface AlertView {
    id: number;
    invoiceId: number;
    status: "pending" | "decided" | "expired";
    decision: DecisionKind | null;
    decidedBy: string | null;
    decidedAt: number | null;
    createdAt: number;
    expiresAt: number;
    secondsLeft: number;
    message: string;
}

export interface InvoiceView {
    id: number;
    invoiceHash: Hex;
    filename: string;
    sender: string | null;
    status: InvoiceStatus;
    vendor: { slug: string | null; id: Hex | null; name: string | null };
    invoiceNumber: string | null;
    amount: { text: string | null; units: string | null; display: string | null; symbol: string };
    currency: string | null;
    claimedPayee: Address | null;
    dueDate: string | null;
    findings: Finding[];
    verdict: { code: number; name: string } | null;
    holdReason: string | null;
    explanation: string | null;
    txHash: Hex | null;
    txUrl: string | null;
    error: string | null;
    receivedAt: number;
    updatedAt: number;
    alert: AlertView | null;
}

export interface AlertWithInvoice extends AlertView {
    invoice: InvoiceView | null;
}

export interface EventView {
    id: number;
    at: number;
    kind: string;
    detail: Record<string, unknown>;
}

export interface InvoiceDetail {
    serverTime: number;
    invoice: InvoiceView;
    events: EventView[];
    documentPreview: string;
}

export interface Money {
    units: string;
    display: string;
}

export interface TokenInfo {
    address: Address;
    symbol: string;
    decimals: number;
}

export interface ConfigView {
    chainId: number;
    chainName: string;
    explorerUrl: string | null;
    deployment: {
        chainId: number;
        deployer: Address;
        token: Address;
        guard: Address;
        sessionKeys: Address;
        receipts: Address;
        identityAdapter: Address;
        identityRegistry: Address;
    };
    token: TokenInfo;
    agentAddress: Address;
    alertSeconds: number;
    reasoning: string;
    serverTime: number;
}

export interface SessionView {
    address: Address;
    active: boolean;
    revoked: boolean;
    expiresAt: number;
    canPay: boolean;
    canHold: boolean;
    spendCap: Money;
    spent: Money;
}

export interface PolicyView {
    owner: Address;
    paused: boolean;
    policy: {
        perInvoiceLimit: Money;
        dailyCap: Money;
        timelock: number;
        holdWindow: number;
        requireVerifiedPayee: boolean;
    };
    vault: Money;
    spentToday: Money;
    remainingToday: Money;
    session: SessionView;
    token: TokenInfo;
}

export interface VendorView {
    slug: string;
    vendorId: Hex;
    displayName: string;
    domains: string[];
    payee: Address;
    pendingPayee: Address;
    previousPayee: Address;
    activatedAt: number;
    pendingEligibleAt: number;
    timelockRemaining: number;
    payeeVerified: boolean;
    effectiveLimit: string;
    effectiveLimitDisplay: string;
}

export interface PayeesView {
    chainTime: number;
    vendors: VendorView[];
}

export interface ReceiptView {
    id: string;
    invoiceHash: Hex;
    vendorId: Hex;
    payee: Address;
    actor: Address;
    amount: string;
    decision: "paid" | "held" | "released" | "disputed" | "expired" | "unknown";
    timestamp: number;
}

export interface DecisionResponse {
    applied: boolean;
    alert: AlertView;
    invoice: InvoiceView;
}

export const ZERO_ADDRESS = "0x0000000000000000000000000000000000000000" as Address;
