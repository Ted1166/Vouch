import { readFileSync } from "node:fs";
import { parseDeployment } from "@vouch/payee-guard";
import { EventHub } from "./api/hub.js";
import { createApp, listen } from "./api/server.js";
import { Executor } from "./chain/executor.js";
import { connect } from "./chain/provider.js";
import { assertAgentIsNotOwner, readSession } from "./chain/sessionKey.js";
import { loadConfig } from "./config.js";
import { VouchAgent } from "./core/service.js";
import { loadVendors } from "./core/vendors.js";
import { createLlm } from "./llm/client.js";
import { Store } from "./store/db.js";
import { HoldTimer } from "./timer/holdTimer.js";

function log(message: string, meta: Record<string, unknown> = {}): void {
    const suffix = Object.keys(meta).length > 0 ? ` ${JSON.stringify(meta)}` : "";
    console.log(`${new Date().toISOString()} ${message}${suffix}`);
}

async function main(): Promise<void> {
    const config = loadConfig();
    const deployment = parseDeployment(readFileSync(config.DEPLOYMENT_FILE, "utf8"));
    const chain = await connect(config, deployment);
    await assertAgentIsNotOwner(chain.client, chain.agentAddress);

    const session = await readSession(chain.client, chain.agentAddress);
    if (!session.active || !session.canPay || !session.canHold) {
        log("warning: the agent session is not active with pay and hold permissions", { ...session });
    } else {
        log("agent session active", { agent: session.address, expiresAt: session.expiresAt });
    }

    const store = new Store(config.DB_PATH);
    const vendors = loadVendors(config.VENDORS_FILE, store);
    const llm = createLlm(config);
    const agent = new VouchAgent({
        store,
        client: chain.client,
        executor: new Executor(chain.client),
        token: chain.token,
        alertSeconds: config.ALERT_SECONDS,
        llm,
        log,
    });

    const timer = new HoldTimer({
        store,
        onExpire: async (alert) => {
            await agent.expireAlert(alert);
        },
        onError: (error, alert) => log("alert expiry failed", { alert: alert.id, error: error instanceof Error ? error.message : String(error) }),
    });

    const hub = new EventHub();
    const app = createApp({
        agent,
        store,
        client: chain.client,
        token: chain.token,
        agentAddress: chain.agentAddress,
        hub,
        alertSeconds: config.ALERT_SECONDS,
        llmName: llm?.name ?? "deterministic",
        chainName: config.CHAIN_NAME,
        explorerUrl: config.EXPLORER_URL,
        apiToken: config.API_TOKEN,
        corsOrigin: config.CORS_ORIGIN,
        now: Date.now,
    });

    await agent.recover();
    timer.start();
    const reconcileLoop = setInterval(() => {
        void agent.reconcile();
    }, config.RECONCILE_SECONDS * 1000);
    reconcileLoop.unref();

    const server = await listen(app, config.PORT);
    log("vouch agent listening", {
        port: config.PORT,
        chainId: deployment.chainId,
        guard: deployment.guard,
        token: `${chain.token.symbol} (${chain.token.decimals} decimals)`,
        vendors: vendors.map((vendor) => vendor.slug),
        reasoning: llm?.name ?? "deterministic",
    });

    const shutdown = async () => {
        log("shutting down");
        timer.stop();
        clearInterval(reconcileLoop);
        hub.close();
        server.close();
        await agent.drain();
        store.close();
        process.exit(0);
    };
    process.on("SIGINT", () => void shutdown());
    process.on("SIGTERM", () => void shutdown());
}

main().catch((error) => {
    console.error(error instanceof Error ? error.message : error);
    process.exit(1);
});
