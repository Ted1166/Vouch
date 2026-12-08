import { keccak256, stringToBytes, toBytes } from "viem";
export function vendorIdFor(name) {
    return keccak256(stringToBytes(name.trim().toLowerCase()));
}
export function hashInvoiceDocument(document) {
    return keccak256(typeof document === "string" ? stringToBytes(document) : document);
}
export function hashInvoiceFields(fields) {
    const ordered = Object.keys(fields)
        .sort()
        .map((key) => {
        const value = fields[key];
        return [key, typeof value === "bigint" ? value.toString() : value];
    });
    return keccak256(toBytes(JSON.stringify(ordered)));
}
export function sameHash(a, b) {
    return a.toLowerCase() === b.toLowerCase();
}
