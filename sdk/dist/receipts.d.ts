import { type Hex } from "viem";
export type InvoiceFieldValue = string | number | bigint | boolean | null;
export declare function vendorIdFor(name: string): Hex;
export declare function hashInvoiceDocument(document: Uint8Array | string): Hex;
export declare function hashInvoiceFields(fields: Record<string, InvoiceFieldValue>): Hex;
export declare function sameHash(a: Hex, b: Hex): boolean;
