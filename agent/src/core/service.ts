import { EventEmitter } from "node:events";
import { HoldReason, PaymentStatus, Verdict, VouchError, describeVerdict, recommend, vendorIdFor, type PayeeGuardClient } from "@vouch/payee-guard";
import type { Address, Hex } from "viem";
import { Executor, type Submission } from "../chain/executor.js";
import type { TokenInfo } from "../chain/provider.js";
import { InboxError, domainOf, normalizeSender, readDocument, type IncomingDocument } from "../ingest/inbox.js";
import type { LlmClient } from "../llm/client.js";
import { compareHistory } from "../llm/compareHistory.js";
import { explainAlert } from "../llm/explainAlert.js";
import { ExtractionError, extractInvoice, parseAmount, parsePayeeAddress, scanForInjection } from "../llm/extractInvoice.js";
import { isFlagged, policyErrors, sessionErrors, type Plan } from "../policy/decisions.js";
import { onChainVerdict } from "../policy/evaluate.js";
import type { Store } from "../store/db.js";
import type { AlertRow, DecisionKind, InvoicePatch, InvoiceRow } from "../store/types.js";
import { resolveVendor, slugify } from "./vendors.js";

export interface AgentDeps {
    store: Store;
    client: PayeeGuardClient;
    executor: Executor;
    token: TokenInfo;
    alertSeconds: number;
    llm?: LlmClient | undefined;
    now?: () => number;
    log?: (message: string, meta?: Record<string, unknown>) => void;
}

export interface IngestResult {
    invoice: InvoiceRow;
    duplicate: boolean;
}

export interface DecisionResult {
    alert: AlertRow;
    invoice: InvoiceRow;
    applied: boolean;
}

const ZERO_ADDRESS = "0x0000000000000000000000000000000000000000" as Address;

export class NotFoundError extends Error {
    constructor(message: string) {
        super(message);
        this.name = "NotFoundError";
    }
}

export class ConflictError extends Error {
    constructor(message: string) {
        super(message);
        this.name = "ConflictError";
    }
}

export class VouchAgent extends EventEmitter {
    private readonly inflight = new Set<Promise<unknown>>();
    private readonly store: Store;
    private readonly client: PayeeGuardClient;
    private readonly executor: Executor;

    constructor(private readonly deps: AgentDeps) {
        super();
        this.store = deps.store;
        this.client = deps.client;
        this.executor = deps.executor;
    }

    private now(): number {
        return (this.deps.now ?? Date.now)();
    }

    private log(message: string, meta: Record<string, unknown> = {}): void {
        this.deps.log?.(message, meta);
    }

    private event(invoiceId: number | null, kind: string, detail: Record<string, unknown> = {}): void {
        this.store.addEvent(invoiceId, kind, detail, this.now());
    }

    private patch(id: number, patch: InvoicePatch): InvoiceRow {
        const invoice = this.store.updateInvoice(id, patch, this.now());
        this.emit("invoice", invoice);
        return invoice;
    }

    private require(id: number): InvoiceRow {
        const invoice = this.store.getInvoice(id);
        if (!invoice) throw new NotFoundError(`invoice ${id} does not exist`);
        return invoice;
    }

    private track(work: Promise<unknown>): void {
        const guarded = work.catch((error: unknown) => {
            this.log("background task failed", { error: error instanceof Error ? error.message : String(error) });
        });
        this.inflight.add(guarded);
        void guarded.finally(() => this.inflight.delete(guarded));
    }

    async drain(): Promise<void> {
        while (this.inflight.size > 0) {
            await Promise.allSettled([...this.inflight]);
        }
    }

    async ingest(input: IncomingDocument): Promise<IngestResult> {
        const document = await readDocument(input);
        const existing = this.store.getInvoiceByHash(document.invoiceHash);
        if (existing) return { invoice: existing, duplicate: true };

        let invoice: InvoiceRow;
        try {
            invoice = this.store.insertInvoice({
                invoiceHash: document.invoiceHash,
                filename: document.filename,
                sender: document.sender,
                documentText: document.text,
                receivedAt: this.now(),
            });
        } catch (error) {
            const raced = this.store.getInvoiceByHash(document.invoiceHash);
            if (raced) return { invoice: raced, duplicate: true };
            throw error;
        }

        this.event(invoice.id, "received", { filename: invoice.filename, sender: invoice.sender });
        this.emit("invoice", invoice);
        this.track(this.analyze(invoice.id));
        return { invoice, duplicate: false };
    }

    async analyze(id: number): Promise<void> {
        const invoice = this.store.getInvoice(id);
        if (!invoice || (invoice.status !== "received" && invoice.status !== "analyzing")) return;
        this.patch(id, { status: "analyzing" });
        try {
            await this.runAnalysis(invoice);
        } catch (error) {
            this.fail(id, error);
        }
    }

    private fail(id: number, error: unknown): void {
        const message = error instanceof Error ? error.message : String(error);
        if (error instanceof ExtractionError || error instanceof InboxError) {
            this.patch(id, { status: "needs_review", error: message });
            this.event(id, "needs_review", { reason: message });
            return;
        }
        if (error instanceof VouchError && sessionErrors.has(error.errorName)) {
            this.patch(id, { status: "agent_blocked", error: message });
            this.event(id, "agent_blocked", { reason: error.errorName });
            return;
        }
        this.patch(id, { status: "error", error: message });
        this.event(id, "error", { reason: message });
    }

    private async runAnalysis(invoice: InvoiceRow): Promise<void> {
        const { token } = this.deps;
        const id = invoice.id;

        const extraction = await extractInvoice(invoice.documentText, this.deps.llm);
        const scan = scanForInjection(invoice.documentText);
        const senderEmail = invoice.sender ?? normalizeSender(extraction.senderEmail);
        const senderDomain = domainOf(senderEmail);

        const vendors = this.store.listVendors();
        const vendor = resolveVendor(vendors, extraction.vendorName);
        const vendorSlug = vendor?.slug ?? (extraction.vendorName ? slugify(extraction.vendorName) : null);
        const vendorId = vendor?.vendorId ?? (vendorSlug ? (vendorIdFor(vendorSlug) as Hex) : null);
        const amount = parseAmount(extraction.amount, token.decimals);
        const payee = parsePayeeAddress(extraction.payeeAddress);

        const chainVendor = vendorId
            ? await this.client.getVendor(vendorId)
            : { payee: ZERO_ADDRESS, pendingPayee: ZERO_ADDRESS };
        const history = vendorSlug ? this.store.paidInvoicesForVendor(vendorSlug, 10) : [];
        const sameNumber =
            vendorSlug && extraction.invoiceNumber ? this.store.findByInvoiceNumber(vendorSlug, extraction.invoiceNumber, id) : [];

        const findings = compareHistory({
            extraction,
            vendor,
            vendorKnown: vendor !== undefined,
            claimedPayee: payee,
            amountUnits: amount,
            senderDomain,
            chainVendor: { payee: chainVendor.payee, pendingPayee: chainVendor.pendingPayee },
            history,
            sameNumber,
            decimals: token.decimals,
            tokenSymbol: token.symbol,
            injectionMatches: scan.matches,
        });

        this.patch(id, {
            sender: senderEmail,
            vendorSlug,
            vendorId,
            vendorName: vendor?.displayName ?? extraction.vendorName,
            invoiceNumber: extraction.invoiceNumber,
            amountText: extraction.amount,
            amountUnits: amount === undefined ? null : amount.toString(),
            currency: extraction.currency,
            claimedPayee: payee ?? null,
            dueDate: extraction.dueDate,
            extraction,
            findings,
        });
        this.event(id, "analyzed", { findings: findings.map((finding) => finding.code) });

        if (!vendorId || !payee || amount === undefined) {
            this.patch(id, {
                status: "needs_review",
                error: "The invoice is missing a vendor, an amount or a valid payment address, so no payment can be prepared.",
            });
            this.event(id, "needs_review", { missing: { vendor: !vendorId, payee: !payee, amount: amount === undefined } });
            return;
        }

        const verdict = await onChainVerdict(this.client, { vendorId, payee, amount, invoiceHash: invoice.invoiceHash });
        this.patch(id, { verdict });

        if (verdict === Verdict.DuplicateInvoice || verdict === Verdict.ZeroAmount) {
            this.patch(id, { status: "skipped", error: describeVerdict(verdict) });
            this.event(id, "skipped", { verdict: Verdict[verdict] });
            return;
        }

        if (verdict === Verdict.Approved && !isFlagged(findings)) {
            this.event(id, "auto_pay", { reason: "confirmed payee, within limits, no warnings" });
            await this.execute(id, { action: "pay" });
            return;
        }

        const message = await explainAlert(
            {
                invoiceNumber: extraction.invoiceNumber,
                vendorName: vendor?.displayName ?? extraction.vendorName,
                amountText: extraction.amount,
                tokenSymbol: token.symbol,
                findings,
                verdictLabel: describeVerdict(verdict),
                seconds: this.deps.alertSeconds,
            },
            this.deps.llm,
        );
        const createdAt = this.now();
        const alert = this.store.insertAlert(id, message, createdAt, createdAt + this.deps.alertSeconds * 1000);
        this.patch(id, { status: "awaiting_decision", explanation: message });
        this.event(id, "alert_created", { alertId: alert.id, expiresAt: alert.expiresAt });
        this.emit("alert", alert);
    }

    private submissionOf(invoice: InvoiceRow): Submission {
        if (!invoice.vendorId || !invoice.claimedPayee || !invoice.amountUnits) {
            throw new Error(`invoice ${invoice.id} is missing the fields needed for a transaction`);
        }
        return {
            vendorId: invoice.vendorId,
            payee: invoice.claimedPayee,
            amount: BigInt(invoice.amountUnits),
            invoiceHash: invoice.invoiceHash,
        };
    }

    private async execute(id: number, plan: Plan): Promise<InvoiceRow> {
        const invoice = this.require(id);
        const submission = this.submissionOf(invoice);
        const reason = plan.action === "hold" ? plan.reason : HoldReason.None;
        this.patch(id, {
            status: "submitting",
            plannedAction: plan.action,
            plannedStatus: plan.action === "hold" ? plan.status : null,
            holdReason: reason,
        });

        try {
            const result =
                plan.action === "pay"
                    ? await this.executor.pay(submission)
                    : await this.executor.hold(submission, plan.reason);

            if (result.alreadyProcessed) {
                await this.reconcileOne(id);
                return this.require(id);
            }
            if (result.status === "reverted") throw new Error("the transaction was mined but reverted");

            const next = plan.action === "pay" ? "paid" : plan.status;
            this.event(id, plan.action === "pay" ? "paid" : "held", { txHash: result.txHash, reason: HoldReason[reason] });
            return this.patch(id, { status: next, txHash: result.txHash, error: null });
        } catch (error) {
            return this.handleExecutionError(id, plan, error);
        }
    }

    private async handleExecutionError(id: number, plan: Plan, error: unknown): Promise<InvoiceRow> {
        if (error instanceof VouchError && sessionErrors.has(error.errorName)) {
            this.fail(id, error);
            return this.require(id);
        }

        if (error instanceof VouchError && policyErrors.has(error.errorName) && plan.action === "pay") {
            const invoice = this.require(id);
            const verdict = await onChainVerdict(this.client, this.submissionOf(invoice));
            const advice = recommend(verdict);
            this.event(id, "pay_rejected_by_contract", { error: error.errorName, verdict: Verdict[verdict] });
            if (advice.action === "hold") {
                return this.execute(id, { action: "hold", reason: advice.reason, status: "needs_owner" });
            }
        }

        this.fail(id, error);
        return this.require(id);
    }

    private async currentHoldReason(invoice: InvoiceRow): Promise<HoldReason | undefined> {
        const verdict = await onChainVerdict(this.client, this.submissionOf(invoice));
        if (verdict === Verdict.Approved) return HoldReason.Flagged;
        const advice = recommend(verdict);
        return advice.action === "hold" ? advice.reason : undefined;
    }

    async decide(alertId: number, decision: DecisionKind, actor: string, timedOut = false): Promise<DecisionResult> {
        const alert = this.store.getAlert(alertId);
        if (!alert) throw new NotFoundError(`alert ${alertId} does not exist`);
        const invoice = this.require(alert.invoiceId);
        if (alert.status !== "pending") return { alert, invoice, applied: false };

        const won = this.store.resolveAlert(alertId, timedOut ? "expired" : "decided", decision, actor, this.now());
        const resolved = this.store.getAlert(alertId) as AlertRow;
        if (!won) return { alert: resolved, invoice: this.require(alert.invoiceId), applied: false };

        this.event(invoice.id, timedOut ? "alert_expired" : "decision", { alertId, decision, actor });
        this.emit("alert", resolved);

        if (invoice.status !== "awaiting_decision") {
            return { alert: resolved, invoice, applied: false };
        }

        let result: InvoiceRow;
        try {
            result = await this.applyDecision(invoice, decision);
        } catch (error) {
            this.fail(invoice.id, error);
            result = this.require(invoice.id);
        }
        return { alert: resolved, invoice: result, applied: true };
    }

    private async applyDecision(invoice: InvoiceRow, decision: DecisionKind): Promise<InvoiceRow> {
        const id = invoice.id;
        const submission = this.submissionOf(invoice);

        if (decision === "pay") {
            const verdict = await onChainVerdict(this.client, submission);
            if (verdict === Verdict.Approved) return this.execute(id, { action: "pay" });
            const advice = recommend(verdict);
            if (advice.action === "hold") {
                this.event(id, "pay_needs_owner", { verdict: Verdict[verdict] });
                return this.execute(id, { action: "hold", reason: advice.reason, status: "needs_owner" });
            }
            return this.patch(id, { status: "skipped", error: describeVerdict(verdict) });
        }

        const reason = await this.currentHoldReason(invoice);
        if (reason === undefined) {
            return this.patch(id, { status: "skipped", error: "The invoice was already processed." });
        }
        return this.execute(id, {
            action: "hold",
            reason,
            status: decision === "dispute" ? "dispute_requested" : "held",
        });
    }

    expireAlert = (alert: AlertRow): Promise<DecisionResult> => this.decide(alert.id, "hold", "timeout", true);

    async retry(id: number): Promise<InvoiceRow> {
        const invoice = this.require(id);
        if (!["error", "agent_blocked", "needs_review"].includes(invoice.status)) {
            throw new ConflictError(`invoice ${id} is ${invoice.status} and cannot be retried`);
        }
        const reset = this.patch(id, { status: "received", error: null });
        this.event(id, "retry", {});
        this.track(this.analyze(id));
        return reset;
    }

    async reconcile(): Promise<number> {
        let changed = 0;
        const open = this.store.invoicesByStatus(["held", "needs_owner", "dispute_requested", "submitting"]);
        for (const invoice of open) {
            try {
                if (await this.reconcileOne(invoice.id)) changed += 1;
            } catch (error) {
                this.log("reconcile failed", { id: invoice.id, error: error instanceof Error ? error.message : String(error) });
            }
        }
        return changed;
    }

    async reconcileOne(id: number): Promise<boolean> {
        const invoice = this.require(id);
        const payment = await this.client.getPayment(invoice.invoiceHash);

        switch (payment.status) {
            case PaymentStatus.None:
                return false;
            case PaymentStatus.Paid:
                if (invoice.status === "paid") return false;
                this.patch(id, { status: "paid", error: null });
                return true;
            case PaymentStatus.Released:
                if (invoice.status === "released") return false;
                this.patch(id, { status: "released", error: null });
                this.event(id, "released", {});
                return true;
            case PaymentStatus.Disputed:
                if (invoice.status === "disputed") return false;
                this.patch(id, { status: "disputed", error: null });
                this.event(id, "disputed", {});
                return true;
            case PaymentStatus.Expired:
                if (invoice.status === "expired") return false;
                this.patch(id, { status: "expired", error: null });
                return true;
            case PaymentStatus.Held: {
                let changed = false;
                if (invoice.status === "submitting") {
                    this.patch(id, { status: invoice.plannedStatus ?? "held", error: null });
                    changed = true;
                }
                const block = await this.client.publicClient.getBlock();
                if (block.timestamp > payment.decideBy) {
                    const result = await this.executor.expire(invoice.invoiceHash);
                    if (result.status === "success") {
                        this.patch(id, { status: "expired", error: null });
                        this.event(id, "expired", { txHash: result.txHash });
                        changed = true;
                    }
                }
                return changed;
            }
            default:
                return false;
        }
    }

    async recover(): Promise<void> {
        for (const invoice of this.store.invoicesByStatus(["received", "analyzing"])) {
            this.track(this.analyze(invoice.id));
        }

        for (const invoice of this.store.invoicesByStatus(["submitting"])) {
            try {
                const payment = await this.client.getPayment(invoice.invoiceHash);
                if (payment.status !== PaymentStatus.None) {
                    await this.reconcileOne(invoice.id);
                    continue;
                }
                if (invoice.plannedAction === "pay") {
                    this.track(this.execute(invoice.id, { action: "pay" }));
                } else if (invoice.plannedAction === "hold") {
                    this.track(
                        this.execute(invoice.id, {
                            action: "hold",
                            reason: (invoice.holdReason ?? HoldReason.Flagged) as HoldReason,
                            status: invoice.plannedStatus ?? "held",
                        }),
                    );
                }
            } catch (error) {
                this.log("recovery failed", { id: invoice.id, error: error instanceof Error ? error.message : String(error) });
            }
        }
    }
}
