import { describe, expect, it } from "vitest";
import { Store } from "../src/store/db.js";
import { HoldTimer } from "../src/timer/holdTimer.js";

function setup() {
    const store = new Store(":memory:");
    const invoice = store.insertInvoice({
        invoiceHash: `0x${"1".padStart(64, "0")}`,
        filename: "a.txt",
        sender: null,
        documentText: "t",
        receivedAt: 0,
    });
    return { store, invoice };
}

describe("HoldTimer", () => {
    it("does nothing before the deadline", async () => {
        const { store, invoice } = setup();
        store.insertAlert(invoice.id, "m", 0, 60_000);
        const seen: number[] = [];
        const timer = new HoldTimer({ store, onExpire: async (alert) => void seen.push(alert.id) });
        expect(await timer.tick(59_999)).toBe(0);
        expect(seen).toEqual([]);
    });

    it("fires the default action at the deadline", async () => {
        const { store, invoice } = setup();
        const alert = store.insertAlert(invoice.id, "m", 0, 60_000);
        const seen: number[] = [];
        const timer = new HoldTimer({
            store,
            onExpire: async (due) => {
                seen.push(due.id);
                store.resolveAlert(due.id, "expired", "hold", "timeout", 60_000);
            },
        });
        expect(await timer.tick(60_000)).toBe(1);
        expect(seen).toEqual([alert.id]);
        expect(await timer.tick(120_000)).toBe(0);
    });

    it("keeps going when one expiry fails and reports it", async () => {
        const { store, invoice } = setup();
        const other = store.insertInvoice({
            invoiceHash: `0x${"2".padStart(64, "0")}`,
            filename: "b.txt",
            sender: null,
            documentText: "t",
            receivedAt: 0,
        });
        const first = store.insertAlert(invoice.id, "m", 0, 1_000);
        const second = store.insertAlert(other.id, "m", 0, 1_000);
        const errors: number[] = [];
        const done: number[] = [];
        const timer = new HoldTimer({
            store,
            onExpire: async (alert) => {
                if (alert.id === first.id) throw new Error("boom");
                done.push(alert.id);
                store.resolveAlert(alert.id, "expired", "hold", "timeout", 2_000);
            },
            onError: (_error, alert) => void errors.push(alert.id),
        });
        expect(await timer.tick(2_000)).toBe(1);
        expect(errors).toEqual([first.id]);
        expect(done).toEqual([second.id]);
    });

    it("survives a restart because deadlines live in the database", async () => {
        const { store, invoice } = setup();
        store.insertAlert(invoice.id, "m", 0, 60_000);
        const seen: number[] = [];
        const afterRestart = new HoldTimer({ store, onExpire: async (alert) => void seen.push(alert.id) });
        await afterRestart.tick(61_000);
        expect(seen).toHaveLength(1);
    });

    it("does not run two ticks at once", async () => {
        const { store, invoice } = setup();
        store.insertAlert(invoice.id, "m", 0, 1);
        let release!: () => void;
        const gate = new Promise<void>((resolve) => (release = resolve));
        let calls = 0;
        const timer = new HoldTimer({
            store,
            onExpire: async (alert) => {
                calls += 1;
                await gate;
                store.resolveAlert(alert.id, "expired", "hold", "timeout", 5);
            },
        });
        const first = timer.tick(10);
        const second = await timer.tick(10);
        release();
        await first;
        expect(second).toBe(0);
        expect(calls).toBe(1);
    });
});
