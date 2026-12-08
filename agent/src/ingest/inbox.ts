import { hashInvoiceDocument } from "@vouch/payee-guard";
import { extractPdfText, looksLikePdf } from "./pdfText.js";

export const MAX_TEXT_CHARS = 50_000;
export const MAX_BYTES = 10 * 1024 * 1024;

export interface IncomingDocument {
    filename: string;
    bytes: Uint8Array;
    sender?: string | null;
}

export interface ReadDocument {
    filename: string;
    invoiceHash: `0x${string}`;
    text: string;
    sender: string | null;
}

export class InboxError extends Error {
    constructor(message: string) {
        super(message);
        this.name = "InboxError";
    }
}

export function sanitizeFilename(name: string): string {
    const base = name.split(/[\\/]/).pop() ?? "invoice";
    const cleaned = base.replace(/[^\w.\- ]+/g, "_").trim().slice(0, 120);
    return cleaned.length > 0 ? cleaned : "invoice";
}

export function normalizeSender(sender: string | null | undefined): string | null {
    if (!sender) return null;
    const trimmed = sender.trim().toLowerCase();
    const match = trimmed.match(/<?([a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,})>?/);
    return match?.[1] ?? null;
}

export function domainOf(email: string | null | undefined): string | null {
    if (!email) return null;
    const at = email.lastIndexOf("@");
    return at === -1 ? null : email.slice(at + 1).toLowerCase();
}

export async function readDocument(input: IncomingDocument): Promise<ReadDocument> {
    if (input.bytes.length === 0) throw new InboxError("document is empty");
    if (input.bytes.length > MAX_BYTES) throw new InboxError("document is larger than 10 MB");

    const invoiceHash = hashInvoiceDocument(input.bytes);
    let text: string;
    if (looksLikePdf(input.bytes)) {
        try {
            text = await extractPdfText(input.bytes);
        } catch {
            throw new InboxError("the PDF could not be read");
        }
    } else {
        text = new TextDecoder("utf-8", { fatal: false }).decode(input.bytes);
    }

    text = text.replace(/\u0000/g, "").trim();
    if (text.length === 0) throw new InboxError("no text could be extracted from the document");

    return {
        filename: sanitizeFilename(input.filename),
        invoiceHash,
        text: text.slice(0, MAX_TEXT_CHARS),
        sender: normalizeSender(input.sender),
    };
}
