import { HoldReason, Verdict } from "@vouch/payee-guard";
import { formatUnits } from "viem";
import type { TokenInfo } from "../chain/provider.js";
import { explorerTxUrl } from "@vouch/payee-guard";
import type { AlertRow, EventRow, InvoiceRow } from "../store/types.js";

export interface ViewContext {
    token: TokenInfo;
    explorerUrl: string | undefined;
    now: number;
}

export function alertView(alert: AlertRow, context: ViewContext) {
    return {
        id: alert.id,
        invoiceId: alert.invoiceId,
        status: alert.status,
        decision: alert.decision,
        decidedBy: alert.decidedBy,
        decidedAt: alert.decidedAt,
        createdAt: alert.createdAt,
        expiresAt: alert.expiresAt,
        secondsLeft: alert.status === "pending" ? Math.max(0, Math.ceil((alert.expiresAt - context.now) / 1000)) : 0,
        message: alert.message,
    };
}

export function invoiceView(invoice: InvoiceRow, alert: AlertRow | undefined, context: ViewContext) {
    const units = invoice.amountUnits ? BigInt(invoice.amountUnits) : undefined;
    return {
        id: invoice.id,
        invoiceHash: invoice.invoiceHash,
        filename: invoice.filename,
        sender: invoice.sender,
        status: invoice.status,
        vendor: {
            slug: invoice.vendorSlug,
            id: invoice.vendorId,
            name: invoice.vendorName,
        },
        invoiceNumber: invoice.invoiceNumber,
        amount: {
            text: invoice.amountText,
            units: invoice.amountUnits,
            display: units === undefined ? null : formatUnits(units, context.token.decimals),
            symbol: context.token.symbol,
        },
        currency: invoice.currency,
        claimedPayee: invoice.claimedPayee,
        dueDate: invoice.dueDate,
        findings: invoice.findings,
        verdict:
            invoice.verdict === null
                ? null
                : { code: invoice.verdict, name: Verdict[invoice.verdict] ?? "Unknown" },
        holdReason: invoice.holdReason === null ? null : (HoldReason[invoice.holdReason] ?? null),
        explanation: invoice.explanation,
        txHash: invoice.txHash,
        txUrl: invoice.txHash && context.explorerUrl ? explorerTxUrl(context.explorerUrl, invoice.txHash) : null,
        error: invoice.error,
        receivedAt: invoice.receivedAt,
        updatedAt: invoice.updatedAt,
        alert: alert ? alertView(alert, context) : null,
    };
}

export function eventView(event: EventRow) {
    return { id: event.id, at: event.at, kind: event.kind, detail: event.detail };
}
