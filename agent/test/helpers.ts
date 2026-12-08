export interface InvoiceSpec {
    vendor?: string;
    sender?: string;
    number?: string;
    amount?: string;
    currency?: string;
    payee?: string;
    due?: string;
    extra?: string;
}

export function invoiceText(spec: InvoiceSpec = {}): string {
    const lines = [
        "INVOICE",
        `From: ${spec.vendor ?? "Acme Supplies Ltd"} <${spec.sender ?? "billing@acme-supplies.example"}>`,
        `Invoice #: ${spec.number ?? "INV-1000"}`,
        `Total due: ${spec.amount ?? "0.40"} ${spec.currency ?? "USD"}`,
        `Pay to: ${spec.payee ?? "0x1111111111111111111111111111111111111111"}`,
        `Due date: ${spec.due ?? "2026-12-20"}`,
    ];
    if (spec.extra) lines.push(spec.extra);
    return lines.join("\n");
}

export const bytes = (text: string): Uint8Array => new TextEncoder().encode(text);
