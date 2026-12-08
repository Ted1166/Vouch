import {
    parseEventLogs,
    type Abi,
    type Account,
    type Address,
    type Hex,
    type PublicClient,
    type WalletClient,
} from "viem";
import { payeeGuardAbi } from "./abi/PayeeGuard.js";
import { sessionKeyModuleAbi } from "./abi/SessionKeyModule.js";
import { receiptRegistryAbi } from "./abi/ReceiptRegistry.js";
import { erc20Abi } from "./erc20.js";
import { toVouchError } from "./errors.js";
import { evaluate, recommend, type PolicySnapshot } from "./policy.js";
import { sameHash } from "./receipts.js";
import {
    Decision,
    HoldReason,
    PaymentStatus,
    Verdict,
    type DocumentVerification,
    type Deployment,
    type GuardEvent,
    type InvoiceSubmission,
    type Payment,
    type Policy,
    type Receipt,
    type Session,
    type SubmitOutcome,
    type TxResult,
    type Vendor,
} from "./types.js";

export interface PayeeGuardClientOptions {
    publicClient: PublicClient;
    walletClient?: WalletClient;
    deployment: Deployment;
}

export interface SendOptions {
    gas?: bigint;
    skipSimulation?: boolean;
}

interface WriteCall {
    address: Address;
    abi: Abi;
    functionName: string;
    args: readonly unknown[];
}

export class PayeeGuardClient {
    readonly publicClient: PublicClient;
    readonly walletClient?: WalletClient;
    readonly deployment: Deployment;

    constructor(options: PayeeGuardClientOptions) {
        this.publicClient = options.publicClient;
        this.walletClient = options.walletClient;
        this.deployment = options.deployment;
    }

    get account(): Address | undefined {
        return this.walletClient?.account?.address;
    }

    async getPolicy(): Promise<Policy> {
        const raw = await this.readGuard<Policy>("policy", []);
        return {
            perInvoiceLimit: BigInt(raw.perInvoiceLimit),
            dailyCap: BigInt(raw.dailyCap),
            timelock: Number(raw.timelock),
            holdWindow: Number(raw.holdWindow),
            requireVerifiedPayee: raw.requireVerifiedPayee,
        };
    }

    async getVendor(vendorId: Hex): Promise<Vendor> {
        const raw = await this.readGuard<Vendor>("vendor", [vendorId]);
        return {
            payee: raw.payee,
            pendingPayee: raw.pendingPayee,
            previousPayee: raw.previousPayee,
            activatedAt: BigInt(raw.activatedAt),
            pendingEligibleAt: BigInt(raw.pendingEligibleAt),
            limit: BigInt(raw.limit),
            pendingIdentityId: BigInt(raw.pendingIdentityId),
            payeeVerified: raw.payeeVerified,
            pendingVerified: raw.pendingVerified,
        };
    }

    async getPayment(invoiceHash: Hex): Promise<Payment> {
        const raw = await this.readGuard<Payment>("payment", [invoiceHash]);
        return {
            vendorId: raw.vendorId,
            payee: raw.payee,
            amount: BigInt(raw.amount),
            status: Number(raw.status) as PaymentStatus,
            reason: Number(raw.reason) as HoldReason,
            createdAt: BigInt(raw.createdAt),
            decideBy: BigInt(raw.decideBy),
        };
    }

    async preflight(vendorId: Hex, to: Address, amount: bigint, invoiceHash: Hex): Promise<Verdict> {
        const verdict = await this.readGuard<number>("preflight", [vendorId, to, amount, invoiceHash]);
        return Number(verdict) as Verdict;
    }

    async effectiveLimit(vendorId: Hex): Promise<bigint> {
        return this.readGuard<bigint>("effectiveLimit", [vendorId]);
    }

    async spentToday(): Promise<bigint> {
        return this.readGuard<bigint>("spentToday", []);
    }

    async remainingToday(): Promise<bigint> {
        return this.readGuard<bigint>("remainingToday", []);
    }

    async vaultBalance(): Promise<bigint> {
        return this.readGuard<bigint>("balance", []);
    }

    async isPaused(): Promise<boolean> {
        return this.readGuard<boolean>("paused", []);
    }

    async getOwner(): Promise<Address> {
        return this.readGuard<Address>("owner", []);
    }

    async getSession(key: Address): Promise<Session> {
        const raw = await this.publicClient.readContract({
            address: this.deployment.sessionKeys,
            abi: sessionKeyModuleAbi,
            functionName: "session",
            args: [key],
        });
        return {
            expiresAt: BigInt(raw.expiresAt),
            permissions: Number(raw.permissions),
            revoked: raw.revoked,
            spendCap: BigInt(raw.spendCap),
            spent: BigInt(raw.spent),
        };
    }

    async isSessionActive(key: Address): Promise<boolean> {
        return this.publicClient.readContract({
            address: this.deployment.sessionKeys,
            abi: sessionKeyModuleAbi,
            functionName: "isActive",
            args: [key],
        });
    }

    async tokenBalance(account: Address): Promise<bigint> {
        return this.publicClient.readContract({
            address: this.deployment.token,
            abi: erc20Abi,
            functionName: "balanceOf",
            args: [account],
        });
    }

    async receiptCount(): Promise<bigint> {
        return this.publicClient.readContract({
            address: this.deployment.receipts,
            abi: receiptRegistryAbi,
            functionName: "receiptCount",
        });
    }

    async getReceipt(id: bigint): Promise<Receipt> {
        const raw = await this.publicClient.readContract({
            address: this.deployment.receipts,
            abi: receiptRegistryAbi,
            functionName: "getReceipt",
            args: [id],
        });
        return this.mapReceipt(id, raw);
    }

    async getReceipts(offset: bigint, limit: bigint): Promise<Receipt[]> {
        const page = await this.publicClient.readContract({
            address: this.deployment.receipts,
            abi: receiptRegistryAbi,
            functionName: "getReceipts",
            args: [offset, limit],
        });
        return page.map((raw, index) => this.mapReceipt(offset + BigInt(index), raw));
    }

    async getAllReceipts(pageSize = 100n): Promise<Receipt[]> {
        const total = await this.receiptCount();
        const all: Receipt[] = [];
        for (let offset = 0n; offset < total; offset += pageSize) {
            all.push(...(await this.getReceipts(offset, pageSize)));
        }
        return all;
    }

    async receiptTrail(invoiceHash: Hex): Promise<Receipt[]> {
        const ids = await this.publicClient.readContract({
            address: this.deployment.receipts,
            abi: receiptRegistryAbi,
            functionName: "invoiceReceiptIds",
            args: [invoiceHash],
        });
        return Promise.all(ids.map((id) => this.getReceipt(id)));
    }

    async vendorReceipts(vendorId: Hex): Promise<Receipt[]> {
        const ids = await this.publicClient.readContract({
            address: this.deployment.receipts,
            abi: receiptRegistryAbi,
            functionName: "vendorReceiptIds",
            args: [vendorId],
        });
        return Promise.all(ids.map((id) => this.getReceipt(id)));
    }

    async verifyInvoiceDocument(invoiceHash: Hex): Promise<DocumentVerification> {
        const trail = await this.receiptTrail(invoiceHash);
        const latest = trail.length > 0 ? trail[trail.length - 1] : undefined;
        return {
            invoiceHash,
            known: trail.length > 0,
            latest,
            trail: trail.filter((receipt) => sameHash(receipt.invoiceHash, invoiceHash)),
        };
    }

    async snapshot(vendorId: Hex, invoiceHash: Hex): Promise<PolicySnapshot> {
        const [policy, vendor, spentToday, vaultBalance, paused, payment] = await Promise.all([
            this.getPolicy(),
            this.getVendor(vendorId),
            this.spentToday(),
            this.vaultBalance(),
            this.isPaused(),
            this.getPayment(invoiceHash),
        ]);
        return {
            policy,
            vendor,
            spentToday,
            vaultBalance,
            paused,
            invoiceSeen: payment.status !== PaymentStatus.None,
        };
    }

    async evaluateLocally(vendorId: Hex, payee: Address, amount: bigint, invoiceHash: Hex): Promise<Verdict> {
        const snapshot = await this.snapshot(vendorId, invoiceHash);
        return evaluate(snapshot, { payee, amount });
    }

    async submit(invoice: InvoiceSubmission, options: SendOptions = {}): Promise<SubmitOutcome> {
        const verdict = await this.preflight(
            invoice.vendorId,
            invoice.payee,
            invoice.amount,
            invoice.invoiceHash,
        );
        const advice = recommend(verdict);

        if (advice.action === "skip") {
            return { action: "skipped", verdict, reason: HoldReason.None };
        }

        if (advice.action === "pay" && !invoice.flagged) {
            const tx = await this.pay(invoice, options);
            return { action: "paid", verdict, reason: HoldReason.None, tx };
        }

        const reason = advice.action === "pay" ? HoldReason.Flagged : advice.reason;
        const tx = await this.hold(invoice, reason, options);
        return { action: "held", verdict, reason, tx };
    }

    pay(invoice: InvoiceSubmission, options: SendOptions = {}): Promise<TxResult> {
        return this.send(
            {
                address: this.deployment.guard,
                abi: payeeGuardAbi as Abi,
                functionName: "pay",
                args: [invoice.vendorId, invoice.payee, invoice.amount, invoice.invoiceHash],
            },
            options,
        );
    }

    hold(invoice: InvoiceSubmission, reason: HoldReason, options: SendOptions = {}): Promise<TxResult> {
        return this.send(
            {
                address: this.deployment.guard,
                abi: payeeGuardAbi as Abi,
                functionName: "hold",
                args: [invoice.vendorId, invoice.payee, invoice.amount, invoice.invoiceHash, reason],
            },
            options,
        );
    }

    proposePayee(vendorId: Hex, payee: Address, identityId = 0n): Promise<TxResult> {
        return this.ownerCall("proposePayee", [vendorId, payee, identityId]);
    }

    confirmPayee(vendorId: Hex): Promise<TxResult> {
        return this.ownerCall("confirmPayee", [vendorId]);
    }

    cancelPayee(vendorId: Hex): Promise<TxResult> {
        return this.ownerCall("cancelPayee", [vendorId]);
    }

    removePayee(vendorId: Hex): Promise<TxResult> {
        return this.ownerCall("removePayee", [vendorId]);
    }

    setVendorLimit(vendorId: Hex, limit: bigint): Promise<TxResult> {
        return this.ownerCall("setVendorLimit", [vendorId, limit]);
    }

    setPolicy(policy: Policy): Promise<TxResult> {
        return this.ownerCall("setPolicy", [policy]);
    }

    pause(): Promise<TxResult> {
        return this.ownerCall("pause", []);
    }

    unpause(): Promise<TxResult> {
        return this.ownerCall("unpause", []);
    }

    releaseHold(invoiceHash: Hex): Promise<TxResult> {
        return this.ownerCall("releaseHold", [invoiceHash]);
    }

    disputeHold(invoiceHash: Hex): Promise<TxResult> {
        return this.ownerCall("disputeHold", [invoiceHash]);
    }

    expireHold(invoiceHash: Hex): Promise<TxResult> {
        return this.ownerCall("expireHold", [invoiceHash]);
    }

    withdraw(to: Address, amount: bigint): Promise<TxResult> {
        return this.ownerCall("withdraw", [to, amount]);
    }

    async deposit(amount: bigint): Promise<TxResult> {
        const owner = this.requireAccount().address;
        const allowance = await this.publicClient.readContract({
            address: this.deployment.token,
            abi: erc20Abi,
            functionName: "allowance",
            args: [owner, this.deployment.guard],
        });
        if (allowance < amount) {
            await this.send({
                address: this.deployment.token,
                abi: erc20Abi as Abi,
                functionName: "approve",
                args: [this.deployment.guard, amount],
            });
        }
        return this.ownerCall("deposit", [amount]);
    }

    grantSession(key: Address, expiresAt: bigint, permissions: number, spendCap: bigint): Promise<TxResult> {
        return this.send({
            address: this.deployment.sessionKeys,
            abi: sessionKeyModuleAbi as Abi,
            functionName: "grant",
            args: [key, expiresAt, permissions, spendCap],
        });
    }

    revokeSession(key: Address): Promise<TxResult> {
        return this.send({
            address: this.deployment.sessionKeys,
            abi: sessionKeyModuleAbi as Abi,
            functionName: "revoke",
            args: [key],
        });
    }

    watchEvents(onEvent: (event: GuardEvent) => void): () => void {
        return this.publicClient.watchContractEvent({
            address: this.deployment.guard,
            abi: payeeGuardAbi,
            onLogs: (logs) => {
                for (const log of logs) {
                    const decoded = log as unknown as {
                        eventName: string;
                        args: Record<string, unknown>;
                        transactionHash: Hex;
                        blockNumber: bigint;
                    };
                    onEvent({
                        eventName: decoded.eventName,
                        args: decoded.args,
                        transactionHash: decoded.transactionHash,
                        blockNumber: decoded.blockNumber,
                    });
                }
            },
        });
    }

    decodeGuardLogs(tx: TxResult): GuardEvent[] {
        return parseEventLogs({ abi: payeeGuardAbi, logs: tx.receipt.logs }).map((log) => ({
            eventName: log.eventName,
            args: (log.args ?? {}) as Record<string, unknown>,
            transactionHash: log.transactionHash,
            blockNumber: log.blockNumber,
        }));
    }

    private mapReceipt(
        id: bigint,
        raw: {
            invoiceHash: Hex;
            vendorId: Hex;
            payee: Address;
            actor: Address;
            amount: bigint;
            decision: number;
            timestamp: bigint;
        },
    ): Receipt {
        return {
            id,
            invoiceHash: raw.invoiceHash,
            vendorId: raw.vendorId,
            payee: raw.payee,
            actor: raw.actor,
            amount: BigInt(raw.amount),
            decision: Number(raw.decision) as Decision,
            timestamp: BigInt(raw.timestamp),
        };
    }

    private async readGuard<T>(functionName: string, args: readonly unknown[]): Promise<T> {
        const result = await this.publicClient.readContract({
            address: this.deployment.guard,
            abi: payeeGuardAbi as Abi,
            functionName,
            args,
        });
        return result as T;
    }

    private ownerCall(functionName: string, args: readonly unknown[]): Promise<TxResult> {
        return this.send({
            address: this.deployment.guard,
            abi: payeeGuardAbi as Abi,
            functionName,
            args,
        });
    }

    private requireAccount(): Account {
        const account = this.walletClient?.account;
        if (!this.walletClient || !account) {
            throw new Error("a wallet client with an account is required for this call");
        }
        return account;
    }

    private async send(call: WriteCall, options: SendOptions = {}): Promise<TxResult> {
        const account = this.requireAccount();
        const wallet = this.walletClient as WalletClient;
        try {
            let hash: Hex;
            if (options.skipSimulation) {
                hash = await wallet.writeContract({
                    address: call.address,
                    abi: call.abi,
                    functionName: call.functionName,
                    args: call.args,
                    account,
                    chain: wallet.chain,
                    gas: options.gas ?? 500_000n,
                });
            } else {
                const { request } = await this.publicClient.simulateContract({
                    address: call.address,
                    abi: call.abi,
                    functionName: call.functionName,
                    args: call.args,
                    account,
                });
                hash = await wallet.writeContract({ ...request, ...(options.gas ? { gas: options.gas } : {}) } as never);
            }
            const receipt = await this.publicClient.waitForTransactionReceipt({ hash });
            return { hash, status: receipt.status, receipt };
        } catch (error) {
            throw toVouchError(error);
        }
    }
}
