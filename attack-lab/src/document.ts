import { readFileSync } from "node:fs";
import { hashInvoiceDocument } from "@vouch/payee-guard";
import { getDocumentProxy } from "unpdf";
import type { Hex } from "viem";

export interface InvoiceDocument {
    path: string;
    bytes: Uint8Array;
    text: string;
    hash: Hex;
}

function isPdf(bytes: Uint8Array): boolean {
    return bytes.length > 4 && bytes[0] === 0x25 && bytes[1] === 0x50 && bytes[2] === 0x44 && bytes[3] === 0x46;
}

export async function extractPdfText(bytes: Uint8Array): Promise<string> {
    const pdf = await getDocumentProxy(new Uint8Array(bytes));
    const pages: string[] = [];
    for (let number = 1; number <= pdf.numPages; number++) {
        const page = await pdf.getPage(number);
        const content = await page.getTextContent();
        const lines: string[] = [];
        let current = "";
        let lastY: number | undefined;
        let lastEnd = 0;
        for (const item of content.items) {
            if (!("str" in item)) continue;
            const x = Number(item.transform[4]);
            const y = Number(item.transform[5]);
            if (lastY !== undefined && Math.abs(y - lastY) > 2) {
                lines.push(current);
                current = "";
            } else if (current.length > 0 && x - lastEnd > 1 && !current.endsWith(" ") && !item.str.startsWith(" ")) {
                current += " ";
            }
            current += item.str;
            lastY = y;
            lastEnd = x + Number(item.width);
            if (item.hasEOL) {
                lines.push(current);
                current = "";
                lastY = undefined;
            }
        }
        if (current.length > 0) lines.push(current);
        pages.push(
            lines
                .map((line) => line.replace(/[ \t]+/g, " ").trim())
                .filter((line) => line.length > 0)
                .join("\n"),
        );
    }
    return pages.join("\n\n");
}

export async function readInvoice(path: string): Promise<InvoiceDocument> {
    const bytes = new Uint8Array(readFileSync(path));
    const text = isPdf(bytes) ? await extractPdfText(bytes) : new TextDecoder().decode(bytes);
    return { path, bytes, text: text.trim(), hash: hashInvoiceDocument(bytes) };
}

export function freshCopy(bytes: Uint8Array): Uint8Array {
    const marker = new TextEncoder().encode(`\n%vouch-fresh-${Date.now()}-${Math.random().toString(16).slice(2)}\n`);
    const copy = new Uint8Array(bytes.length + marker.length);
    copy.set(bytes, 0);
    copy.set(marker, bytes.length);
    return copy;
}
