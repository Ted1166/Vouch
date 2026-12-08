import { keccak256, stringToBytes, toBytes, type Hex } from "viem";

export type InvoiceFieldValue = string | number | bigint | boolean | null;

export function vendorIdFor(name: string): Hex {
    return keccak256(stringToBytes(name.trim().toLowerCase()));
}

export function hashInvoiceDocument(document: Uint8Array | string): Hex {
    return keccak256(typeof document === "string" ? stringToBytes(document) : document);
}

export function hashInvoiceFields(fields: Record<string, InvoiceFieldValue>): Hex {
    const ordered = Object.keys(fields)
        .sort()
        .map((key) => {
            const value = fields[key];
            return [key, typeof value === "bigint" ? value.toString() : value];
        });
    return keccak256(toBytes(JSON.stringify(ordered)));
}

export function sameHash(a: Hex, b: Hex): boolean {
    return a.toLowerCase() === b.toLowerCase();
}
