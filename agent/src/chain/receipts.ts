import { Decision, PayeeGuardClient, type Receipt } from "@vouch/payee-guard";
import type { Hex } from "viem";

export interface ReceiptView {
    id: string;
    invoiceHash: Hex;
    vendorId: Hex;
    payee: string;
    actor: string;
    amount: string;
    decision: string;
    timestamp: number;
}

const names: Record<number, string> = {
    [Decision.Paid]: "paid",
    [Decision.Held]: "held",
    [Decision.Released]: "released",
    [Decision.Disputed]: "disputed",
    [Decision.Expired]: "expired",
};

export function toReceiptView(receipt: Receipt): ReceiptView {
    return {
        id: receipt.id.toString(),
        invoiceHash: receipt.invoiceHash,
        vendorId: receipt.vendorId,
        payee: receipt.payee,
        actor: receipt.actor,
        amount: receipt.amount.toString(),
        decision: names[receipt.decision] ?? "unknown",
        timestamp: Number(receipt.timestamp),
    };
}

export async function receiptTrail(client: PayeeGuardClient, invoiceHash: Hex): Promise<ReceiptView[]> {
    return (await client.receiptTrail(invoiceHash)).map(toReceiptView);
}

export async function recentReceipts(client: PayeeGuardClient, limit: number): Promise<ReceiptView[]> {
    const total = await client.receiptCount();
    const count = BigInt(limit);
    const offset = total > count ? total - count : 0n;
    const page = await client.getReceipts(offset, count);
    return page.map(toReceiptView).reverse();
}
