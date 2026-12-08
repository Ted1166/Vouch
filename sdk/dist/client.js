import { parseEventLogs, } from "viem";
import { payeeGuardAbi } from "./abi/PayeeGuard.js";
import { sessionKeyModuleAbi } from "./abi/SessionKeyModule.js";
import { receiptRegistryAbi } from "./abi/ReceiptRegistry.js";
import { erc20Abi } from "./erc20.js";
import { toVouchError } from "./errors.js";
import { evaluate, recommend } from "./policy.js";
import { sameHash } from "./receipts.js";
import { HoldReason, PaymentStatus, } from "./types.js";
export class PayeeGuardClient {
    publicClient;
    walletClient;
    deployment;
    constructor(options) {
        this.publicClient = options.publicClient;
        this.walletClient = options.walletClient;
        this.deployment = options.deployment;
    }
    get account() {
        return this.walletClient?.account?.address;
    }
    async getPolicy() {
        const raw = await this.readGuard("policy", []);
        return {
            perInvoiceLimit: BigInt(raw.perInvoiceLimit),
            dailyCap: BigInt(raw.dailyCap),
            timelock: Number(raw.timelock),
            holdWindow: Number(raw.holdWindow),
            requireVerifiedPayee: raw.requireVerifiedPayee,
        };
    }
    async getVendor(vendorId) {
        const raw = await this.readGuard("vendor", [vendorId]);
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
    async getPayment(invoiceHash) {
        const raw = await this.readGuard("payment", [invoiceHash]);
        return {
            vendorId: raw.vendorId,
            payee: raw.payee,
            amount: BigInt(raw.amount),
            status: Number(raw.status),
            reason: Number(raw.reason),
            createdAt: BigInt(raw.createdAt),
            decideBy: BigInt(raw.decideBy),
        };
    }
    async preflight(vendorId, to, amount, invoiceHash) {
        const verdict = await this.readGuard("preflight", [vendorId, to, amount, invoiceHash]);
        return Number(verdict);
    }
    async effectiveLimit(vendorId) {
        return this.readGuard("effectiveLimit", [vendorId]);
    }
    async spentToday() {
        return this.readGuard("spentToday", []);
    }
    async remainingToday() {
        return this.readGuard("remainingToday", []);
    }
    async vaultBalance() {
        return this.readGuard("balance", []);
    }
    async isPaused() {
        return this.readGuard("paused", []);
    }
    async getOwner() {
        return this.readGuard("owner", []);
    }
    async getSession(key) {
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
    async isSessionActive(key) {
        return this.publicClient.readContract({
            address: this.deployment.sessionKeys,
            abi: sessionKeyModuleAbi,
            functionName: "isActive",
            args: [key],
        });
    }
    async tokenBalance(account) {
        return this.publicClient.readContract({
            address: this.deployment.token,
            abi: erc20Abi,
            functionName: "balanceOf",
            args: [account],
        });
    }
    async receiptCount() {
        return this.publicClient.readContract({
            address: this.deployment.receipts,
            abi: receiptRegistryAbi,
            functionName: "receiptCount",
        });
    }
    async getReceipt(id) {
        const raw = await this.publicClient.readContract({
            address: this.deployment.receipts,
            abi: receiptRegistryAbi,
            functionName: "getReceipt",
            args: [id],
        });
        return this.mapReceipt(id, raw);
    }
    async getReceipts(offset, limit) {
        const page = await this.publicClient.readContract({
            address: this.deployment.receipts,
            abi: receiptRegistryAbi,
            functionName: "getReceipts",
            args: [offset, limit],
        });
        return page.map((raw, index) => this.mapReceipt(offset + BigInt(index), raw));
    }
    async getAllReceipts(pageSize = 100n) {
        const total = await this.receiptCount();
        const all = [];
        for (let offset = 0n; offset < total; offset += pageSize) {
            all.push(...(await this.getReceipts(offset, pageSize)));
        }
        return all;
    }
    async receiptTrail(invoiceHash) {
        const ids = await this.publicClient.readContract({
            address: this.deployment.receipts,
            abi: receiptRegistryAbi,
            functionName: "invoiceReceiptIds",
            args: [invoiceHash],
        });
        return Promise.all(ids.map((id) => this.getReceipt(id)));
    }
    async vendorReceipts(vendorId) {
        const ids = await this.publicClient.readContract({
            address: this.deployment.receipts,
            abi: receiptRegistryAbi,
            functionName: "vendorReceiptIds",
            args: [vendorId],
        });
        return Promise.all(ids.map((id) => this.getReceipt(id)));
    }
    async verifyInvoiceDocument(invoiceHash) {
        const trail = await this.receiptTrail(invoiceHash);
        const latest = trail.length > 0 ? trail[trail.length - 1] : undefined;
        return {
            invoiceHash,
            known: trail.length > 0,
            latest,
            trail: trail.filter((receipt) => sameHash(receipt.invoiceHash, invoiceHash)),
        };
    }
    async snapshot(vendorId, invoiceHash) {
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
    async evaluateLocally(vendorId, payee, amount, invoiceHash) {
        const snapshot = await this.snapshot(vendorId, invoiceHash);
        return evaluate(snapshot, { payee, amount });
    }
    async submit(invoice, options = {}) {
        const verdict = await this.preflight(invoice.vendorId, invoice.payee, invoice.amount, invoice.invoiceHash);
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
    pay(invoice, options = {}) {
        return this.send({
            address: this.deployment.guard,
            abi: payeeGuardAbi,
            functionName: "pay",
            args: [invoice.vendorId, invoice.payee, invoice.amount, invoice.invoiceHash],
        }, options);
    }
    hold(invoice, reason, options = {}) {
        return this.send({
            address: this.deployment.guard,
            abi: payeeGuardAbi,
            functionName: "hold",
            args: [invoice.vendorId, invoice.payee, invoice.amount, invoice.invoiceHash, reason],
        }, options);
    }
    proposePayee(vendorId, payee, identityId = 0n) {
        return this.ownerCall("proposePayee", [vendorId, payee, identityId]);
    }
    confirmPayee(vendorId) {
        return this.ownerCall("confirmPayee", [vendorId]);
    }
    cancelPayee(vendorId) {
        return this.ownerCall("cancelPayee", [vendorId]);
    }
    removePayee(vendorId) {
        return this.ownerCall("removePayee", [vendorId]);
    }
    setVendorLimit(vendorId, limit) {
        return this.ownerCall("setVendorLimit", [vendorId, limit]);
    }
    setPolicy(policy) {
        return this.ownerCall("setPolicy", [policy]);
    }
    pause() {
        return this.ownerCall("pause", []);
    }
    unpause() {
        return this.ownerCall("unpause", []);
    }
    releaseHold(invoiceHash) {
        return this.ownerCall("releaseHold", [invoiceHash]);
    }
    disputeHold(invoiceHash) {
        return this.ownerCall("disputeHold", [invoiceHash]);
    }
    expireHold(invoiceHash) {
        return this.ownerCall("expireHold", [invoiceHash]);
    }
    withdraw(to, amount) {
        return this.ownerCall("withdraw", [to, amount]);
    }
    async deposit(amount) {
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
                abi: erc20Abi,
                functionName: "approve",
                args: [this.deployment.guard, amount],
            });
        }
        return this.ownerCall("deposit", [amount]);
    }
    grantSession(key, expiresAt, permissions, spendCap) {
        return this.send({
            address: this.deployment.sessionKeys,
            abi: sessionKeyModuleAbi,
            functionName: "grant",
            args: [key, expiresAt, permissions, spendCap],
        });
    }
    revokeSession(key) {
        return this.send({
            address: this.deployment.sessionKeys,
            abi: sessionKeyModuleAbi,
            functionName: "revoke",
            args: [key],
        });
    }
    watchEvents(onEvent) {
        return this.publicClient.watchContractEvent({
            address: this.deployment.guard,
            abi: payeeGuardAbi,
            onLogs: (logs) => {
                for (const log of logs) {
                    const decoded = log;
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
    decodeGuardLogs(tx) {
        return parseEventLogs({ abi: payeeGuardAbi, logs: tx.receipt.logs }).map((log) => ({
            eventName: log.eventName,
            args: (log.args ?? {}),
            transactionHash: log.transactionHash,
            blockNumber: log.blockNumber,
        }));
    }
    mapReceipt(id, raw) {
        return {
            id,
            invoiceHash: raw.invoiceHash,
            vendorId: raw.vendorId,
            payee: raw.payee,
            actor: raw.actor,
            amount: BigInt(raw.amount),
            decision: Number(raw.decision),
            timestamp: BigInt(raw.timestamp),
        };
    }
    async readGuard(functionName, args) {
        const result = await this.publicClient.readContract({
            address: this.deployment.guard,
            abi: payeeGuardAbi,
            functionName,
            args,
        });
        return result;
    }
    ownerCall(functionName, args) {
        return this.send({
            address: this.deployment.guard,
            abi: payeeGuardAbi,
            functionName,
            args,
        });
    }
    requireAccount() {
        const account = this.walletClient?.account;
        if (!this.walletClient || !account) {
            throw new Error("a wallet client with an account is required for this call");
        }
        return account;
    }
    async send(call, options = {}) {
        const account = this.requireAccount();
        const wallet = this.walletClient;
        try {
            let hash;
            if (options.skipSimulation) {
                hash = await wallet.writeContract({
                    address: call.address,
                    abi: call.abi,
                    functionName: call.functionName,
                    args: call.args,
                    account,
                    chain: wallet.chain,
                    gas: options.gas ?? 500000n,
                });
            }
            else {
                const { request } = await this.publicClient.simulateContract({
                    address: call.address,
                    abi: call.abi,
                    functionName: call.functionName,
                    args: call.args,
                    account,
                });
                hash = await wallet.writeContract({ ...request, ...(options.gas ? { gas: options.gas } : {}) });
            }
            const receipt = await this.publicClient.waitForTransactionReceipt({ hash });
            return { hash, status: receipt.status, receipt };
        }
        catch (error) {
            throw toVouchError(error);
        }
    }
}
