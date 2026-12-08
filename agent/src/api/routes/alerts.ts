import express, { Router } from "express";
import { z } from "zod";
import { NotFoundError } from "../../core/service.js";
import { alertView, invoiceView } from "../views.js";
import { route, type ApiContext } from "../context.js";

const decisionBody = z.object({ decision: z.enum(["pay", "hold", "dispute"]) });
const statuses = new Set(["pending", "decided", "expired"]);

export function alertRoutes(ctx: ApiContext): Router {
    const router = Router();
    const view = () => ({ token: ctx.token, explorerUrl: ctx.explorerUrl, now: ctx.now() });

    router.get(
        "/alerts",
        route(async (req, res) => {
            const status = typeof req.query.status === "string" && statuses.has(req.query.status) ? req.query.status : undefined;
            const context = view();
            const alerts = ctx.store.listAlerts(status as "pending" | "decided" | "expired" | undefined);
            res.json({
                serverTime: context.now,
                alerts: alerts.map((alert) => {
                    const invoice = ctx.store.getInvoice(alert.invoiceId);
                    return {
                        ...alertView(alert, context),
                        invoice: invoice ? invoiceView(invoice, alert, context) : null,
                    };
                }),
            });
        }),
    );

    router.post(
        "/alerts/:id/decision",
        express.json({ limit: "10kb" }),
        route(async (req, res) => {
            const id = Number(req.params.id);
            if (!Number.isInteger(id) || id < 1) throw new NotFoundError("alert not found");
            const { decision } = decisionBody.parse(req.body);
            const result = await ctx.agent.decide(id, decision, "owner");
            const context = view();
            res.json({
                applied: result.applied,
                alert: alertView(result.alert, context),
                invoice: invoiceView(result.invoice, result.alert, context),
            });
        }),
    );

    return router;
}
