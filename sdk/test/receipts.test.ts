import { keccak256, stringToBytes } from "viem";
import { describe, expect, it } from "vitest";
import { hashInvoiceDocument, hashInvoiceFields, parseDeployment, sameHash, vendorIdFor } from "../src/index.js";

describe("hashing", () => {
    it("derives vendor ids the same way the seed script does", () => {
        expect(vendorIdFor("acme-supplies")).toBe(keccak256(stringToBytes("acme-supplies")));
        expect(vendorIdFor("  Acme-Supplies ")).toBe(vendorIdFor("acme-supplies"));
    });

    it("hashes documents as raw bytes", () => {
        const text = "invoice 212";
        expect(hashInvoiceDocument(text)).toBe(hashInvoiceDocument(new TextEncoder().encode(text)));
        expect(hashInvoiceDocument(text)).not.toBe(hashInvoiceDocument(`${text} `));
    });

    it("hashes fields independent of key order", () => {
        const a = hashInvoiceFields({ amount: 100n, vendor: "acme", number: 212 });
        const b = hashInvoiceFields({ number: 212, vendor: "acme", amount: 100n });
        expect(a).toBe(b);
        expect(hashInvoiceFields({ amount: 101n, vendor: "acme", number: 212 })).not.toBe(a);
    });

    it("compares hashes case-insensitively", () => {
        expect(sameHash("0xAB", "0xab")).toBe(true);
        expect(sameHash("0xab", "0xac")).toBe(false);
    });
});

describe("parseDeployment", () => {
    it("parses a deployment file", () => {
        const parsed = parseDeployment(
            JSON.stringify({
                chainId: 31337,
                deployer: "0x0000000000000000000000000000000000000001",
                token: "0x0000000000000000000000000000000000000002",
                guard: "0x0000000000000000000000000000000000000003",
                sessionKeys: "0x0000000000000000000000000000000000000004",
                receipts: "0x0000000000000000000000000000000000000005",
                identityAdapter: "0x0000000000000000000000000000000000000006",
            }),
        );
        expect(parsed.chainId).toBe(31337);
        expect(parsed.guard).toBe("0x0000000000000000000000000000000000000003");
        expect(parsed.identityRegistry).toBe("0x0000000000000000000000000000000000000000");
    });

    it("rejects incomplete deployments", () => {
        expect(() => parseDeployment({ chainId: 1 })).toThrow(/missing/);
    });
});
