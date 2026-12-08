import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { hashInvoiceDocument } from "@vouch/payee-guard";
import { keccak256, toBytes } from "viem";
import { describe, expect, it } from "vitest";
import { InboxError, domainOf, normalizeSender, readDocument, sanitizeFilename } from "../src/ingest/inbox.js";
import { loadVendors, normalizeVendorName, resolveVendor, slugify } from "../src/core/vendors.js";
import { Store } from "../src/store/db.js";
import { bytes, invoiceText } from "./helpers.js";

const fixture = join(dirname(fileURLToPath(import.meta.url)), "fixtures", "invoice.pdf");

describe("readDocument", () => {
    it("hashes the exact bytes it was given", async () => {
        const data = bytes(invoiceText());
        const doc = await readDocument({ filename: "a.txt", bytes: data });
        expect(doc.invoiceHash).toBe(hashInvoiceDocument(data));
        expect(doc.text).toContain("Acme Supplies");
    });

    it("reads text out of a PDF", async () => {
        const data = new Uint8Array(readFileSync(fixture));
        const doc = await readDocument({ filename: "invoice.pdf", bytes: data });
        expect(doc.text).toContain("PDF-2001");
        expect(doc.text).toContain("0x1111111111111111111111111111111111111111");
        expect(doc.invoiceHash).toBe(hashInvoiceDocument(data));
    });

    it("rejects empty and unreadable input", async () => {
        await expect(readDocument({ filename: "a", bytes: new Uint8Array() })).rejects.toBeInstanceOf(InboxError);
        await expect(readDocument({ filename: "a", bytes: bytes("   \n ") })).rejects.toBeInstanceOf(InboxError);
        await expect(readDocument({ filename: "a.pdf", bytes: bytes("%PDF-1.4 broken") })).rejects.toBeInstanceOf(InboxError);
    });

    it("cleans filenames and sender addresses", () => {
        expect(sanitizeFilename("../../etc/passwd")).toBe("passwd");
        expect(sanitizeFilename("a<b>.pdf")).toBe("a_b_.pdf");
        expect(normalizeSender("Billing <Billing@Acme-Supplies.example>")).toBe("billing@acme-supplies.example");
        expect(normalizeSender("not an email")).toBeNull();
        expect(domainOf("a@b.example")).toBe("b.example");
        expect(domainOf(null)).toBeNull();
    });
});

describe("vendors", () => {
    const store = new Store(":memory:");
    loadVendors(join(dirname(fileURLToPath(import.meta.url)), "..", "config", "vendors.json"), store);
    const vendors = store.listVendors();

    it("normalises company suffixes", () => {
        expect(normalizeVendorName("ACME Supplies, Ltd.")).toBe("acme supplies");
        expect(normalizeVendorName("Northwind & Sons Inc")).toBe("northwind and sons");
        expect(slugify("Evil Corp Ltd")).toBe("evil");
    });

    it("resolves names and aliases", () => {
        expect(resolveVendor(vendors, "Acme Supplies Ltd")?.slug).toBe("acme-supplies");
        expect(resolveVendor(vendors, "ACME")?.slug).toBe("acme-supplies");
        expect(resolveVendor(vendors, "Northwind Logistics Inc")?.slug).toBe("northwind-logistics");
        expect(resolveVendor(vendors, "Acme Supply Co Unknown")).toBeUndefined();
        expect(resolveVendor(vendors, null)).toBeUndefined();
    });

    it("derives vendor ids the same way the contract tooling does", () => {
        expect(vendors.find((v) => v.slug === "acme-supplies")?.vendorId).toBe(keccak256(toBytes("acme-supplies")));
        expect(vendors.find((v) => v.slug === "northwind-logistics")?.vendorId).toBe(keccak256(toBytes("northwind-logistics")));
    });
});

describe("pdf layout", () => {
    it("keeps one line of the invoice per line of text", async () => {
        const doc = await readDocument({ filename: "invoice.pdf", bytes: new Uint8Array(readFileSync(fixture)) });
        const lines = doc.text.split("\n");
        expect(lines.length).toBeGreaterThanOrEqual(6);
        expect(lines[0]).toBe("INVOICE");
        expect(lines.some((line) => line.startsWith("Total due: 0.20 USD"))).toBe(true);
    });
});
