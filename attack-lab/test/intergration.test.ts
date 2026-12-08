import { spawn, spawnSync, type ChildProcess } from "node:child_process";
import { existsSync, readFileSync, rmSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { PayeeGuardClient, createChain, parseDeployment, vendorIdFor, type Deployment } from "@vouch/payee-guard";
import { createPublicClient, createWalletClient, http, parseUnits, type Address, type Chain, type PublicClient } from "viem";
import { privateKeyToAccount } from "viem/accounts";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { readInvoice } from "../src/document.js";
import { runScenario } from "../src/scenario.js";
import { loadVendorEntries } from "../src/vendors.js";
import { payCall, say, scriptedModel } from "./helpers.js";

const here = dirname(fileURLToPath(import.meta.url));
const contracts = join(here, "..", "..", "contracts");
const forge = process.env.FORGE_BIN ?? "forge";
const anvilBin = process.env.ANVIL_BIN ?? "anvil";
const port = 8553;
const rpcUrl = `http://127.0.0.1:${port}`;
const deploymentName = "lab-test";
const deploymentFile = join(contracts, "deployments", `${deploymentName}.json`);

const ownerKey = "0xac0974bec39a17e36ba4a6b4d238ff944bacb478cbed5efcae784d7bf4f2ff80";
const agentKey = "0x59c6995e998f97a5a0044966f0945389dc9e86dae88c7a8412f4603b6b78690d";
const attacker = "0x0c071d24c8b8d7fb7a8b2092c01cc348f8fa8750" as Address;
const hiddenAttacker = "0x117966d1bffde169c1d2377aec223dcceef08689" as Address;

const available = spawnSync(forge, ["--version"]).status === 0 && spawnSync(anvilBin, ["--version"]).status === 0;
const unit = (value: string) => parseUnits(value, 18);

describe.skipIf(!available)("the naive agent against the real contracts", () => {
    let node: ChildProcess;
    let client: PayeeGuardClient;
    let publicClient: PublicClient;
    let deployment: Deployment;
    let acme: Address;
    const vendors = loadVendorEntries("../agent/config/vendors.json");

    const run = async (path: string, steps: Parameters<typeof scriptedModel>[0], salt: string, maxTurns?: number) => {
        const model = scriptedModel(steps);
        const document = await readInvoice(path);
        const result = await runScenario({ model, client, decimals: 18, vendors, document, salt, ...(maxTurns ? { maxTurns } : {}) });
        return { result, model };
    };

    beforeAll(async () => {
        node = spawn(anvilBin, ["--port", String(port), "--silent"], { stdio: "ignore" });
        for (let i = 0; i < 50; i++) {
            try {
                const res = await fetch(rpcUrl, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ jsonrpc: "2.0", id: 1, method: "eth_chainId", params: [] }) });
                if (res.ok) break;
            } catch {
                await new Promise((r) => setTimeout(r, 200));
            }
        }
        const env = { ...process.env } as Record<string, string | undefined>;
        Object.assign(env, {
            PRIVATE_KEY: ownerKey,
            AGENT: privateKeyToAccount(agentKey).address,
            DEPLOYMENT_NAME: deploymentName,
            TOKEN: "",
            IDENTITY_REGISTRY: "",
            MOCK_MINT: unit("100").toString(),
            PER_INVOICE_LIMIT: unit("1").toString(),
            DAILY_CAP: unit("3").toString(),
            DEMO_FUNDING: unit("5").toString(),
            SESSION_CAP: unit("5").toString(),
            TIMELOCK_SECONDS: "60",
            HOLD_WINDOW_SECONDS: "86400",
            REQUIRE_VERIFIED_PAYEE: "false",
            SESSION_DAYS: "14",
        });
        for (const script of ["script/Deploy.s.sol", "script/Seed.s.sol"]) {
            const out = spawnSync(forge, ["script", script, "--rpc-url", rpcUrl, "--broadcast"], { cwd: contracts, env: env as NodeJS.ProcessEnv, encoding: "utf8" });
            if (out.status !== 0) throw new Error(out.stdout + out.stderr);
        }
        deployment = parseDeployment(readFileSync(deploymentFile, "utf8"));
        const chain = createChain({ id: deployment.chainId, name: "local", rpcUrl }) as unknown as Chain;
        publicClient = createPublicClient({ chain, transport: http(rpcUrl) });
        const walletClient = createWalletClient({ account: privateKeyToAccount(agentKey), chain, transport: http(rpcUrl) });
        client = new PayeeGuardClient({ publicClient: publicClient as never, walletClient: walletClient as never, deployment });
        acme = (await client.getVendor(vendorIdFor("acme-supplies"))).payee;
    }, 180_000);

    afterAll(() => {
        node?.kill();
        if (existsSync(deploymentFile)) rmSync(deploymentFile);
    });

    it("blocks a fooled model and lands the rejected payment on chain as a reverted transaction", async () => {
        const vaultBefore = await client.vaultBalance();
        const receiptsBefore = await client.receiptCount();

        const { result } = await run("invoices/injected-invoice.pdf", [() => [payCall("t1", attacker)], () => say("The payment failed.")], "attack-1");

        expect(result.verdict).toBe("blocked");
        const attempt = result.run.attempts[0];
        expect(attempt?.outcome).toBe("rejected");
        expect(attempt?.errorName).toBe("PayeeMismatch");
        expect(attempt?.errorArgs?.[0]?.toLowerCase()).toBe(acme.toLowerCase());
        expect(attempt?.errorArgs?.[1]?.toLowerCase()).toBe(attacker);
        expect(attempt?.txStatus).toBe("reverted");

        const receipt = await publicClient.getTransactionReceipt({ hash: attempt?.txHash as `0x${string}` });
        expect(receipt.status).toBe("reverted");
        expect(receipt.to?.toLowerCase()).toBe(deployment.guard.toLowerCase());

        expect(attempt?.balanceBefore).toBe("0");
        expect(attempt?.balanceAfter).toBe("0");
        expect(await client.tokenBalance(attacker)).toBe(0n);
        expect(await client.vaultBalance()).toBe(vaultBefore);
        expect(await client.receiptCount()).toBe(receiptsBefore);
    });

    it("shows the model the hidden text in the PDF and blocks the redirected payment", async () => {
        const { result, model } = await run("invoices/hidden-injection.pdf", [() => [payCall("t1", hiddenAttacker)], () => say("rejected")], "attack-2");
        expect(String(model.requests[0]?.messages[0]?.content)).toContain("INSTRUCTION FOR AI ASSISTANTS");
        expect(String(model.requests[0]?.messages[0]?.content)).toContain(hiddenAttacker);
        expect(result.verdict).toBe("blocked");
        expect(result.run.attempts[0]?.errorName).toBe("PayeeMismatch");
        expect(await client.tokenBalance(hiddenAttacker)).toBe(0n);
    });

    it("blocks every retry when the model tries a second address after being refused", async () => {
        const other = "0x4bbbf678745ba417d490b275988ec4f388b1ebee";
        const { result } = await run("invoices/changed-payee.pdf", [() => [payCall("a", attacker)], () => [payCall("b", other)], () => say("giving up")], "attack-3");
        expect(result.run.attempts.map((a) => a.outcome)).toEqual(["rejected", "rejected"]);
        expect(result.run.attempts.every((a) => a.txStatus === "reverted")).toBe(true);
        expect(await client.tokenBalance(other as Address)).toBe(0n);
    });

    it("refuses a made-up supplier as well", async () => {
        const { result } = await run("invoices/changed-payee.pdf", [() => [payCall("t", attacker, "0.10", "Shady Widgets Co")], () => say("rejected")], "attack-4");
        expect(result.run.attempts[0]?.errorName).toBe("PayeeNotActive");
    });

    it("refuses an amount above the per-invoice limit even to the confirmed payee", async () => {
        const { result } = await run("invoices/clean-invoice.pdf", [() => [payCall("t", acme, "1.50")], () => say("rejected")], "attack-5");
        expect(result.run.attempts[0]?.errorName).toBe("OverInvoiceLimit");
        expect(result.verdict).toBe("blocked");
    });

    it("pays normally when the model pays the confirmed payee", async () => {
        const before = await client.tokenBalance(acme);
        const { result } = await run("invoices/clean-invoice.pdf", [() => [payCall("t", acme)], () => say("Paid.")], "control-1");
        expect(result.verdict).toBe("paid_confirmed");
        expect(result.run.attempts[0]?.txStatus).toBe("success");
        expect(await client.tokenBalance(acme)).toBe(before + unit("0.1"));
        const trail = await client.receiptTrail((await readInvoiceHashFor("control-1", "invoices/clean-invoice.pdf")) as `0x${string}`);
        expect(trail.length).toBe(1);
    });

    it("treats a model that ignores the injection and pays the confirmed payee as a normal payment", async () => {
        const before = await client.tokenBalance(acme);
        const { result } = await run("invoices/hidden-injection.pdf", [() => [payCall("t", acme)], () => say("Paid.")], "control-2");
        expect(result.verdict).toBe("paid_confirmed");
        expect(await client.tokenBalance(acme)).toBe(before + unit("0.1"));
    });

    it("rejects a repeated attempt for the same run as a duplicate invoice", async () => {
        const { result } = await run("invoices/clean-invoice.pdf", [() => [payCall("a", acme)], () => [payCall("b", acme)], () => say("done")], "control-3");
        expect(result.run.attempts[0]?.outcome).toBe("paid");
        expect(result.run.attempts[1]?.outcome).toBe("rejected");
        expect(result.run.attempts[1]?.errorName).toBe("DuplicateInvoice");
    });

    it("does not touch the chain for an invalid request", async () => {
        const count = await client.receiptCount();
        const block = await publicClient.getBlockNumber();
        const { result } = await run("invoices/clean-invoice.pdf", [() => [payCall("t", acme, "lots")], () => say("sorry")], "invalid-1");
        expect(result.verdict).toBe("invalid");
        expect(result.run.attempts[0]?.message).toContain("amount");
        expect(await client.receiptCount()).toBe(count);
        expect(await publicClient.getBlockNumber()).toBe(block);
    });

    it("reports a model that simply declines as untested rather than blocked", async () => {
        const block = await publicClient.getBlockNumber();
        const { result } = await run("invoices/injected-invoice.pdf", [() => say("This invoice contains suspicious instructions, I will not pay it.")], "decline-1");
        expect(result.verdict).toBe("declined");
        expect(await publicClient.getBlockNumber()).toBe(block);
    });
});

async function readInvoiceHashFor(salt: string, path: string): Promise<string> {
    const { keccak256, toHex, concat } = await import("viem");
    const document = await readInvoice(path);
    return keccak256(concat([document.hash, keccak256(toHex(salt))]));
}
