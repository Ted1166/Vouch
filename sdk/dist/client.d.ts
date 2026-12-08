import { type Address, type Hex, type PublicClient, type WalletClient } from "viem";
import { type PolicySnapshot } from "./policy.js";
import { HoldReason, Verdict, type DocumentVerification, type Deployment, type GuardEvent, type InvoiceSubmission, type Payment, type Policy, type Receipt, type Session, type SubmitOutcome, type TxResult, type Vendor } from "./types.js";
export interface PayeeGuardClientOptions {
    publicClient: PublicClient;
    walletClient?: WalletClient;
    deployment: Deployment;
}
export interface SendOptions {
    gas?: bigint;
    skipSimulation?: boolean;
}
export declare class PayeeGuardClient {
    readonly publicClient: PublicClient;
    readonly walletClient?: WalletClient;
    readonly deployment: Deployment;
    constructor(options: PayeeGuardClientOptions);
    get account(): Address | undefined;
    getPolicy(): Promise<Policy>;
    getVendor(vendorId: Hex): Promise<Vendor>;
    getPayment(invoiceHash: Hex): Promise<Payment>;
    preflight(vendorId: Hex, to: Address, amount: bigint, invoiceHash: Hex): Promise<Verdict>;
    effectiveLimit(vendorId: Hex): Promise<bigint>;
    spentToday(): Promise<bigint>;
    remainingToday(): Promise<bigint>;
    vaultBalance(): Promise<bigint>;
    isPaused(): Promise<boolean>;
    getOwner(): Promise<Address>;
    getSession(key: Address): Promise<Session>;
    isSessionActive(key: Address): Promise<boolean>;
    tokenBalance(account: Address): Promise<bigint>;
    receiptCount(): Promise<bigint>;
    getReceipt(id: bigint): Promise<Receipt>;
    getReceipts(offset: bigint, limit: bigint): Promise<Receipt[]>;
    getAllReceipts(pageSize?: bigint): Promise<Receipt[]>;
    receiptTrail(invoiceHash: Hex): Promise<Receipt[]>;
    vendorReceipts(vendorId: Hex): Promise<Receipt[]>;
    verifyInvoiceDocument(invoiceHash: Hex): Promise<DocumentVerification>;
    snapshot(vendorId: Hex, invoiceHash: Hex): Promise<PolicySnapshot>;
    evaluateLocally(vendorId: Hex, payee: Address, amount: bigint, invoiceHash: Hex): Promise<Verdict>;
    submit(invoice: InvoiceSubmission, options?: SendOptions): Promise<SubmitOutcome>;
    pay(invoice: InvoiceSubmission, options?: SendOptions): Promise<TxResult>;
    hold(invoice: InvoiceSubmission, reason: HoldReason, options?: SendOptions): Promise<TxResult>;
    proposePayee(vendorId: Hex, payee: Address, identityId?: bigint): Promise<TxResult>;
    confirmPayee(vendorId: Hex): Promise<TxResult>;
    cancelPayee(vendorId: Hex): Promise<TxResult>;
    removePayee(vendorId: Hex): Promise<TxResult>;
    setVendorLimit(vendorId: Hex, limit: bigint): Promise<TxResult>;
    setPolicy(policy: Policy): Promise<TxResult>;
    pause(): Promise<TxResult>;
    unpause(): Promise<TxResult>;
    releaseHold(invoiceHash: Hex): Promise<TxResult>;
    disputeHold(invoiceHash: Hex): Promise<TxResult>;
    expireHold(invoiceHash: Hex): Promise<TxResult>;
    withdraw(to: Address, amount: bigint): Promise<TxResult>;
    deposit(amount: bigint): Promise<TxResult>;
    grantSession(key: Address, expiresAt: bigint, permissions: number, spendCap: bigint): Promise<TxResult>;
    revokeSession(key: Address): Promise<TxResult>;
    watchEvents(onEvent: (event: GuardEvent) => void): () => void;
    decodeGuardLogs(tx: TxResult): GuardEvent[];
    private mapReceipt;
    private readGuard;
    private ownerCall;
    private requireAccount;
    private send;
}
