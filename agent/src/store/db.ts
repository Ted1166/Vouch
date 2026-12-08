import { createRequire } from "node:module";
import { mkdirSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import type { DatabaseSync as DatabaseSyncType } from "node:sqlite";
import type {
    AlertRow,
    AlertStatus,
    DecisionKind,
    EventRow,
    InvoicePatch,
    InvoiceRow,
    InvoiceStatus,
    NewInvoice,
    VendorRow,
} from "./types.js";

const require = createRequire(import.meta.url);
const { DatabaseSync } = require("node:sqlite") as typeof import("node:sqlite");

const schemaPath = join(dirname(fileURLToPath(import.meta.url)), "schema.sql");

type Row = Record<string, unknown>;

const jsonColumns = new Set(["extraction", "findings"]);

const columnMap: Record<string, string> = {
    status: "status",
    sender: "sender",
    vendorSlug: "vendor_slug",
    vendorId: "vendor_id",
    vendorName: "vendor_name",
    invoiceNumber: "invoice_number",
    amountText: "amount_text",
    amountUnits: "amount_units",
    currency: "currency",
    claimedPayee: "claimed_payee",
    dueDate: "due_date",
    extraction: "extraction",
    findings: "findings",
    verdict: "verdict",
    holdReason: "hold_reason",
    plannedAction: "planned_action",
    plannedStatus: "planned_status",
    explanation: "explanation",
    txHash: "tx_hash",
    error: "error",
};

function parseJson<T>(value: unknown, fallback: T): T {
    if (typeof value !== "string" || value.length === 0) return fallback;
    try {
        return JSON.parse(value) as T;
    } catch {
        return fallback;
    }
}

function nullableNumber(value: unknown): number | null {
    return value === null || value === undefined ? null : Number(value);
}

function toInvoice(row: Row): InvoiceRow {
    return {
        id: Number(row.id),
        invoiceHash: row.invoice_hash as `0x${string}`,
        filename: String(row.filename),
        sender: (row.sender as string | null) ?? null,
        documentText: String(row.document_text),
        receivedAt: Number(row.received_at),
        updatedAt: Number(row.updated_at),
        status: row.status as InvoiceStatus,
        vendorSlug: (row.vendor_slug as string | null) ?? null,
        vendorId: (row.vendor_id as `0x${string}` | null) ?? null,
        vendorName: (row.vendor_name as string | null) ?? null,
        invoiceNumber: (row.invoice_number as string | null) ?? null,
        amountText: (row.amount_text as string | null) ?? null,
        amountUnits: (row.amount_units as string | null) ?? null,
        currency: (row.currency as string | null) ?? null,
        claimedPayee: (row.claimed_payee as `0x${string}` | null) ?? null,
        dueDate: (row.due_date as string | null) ?? null,
        extraction: parseJson(row.extraction, null),
        findings: parseJson(row.findings, []),
        verdict: nullableNumber(row.verdict),
        holdReason: nullableNumber(row.hold_reason),
        plannedAction: (row.planned_action as "pay" | "hold" | null) ?? null,
        plannedStatus: (row.planned_status as InvoiceStatus | null) ?? null,
        explanation: (row.explanation as string | null) ?? null,
        txHash: (row.tx_hash as `0x${string}` | null) ?? null,
        error: (row.error as string | null) ?? null,
    };
}

function toAlert(row: Row): AlertRow {
    return {
        id: Number(row.id),
        invoiceId: Number(row.invoice_id),
        createdAt: Number(row.created_at),
        expiresAt: Number(row.expires_at),
        status: row.status as AlertStatus,
        decision: (row.decision as DecisionKind | null) ?? null,
        decidedBy: (row.decided_by as string | null) ?? null,
        decidedAt: nullableNumber(row.decided_at),
        message: String(row.message),
    };
}

function toVendor(row: Row): VendorRow {
    return {
        slug: String(row.slug),
        vendorId: row.vendor_id as `0x${string}`,
        displayName: String(row.display_name),
        aliases: parseJson<string[]>(row.aliases, []),
        domains: parseJson<string[]>(row.domains, []),
    };
}

export class Store {
    private readonly db: DatabaseSyncType;

    constructor(path: string) {
        if (path !== ":memory:") mkdirSync(dirname(path), { recursive: true });
        this.db = new DatabaseSync(path);
        this.db.exec("PRAGMA journal_mode = WAL;");
        this.db.exec("PRAGMA foreign_keys = ON;");
        this.db.exec(readFileSync(schemaPath, "utf8"));
    }

    close(): void {
        this.db.close();
    }

    upsertVendor(vendor: VendorRow): void {
        this.db
            .prepare(
                `INSERT INTO vendors (slug, vendor_id, display_name, aliases, domains)
         VALUES (?, ?, ?, ?, ?)
         ON CONFLICT(slug) DO UPDATE SET
           vendor_id = excluded.vendor_id,
           display_name = excluded.display_name,
           aliases = excluded.aliases,
           domains = excluded.domains`,
            )
            .run(vendor.slug, vendor.vendorId, vendor.displayName, JSON.stringify(vendor.aliases), JSON.stringify(vendor.domains));
    }

    listVendors(): VendorRow[] {
        return (this.db.prepare("SELECT * FROM vendors ORDER BY slug").all() as Row[]).map(toVendor);
    }

    getVendor(slug: string): VendorRow | undefined {
        const row = this.db.prepare("SELECT * FROM vendors WHERE slug = ?").get(slug) as Row | undefined;
        return row ? toVendor(row) : undefined;
    }

    insertInvoice(input: NewInvoice): InvoiceRow {
        const result = this.db
            .prepare(
                `INSERT INTO invoices (invoice_hash, filename, sender, document_text, received_at, updated_at, status)
         VALUES (?, ?, ?, ?, ?, ?, 'received')`,
            )
            .run(input.invoiceHash, input.filename, input.sender, input.documentText, input.receivedAt, input.receivedAt);
        return this.getInvoice(Number(result.lastInsertRowid)) as InvoiceRow;
    }

    getInvoice(id: number): InvoiceRow | undefined {
        const row = this.db.prepare("SELECT * FROM invoices WHERE id = ?").get(id) as Row | undefined;
        return row ? toInvoice(row) : undefined;
    }

    getInvoiceByHash(hash: string): InvoiceRow | undefined {
        const row = this.db.prepare("SELECT * FROM invoices WHERE invoice_hash = ?").get(hash) as Row | undefined;
        return row ? toInvoice(row) : undefined;
    }

    listInvoices(limit = 100, offset = 0): InvoiceRow[] {
        return (
            this.db.prepare("SELECT * FROM invoices ORDER BY id DESC LIMIT ? OFFSET ?").all(limit, offset) as Row[]
        ).map(toInvoice);
    }

    invoicesByStatus(statuses: InvoiceStatus[]): InvoiceRow[] {
        if (statuses.length === 0) return [];
        const marks = statuses.map(() => "?").join(", ");
        return (
            this.db.prepare(`SELECT * FROM invoices WHERE status IN (${marks}) ORDER BY id`).all(...statuses) as Row[]
        ).map(toInvoice);
    }

    updateInvoice(id: number, patch: InvoicePatch, now: number): InvoiceRow {
        const sets: string[] = [];
        const values: (string | number | null)[] = [];
        for (const [key, value] of Object.entries(patch)) {
            const column = columnMap[key];
            if (!column) throw new Error(`unknown invoice field ${key}`);
            sets.push(`${column} = ?`);
            if (value === undefined || value === null) values.push(null);
            else if (jsonColumns.has(key)) values.push(JSON.stringify(value));
            else values.push(value as string | number);
        }
        sets.push("updated_at = ?");
        values.push(now);
        values.push(id);
        this.db.prepare(`UPDATE invoices SET ${sets.join(", ")} WHERE id = ?`).run(...values);
        return this.getInvoice(id) as InvoiceRow;
    }

    paidInvoicesForVendor(slug: string, limit = 10): InvoiceRow[] {
        return (
            this.db
                .prepare(
                    `SELECT * FROM invoices
           WHERE vendor_slug = ? AND status IN ('paid', 'released')
           ORDER BY id DESC LIMIT ?`,
                )
                .all(slug, limit) as Row[]
        ).map(toInvoice);
    }

    findByInvoiceNumber(slug: string, invoiceNumber: string, excludeId: number): InvoiceRow[] {
        return (
            this.db
                .prepare(
                    `SELECT * FROM invoices
           WHERE vendor_slug = ? AND invoice_number = ? AND id != ?
             AND status IN ('paid', 'released', 'held', 'needs_owner', 'dispute_requested', 'awaiting_decision', 'submitting')`,
                )
                .all(slug, invoiceNumber, excludeId) as Row[]
        ).map(toInvoice);
    }

    insertAlert(invoiceId: number, message: string, createdAt: number, expiresAt: number): AlertRow {
        const result = this.db
            .prepare(
                `INSERT INTO alerts (invoice_id, created_at, expires_at, status, message)
         VALUES (?, ?, ?, 'pending', ?)`,
            )
            .run(invoiceId, createdAt, expiresAt, message);
        return this.getAlert(Number(result.lastInsertRowid)) as AlertRow;
    }

    getAlert(id: number): AlertRow | undefined {
        const row = this.db.prepare("SELECT * FROM alerts WHERE id = ?").get(id) as Row | undefined;
        return row ? toAlert(row) : undefined;
    }

    alertForInvoice(invoiceId: number): AlertRow | undefined {
        const row = this.db
            .prepare("SELECT * FROM alerts WHERE invoice_id = ? ORDER BY id DESC LIMIT 1")
            .get(invoiceId) as Row | undefined;
        return row ? toAlert(row) : undefined;
    }

    listAlerts(status?: AlertStatus, limit = 100): AlertRow[] {
        const rows = status
            ? (this.db.prepare("SELECT * FROM alerts WHERE status = ? ORDER BY id DESC LIMIT ?").all(status, limit) as Row[])
            : (this.db.prepare("SELECT * FROM alerts ORDER BY id DESC LIMIT ?").all(limit) as Row[]);
        return rows.map(toAlert);
    }

    dueAlerts(now: number): AlertRow[] {
        return (
            this.db
                .prepare("SELECT * FROM alerts WHERE status = 'pending' AND expires_at <= ? ORDER BY id")
                .all(now) as Row[]
        ).map(toAlert);
    }

    resolveAlert(id: number, status: "decided" | "expired", decision: DecisionKind, actor: string, now: number): boolean {
        const result = this.db
            .prepare(
                `UPDATE alerts SET status = ?, decision = ?, decided_by = ?, decided_at = ?
         WHERE id = ? AND status = 'pending'`,
            )
            .run(status, decision, actor, now, id);
        return Number(result.changes) === 1;
    }

    addEvent(invoiceId: number | null, kind: string, detail: Record<string, unknown>, at: number): void {
        this.db
            .prepare("INSERT INTO events (invoice_id, at, kind, detail) VALUES (?, ?, ?, ?)")
            .run(invoiceId, at, kind, JSON.stringify(detail));
    }

    listEvents(invoiceId: number): EventRow[] {
        return (
            this.db.prepare("SELECT * FROM events WHERE invoice_id = ? ORDER BY id").all(invoiceId) as Row[]
        ).map((row) => ({
            id: Number(row.id),
            invoiceId: row.invoice_id === null ? null : Number(row.invoice_id),
            at: Number(row.at),
            kind: String(row.kind),
            detail: parseJson<Record<string, unknown>>(row.detail, {}),
        }));
    }
}
