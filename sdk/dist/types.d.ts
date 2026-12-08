import type { Address, Hash, Hex, TransactionReceipt } from "viem";
export declare enum PaymentStatus {
    None = 0,
    Paid = 1,
    Held = 2,
    Released = 3,
    Disputed = 4,
    Expired = 5
}
export declare enum HoldReason {
    None = 0,
    PayeeChanged = 1,
    PayeeUnknown = 2,
    OverLimit = 3,
    DailyCap = 4,
    Flagged = 5
}
export declare enum Verdict {
    Approved = 0,
    Paused = 1,
    DuplicateInvoice = 2,
    ZeroAmount = 3,
    NoActivePayee = 4,
    PayeeMismatch = 5,
    OverInvoiceLimit = 6,
    DailyCapExceeded = 7,
    InsufficientBalance = 8
}
export declare enum Decision {
    Paid = 0,
    Held = 1,
    Released = 2,
    Disputed = 3,
    Expired = 4
}
export declare const PERMISSION_PAY = 1;
export declare const PERMISSION_HOLD = 2;
export interface Policy {
    perInvoiceLimit: bigint;
    dailyCap: bigint;
    timelock: number;
    holdWindow: number;
    requireVerifiedPayee: boolean;
}
export interface Vendor {
    payee: Address;
    pendingPayee: Address;
    previousPayee: Address;
    activatedAt: bigint;
    pendingEligibleAt: bigint;
    limit: bigint;
    pendingIdentityId: bigint;
    payeeVerified: boolean;
    pendingVerified: boolean;
}
export interface Payment {
    vendorId: Hex;
    payee: Address;
    amount: bigint;
    status: PaymentStatus;
    reason: HoldReason;
    createdAt: bigint;
    decideBy: bigint;
}
export interface Session {
    expiresAt: bigint;
    permissions: number;
    revoked: boolean;
    spendCap: bigint;
    spent: bigint;
}
export interface Receipt {
    id: bigint;
    invoiceHash: Hex;
    vendorId: Hex;
    payee: Address;
    actor: Address;
    amount: bigint;
    decision: Decision;
    timestamp: bigint;
}
export interface Deployment {
    chainId: number;
    deployer: Address;
    token: Address;
    guard: Address;
    sessionKeys: Address;
    receipts: Address;
    identityAdapter: Address;
    identityRegistry: Address;
}
export interface TxResult {
    hash: Hash;
    status: "success" | "reverted";
    receipt: TransactionReceipt;
}
export interface InvoiceSubmission {
    vendorId: Hex;
    payee: Address;
    amount: bigint;
    invoiceHash: Hex;
    flagged?: boolean;
}
export type SubmitAction = "paid" | "held" | "skipped";
export interface SubmitOutcome {
    action: SubmitAction;
    verdict: Verdict;
    reason: HoldReason;
    tx?: TxResult;
}
export interface GuardEvent {
    eventName: string;
    args: Record<string, unknown>;
    transactionHash: Hash;
    blockNumber: bigint;
}
export interface DocumentVerification {
    invoiceHash: Hex;
    known: boolean;
    latest?: Receipt;
    trail: Receipt[];
}
