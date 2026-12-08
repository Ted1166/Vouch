import express, { Router } from "express";
import { z } from "zod";
import { receiptTrail } from "../../chain/receipts.js";
import { MAX_BYTES } from "../../ingest/inbox.js";
import { NotFoundError } from "../../core/service.js";
import { eventView, invoiceView } from "../views.js";
import { route, type ApiContext } from "../context.js";

const textBody = z.object({
    filename: z.string().min(1).max(200).default("invoice.txt"),
    text: z.string().min(1).max(100_000),
    sender: z.string().max(320).optional(),
});

function parseId(value: string | undefined): number {
    const id = Number(value);
    if (!Number.isInteger(id) || id < 1) throw new NotFoundError("invoice not found");
    return id;
}

export function invoiceRoutes(ctx: ApiContext): Router {
    const router = Router();
    const view = () => ({ token: ctx.token, explorerUrl: ctx.explorerUrl, now: ctx.now() });

    router.get(
        "/invoices",
        route(async (req, res) => {
            const limit = Math.min(200, Math.max(1, Number(req.query.limit ?? 100) || 100));
            const rows = ctx.store.listInvoices(limit);
            const context = view();
            res.json({
                serverTime: context.now,
                invoices: rows.map((row) => invoiceView(row, ctx.store.alertForInvoice(row.id), context)),
            });
        }),
    );

    router.get(
        "/invoices/:id",
        route(async (req, res) => {
            const id = parseId(req.params.id);
            const invoice = ctx.store.getInvoice(id);
            if (!invoice) throw new NotFoundError("invoice not found");
            const context = view();
            res.json({
                serverTime: context.now,
                invoice: invoiceView(invoice, ctx.store.alertForInvoice(id), context),
                events: ctx.store.listEvents(id).map(eventView),
                documentPreview: invoice.documentText.slice(0, 2000),
            });
        }),
    );

    router.get(
        "/invoices/:id/receipts",
        route(async (req, res) => {
            const invoice = ctx.store.getInvoice(parseId(req.params.id));
            if (!invoice) throw new NotFoundError("invoice not found");
            res.json({ receipts: await receiptTrail(ctx.client, invoice.invoiceHash) });
        }),
    );

    router.post(
        "/invoices",
        express.json({ limit: "200kb" }),
        route(async (req, res) => {
            const body = textBody.parse(req.body);
            const result = await ctx.agent.ingest({
                filename: body.filename,
                bytes: new TextEncoder().encode(body.text),
                sender: body.sender ?? null,
            });
            const context = view();
            res
                .status(result.duplicate ? 200 : 202)
                .json({ duplicate: result.duplicate, invoice: invoiceView(result.invoice, ctx.store.alertForInvoice(result.invoice.id), context) });
        }),
    );

    router.post(
        "/invoices/upload",
        express.raw({ type: () => true, limit: MAX_BYTES }),
        route(async (req, res) => {
            const bytes = req.body instanceof Buffer ? new Uint8Array(req.body) : new Uint8Array();
            const filename = String(req.header("x-filename") ?? "invoice");
            const sender = req.header("x-sender") ?? null;
            const result = await ctx.agent.ingest({ filename, bytes, sender });
            const context = view();
            res
                .status(result.duplicate ? 200 : 202)
                .json({ duplicate: result.duplicate, invoice: invoiceView(result.invoice, ctx.store.alertForInvoice(result.invoice.id), context) });
        }),
    );

    router.post(
        "/invoices/:id/retry",
        route(async (req, res) => {
            const invoice = await ctx.agent.retry(parseId(req.params.id));
            res.status(202).json({ invoice: invoiceView(invoice, ctx.store.alertForInvoice(invoice.id), view()) });
        }),
    );

    router.post(
        "/invoices/:id/sync",
        route(async (req, res) => {
            const id = parseId(req.params.id);
            const changed = await ctx.agent.reconcileOne(id);
            const invoice = ctx.store.getInvoice(id);
            if (!invoice) throw new NotFoundError("invoice not found");
            res.json({ changed, invoice: invoiceView(invoice, ctx.store.alertForInvoice(id), view()) });
        }),
    );

    return router;
}
