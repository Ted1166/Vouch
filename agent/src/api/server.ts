import { timingSafeEqual } from "node:crypto";
import type { Server } from "node:http";
import cors from "cors";
import express, { type ErrorRequestHandler, type Express, type RequestHandler } from "express";
import { ZodError } from "zod";
import { ConflictError, NotFoundError } from "../core/service.js";
import { InboxError } from "../ingest/inbox.js";
import type { ApiContext } from "./context.js";
import { alertRoutes } from "./routes/alerts.js";
import { invoiceRoutes } from "./routes/invoices.js";
import { payeeRoutes } from "./routes/payees.js";
import { policyRoutes } from "./routes/policy.js";
import { alertView, invoiceView } from "./views.js";

function safeEqual(a: string, b: string): boolean {
    const left = Buffer.from(a);
    const right = Buffer.from(b);
    return left.length === right.length && timingSafeEqual(left, right);
}

function authMiddleware(token: string | undefined): RequestHandler {
    return (req, res, next) => {
        if (!token || req.path === "/health") return next();
        const header = req.header("authorization");
        const supplied = header?.startsWith("Bearer ") ? header.slice(7) : typeof req.query.token === "string" ? req.query.token : "";
        if (supplied && safeEqual(supplied, token)) return next();
        res.status(401).json({ error: "unauthorized" });
    };
}

function rateLimit(limit: number, windowMs: number): RequestHandler {
    const hits = new Map<string, { count: number; reset: number }>();
    return (req, res, next) => {
        if (req.method !== "POST") return next();
        const key = req.ip ?? "unknown";
        const now = Date.now();
        const entry = hits.get(key);
        if (!entry || entry.reset <= now) {
            hits.set(key, { count: 1, reset: now + windowMs });
            return next();
        }
        entry.count += 1;
        if (entry.count > limit) {
            res.status(429).json({ error: "too many requests" });
            return;
        }
        next();
    };
}

const errorHandler: ErrorRequestHandler = (error, _req, res, _next) => {
    if (error instanceof NotFoundError) {
        res.status(404).json({ error: error.message });
    } else if (error instanceof ConflictError) {
        res.status(409).json({ error: error.message });
    } else if (error instanceof InboxError) {
        res.status(400).json({ error: error.message });
    } else if (error instanceof ZodError) {
        res.status(400).json({ error: "invalid request", issues: error.issues.map((issue) => `${issue.path.join(".")}: ${issue.message}`) });
    } else if (error && typeof error === "object" && "type" in error && (error as { type: string }).type === "entity.too.large") {
        res.status(413).json({ error: "request body is too large" });
    } else if (error instanceof SyntaxError) {
        res.status(400).json({ error: "malformed JSON" });
    } else {
        console.error("request failed", error);
        res.status(500).json({ error: "internal error" });
    }
};

export function createApp(ctx: ApiContext): Express {
    const app = express();
    app.disable("x-powered-by");
    app.use(cors({ origin: ctx.corsOrigin.split(",").map((value) => value.trim()) }));
    app.use(authMiddleware(ctx.apiToken));
    app.use(rateLimit(120, 60_000));

    app.get("/health", (_req, res) => {
        res.json({ ok: true, serverTime: ctx.now() });
    });

    const api = express.Router();

    api.get("/stream", (req, res) => {
        res.set({
            "content-type": "text/event-stream",
            "cache-control": "no-cache, no-transform",
            connection: "keep-alive",
            "x-accel-buffering": "no",
        });
        res.flushHeaders();
        res.write(`event: ready\ndata: ${JSON.stringify({ serverTime: ctx.now() })}\n\n`);
        ctx.hub.add(res);
        req.on("close", () => res.end());
    });

    api.use(invoiceRoutes(ctx));
    api.use(alertRoutes(ctx));
    api.use(payeeRoutes(ctx));
    api.use(policyRoutes(ctx));
    app.use("/api", api);

    app.use((_req, res) => {
        res.status(404).json({ error: "not found" });
    });
    app.use(errorHandler);

    const publish = () => ({ token: ctx.token, explorerUrl: ctx.explorerUrl, now: ctx.now() });
    ctx.agent.on("invoice", (invoice) => {
        ctx.hub.publish("invoice", invoiceView(invoice, ctx.store.alertForInvoice(invoice.id), publish()));
    });
    ctx.agent.on("alert", (alert) => {
        ctx.hub.publish("alert", alertView(alert, publish()));
    });

    return app;
}

export function listen(app: Express, port: number): Promise<Server> {
    return new Promise((resolve, reject) => {
        const server = app.listen(port, () => resolve(server));
        server.once("error", reject);
    });
}
