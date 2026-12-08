import { Router } from "express";
import { timelockRemaining } from "@vouch/payee-guard";
import { formatUnits } from "viem";
import { route, type ApiContext } from "../context.js";

export function payeeRoutes(ctx: ApiContext): Router {
    const router = Router();

    router.get(
        "/payees",
        route(async (_req, res) => {
            const block = await ctx.client.publicClient.getBlock();
            const now = block.timestamp;
            const vendors = await Promise.all(
                ctx.store.listVendors().map(async (vendor) => {
                    const chain = await ctx.client.getVendor(vendor.vendorId);
                    const limit = await ctx.client.effectiveLimit(vendor.vendorId);
                    return {
                        slug: vendor.slug,
                        vendorId: vendor.vendorId,
                        displayName: vendor.displayName,
                        domains: vendor.domains,
                        payee: chain.payee,
                        pendingPayee: chain.pendingPayee,
                        previousPayee: chain.previousPayee,
                        activatedAt: Number(chain.activatedAt),
                        pendingEligibleAt: Number(chain.pendingEligibleAt),
                        timelockRemaining: Number(timelockRemaining(chain, now)),
                        payeeVerified: chain.payeeVerified,
                        effectiveLimit: limit.toString(),
                        effectiveLimitDisplay: formatUnits(limit, ctx.token.decimals),
                    };
                }),
            );
            res.json({ chainTime: Number(now), vendors });
        }),
    );

    return router;
}
