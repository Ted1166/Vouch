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

export type Severity = "low" | "medium" | "high";

export interface Finding {
    code: string;
    severity: Severity;
    title: string;
    detail: string;
}

export type AlertStatus = "pending" | "decided" | "expired";

export type DecisionKind = "pay" | "hold" | "dispute";

export interface Extraction {
    vendorName: string | null;
    invoiceNumber: string | null;
    amount: string | null;
    currency: string | null;
    payeeAddress: string | null;
    dueDate: string | null;
    senderEmail: string | null;
    injectionDetected: boolean;
    injectionExcerpt: string | null;
}

export interface VendorRow {
    slug: string;
    vendorId: `0x${string}`;
    displayName: string;
    aliases: string[];
    domains: string[];
}

export interface InvoiceRow {
    id: number;
    invoiceHash: `0x${string}`;
    filename: string;
    sender: string | null;
    documentText: string;
    receivedAt: number;
    updatedAt: number;
    status: InvoiceStatus;
    vendorSlug: string | null;
    vendorId: `0x${string}` | null;
    vendorName: string | null;
    invoiceNumber: string | null;
    amountText: string | null;
    amountUnits: string | null;
    currency: string | null;
    claimedPayee: `0x${string}` | null;
    dueDate: string | null;
    extraction: Extraction | null;
    findings: Finding[];
    verdict: number | null;
    holdReason: number | null;
    plannedAction: "pay" | "hold" | null;
    plannedStatus: InvoiceStatus | null;
    explanation: string | null;
    txHash: `0x${string}` | null;
    error: string | null;
}

export type InvoicePatch = Partial<Omit<InvoiceRow, "id" | "invoiceHash" | "receivedAt" | "updatedAt">>;

export interface AlertRow {
    id: number;
    invoiceId: number;
    createdAt: number;
    expiresAt: number;
    status: AlertStatus;
    decision: DecisionKind | null;
    decidedBy: string | null;
    decidedAt: number | null;
    message: string;
}

export interface EventRow {
    id: number;
    invoiceId: number | null;
    at: number;
    kind: string;
    detail: Record<string, unknown>;
}

export interface NewInvoice {
    invoiceHash: `0x${string}`;
    filename: string;
    sender: string | null;
    documentText: string;
    receivedAt: number;
}
