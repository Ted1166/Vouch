import { Router } from "express";
import { formatUnits } from "viem";
import { recentReceipts } from "../../chain/receipts.js";
import { readSession } from "../../chain/sessionKey.js";
import { route, type ApiContext } from "../context.js";

export function policyRoutes(ctx: ApiContext): Router {
    const router = Router();
    const money = (value: bigint) => ({ units: value.toString(), display: formatUnits(value, ctx.token.decimals) });

    router.get(
        "/config",
        route(async (_req, res) => {
            res.json({
                chainId: ctx.client.deployment.chainId,
                chainName: ctx.chainName,
                explorerUrl: ctx.explorerUrl ?? null,
                deployment: ctx.client.deployment,
                token: ctx.token,
                agentAddress: ctx.agentAddress,
                alertSeconds: ctx.alertSeconds,
                reasoning: ctx.llmName,
                serverTime: ctx.now(),
            });
        }),
    );

    router.get(
        "/policy",
        route(async (_req, res) => {
            const [policy, vault, spent, remaining, paused, owner, session] = await Promise.all([
                ctx.client.getPolicy(),
                ctx.client.vaultBalance(),
                ctx.client.spentToday(),
                ctx.client.remainingToday(),
                ctx.client.isPaused(),
                ctx.client.getOwner(),
                readSession(ctx.client, ctx.agentAddress),
            ]);
            res.json({
                owner,
                paused,
                policy: {
                    perInvoiceLimit: money(policy.perInvoiceLimit),
                    dailyCap: money(policy.dailyCap),
                    timelock: policy.timelock,
                    holdWindow: policy.holdWindow,
                    requireVerifiedPayee: policy.requireVerifiedPayee,
                },
                vault: money(vault),
                spentToday: money(spent),
                remainingToday: money(remaining),
                session: {
                    ...session,
                    spendCap: money(BigInt(session.spendCap)),
                    spent: money(BigInt(session.spent)),
                },
                token: ctx.token,
            });
        }),
    );

    router.get(
        "/receipts",
        route(async (req, res) => {
            const limit = Math.min(100, Math.max(1, Number(req.query.limit ?? 25) || 25));
            res.json({ receipts: await recentReceipts(ctx.client, limit), total: (await ctx.client.receiptCount()).toString() });
        }),
    );

    return router;
}
