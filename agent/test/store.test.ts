import { describe, expect, it } from "vitest";
import { Store } from "../src/store/db.js";

const hash = (n: number) => `0x${n.toString(16).padStart(64, "0")}` as `0x${string}`;

function seed(store: Store, n = 1) {
    return store.insertInvoice({ invoiceHash: hash(n), filename: `f${n}.txt`, sender: null, documentText: "text", receivedAt: 1000 });
}

describe("Store", () => {
    it("enforces unique invoice hashes", () => {
        const store = new Store(":memory:");
        seed(store);
        expect(() => seed(store)).toThrow();
        expect(store.getInvoiceByHash(hash(1))?.status).toBe("received");
    });

    it("round trips structured fields", () => {
        const store = new Store(":memory:");
        const invoice = seed(store);
        const updated = store.updateInvoice(
            invoice.id,
            {
                status: "paid",
                findings: [{ code: "x", severity: "low", title: "t", detail: "d" }],
                extraction: {
                    vendorName: "A",
                    invoiceNumber: null,
                    amount: "1",
                    currency: null,
                    payeeAddress: null,
                    dueDate: null,
                    senderEmail: null,
                    injectionDetected: false,
                    injectionExcerpt: null,
                },
                verdict: 0,
                amountUnits: "123456789012345678901234567890",
            },
            2000,
        );
        expect(updated.status).toBe("paid");
        expect(updated.findings[0]?.code).toBe("x");
        expect(updated.extraction?.vendorName).toBe("A");
        expect(updated.verdict).toBe(0);
        expect(updated.amountUnits).toBe("123456789012345678901234567890");
        expect(updated.updatedAt).toBe(2000);
    });

    it("rejects unknown fields", () => {
        const store = new Store(":memory:");
        const invoice = seed(store);
        expect(() => store.updateInvoice(invoice.id, { bogus: 1 } as never, 1)).toThrow();
    });

    it("resolves an alert exactly once", () => {
        const store = new Store(":memory:");
        const invoice = seed(store);
        const alert = store.insertAlert(invoice.id, "check", 1000, 61_000);
        expect(store.resolveAlert(alert.id, "decided", "pay", "owner", 2000)).toBe(true);
        expect(store.resolveAlert(alert.id, "expired", "hold", "timeout", 3000)).toBe(false);
        const stored = store.getAlert(alert.id);
        expect(stored?.decision).toBe("pay");
        expect(stored?.decidedBy).toBe("owner");
    });

    it("lists only due, pending alerts", () => {
        const store = new Store(":memory:");
        const a = seed(store, 1);
        const b = seed(store, 2);
        const early = store.insertAlert(a.id, "a", 0, 10_000);
        store.insertAlert(b.id, "b", 0, 90_000);
        expect(store.dueAlerts(5_000)).toEqual([]);
        expect(store.dueAlerts(20_000).map((alert) => alert.id)).toEqual([early.id]);
        store.resolveAlert(early.id, "expired", "hold", "timeout", 21_000);
        expect(store.dueAlerts(20_000)).toEqual([]);
    });

    it("computes vendor history from paid invoices only", () => {
        const store = new Store(":memory:");
        const a = seed(store, 1);
        const b = seed(store, 2);
        store.updateInvoice(a.id, { vendorSlug: "acme", status: "paid", invoiceNumber: "N1" }, 1);
        store.updateInvoice(b.id, { vendorSlug: "acme", status: "held", invoiceNumber: "N2" }, 1);
        expect(store.paidInvoicesForVendor("acme").map((row) => row.id)).toEqual([a.id]);
        expect(store.findByInvoiceNumber("acme", "N2", 0).map((row) => row.id)).toEqual([b.id]);
        expect(store.findByInvoiceNumber("acme", "N2", b.id)).toEqual([]);
    });

    it("keeps an audit trail", () => {
        const store = new Store(":memory:");
        const invoice = seed(store);
        store.addEvent(invoice.id, "received", { a: 1 }, 1);
        store.addEvent(invoice.id, "paid", { b: 2 }, 2);
        expect(store.listEvents(invoice.id).map((event) => event.kind)).toEqual(["received", "paid"]);
    });

    it("upserts vendors", () => {
        const store = new Store(":memory:");
        store.upsertVendor({ slug: "a", vendorId: "0x01", displayName: "A", aliases: ["x"], domains: [] });
        store.upsertVendor({ slug: "a", vendorId: "0x01", displayName: "A2", aliases: ["y"], domains: ["a.example"] });
        expect(store.listVendors()).toHaveLength(1);
        expect(store.getVendor("a")?.displayName).toBe("A2");
    });
});
