import { spawn, spawnSync, type ChildProcess } from "node:child_process";
import { existsSync, readFileSync, rmSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { createPublicClient, createTestClient, createWalletClient, http, parseUnits, type Address } from "viem";
import { privateKeyToAccount } from "viem/accounts";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import {
    Decision,
    HoldReason,
    PERMISSION_HOLD,
    PERMISSION_PAY,
    PaymentStatus,
    PayeeGuardClient,
    Verdict,
    VouchError,
    createChain,
    hashInvoiceDocument,
    parseDeployment,
    vendorIdFor,
} from "../src/index.js";

const here = dirname(fileURLToPath(import.meta.url));
const contracts = join(here, "..", "..", "contracts");
const forge = process.env.FORGE_BIN ?? "forge";
const anvilBin = process.env.ANVIL_BIN ?? "anvil";
const port = 8547;
const rpcUrl = `http://127.0.0.1:${port}`;
const deploymentName = "sdk-test";
const deploymentFile = join(contracts, "deployments", `${deploymentName}.json`);

const ownerKey = "0xac0974bec39a17e36ba4a6b4d238ff944bacb478cbed5efcae784d7bf4f2ff80";
const agentKey = "0x59c6995e998f97a5a0044966f0945389dc9e86dae88c7a8412f4603b6b78690d";
const attacker = "0x000000000000000000000000000000000000dead" as Address;
const newAcmeAddress = "0x00000000000000000000000000000000000a11ce" as Address;

const available = spawnSync(forge, ["--version"]).status === 0 && spawnSync(anvilBin, ["--version"]).status === 0;

const ACME = vendorIdFor("acme-supplies");
const unit = (value: string) => parseUnits(value, 18);

describe.skipIf(!available)("PayeeGuardClient against a local chain", () => {
    let node: ChildProcess;
    let owner: PayeeGuardClient;
    let agent: PayeeGuardClient;
    let testClient: ReturnType<typeof createTestClient>;
    let acmePayee: Address;

    beforeAll(async () => {
        node = spawn(anvilBin, ["--port", String(port), "--silent"], { stdio: "ignore" });
        for (let i = 0; i < 50; i++) {
            try {
                const res = await fetch(rpcUrl, {
                    method: "POST",
                    headers: { "content-type": "application/json" },
                    body: JSON.stringify({ jsonrpc: "2.0", id: 1, method: "eth_chainId", params: [] }),
                });
                if (res.ok) break;
            } catch {
                await new Promise((r) => setTimeout(r, 200));
            }
        }

        const env = {
            ...process.env,
            PRIVATE_KEY: ownerKey,
            AGENT: privateKeyToAccount(agentKey).address,
            DEPLOYMENT_NAME: deploymentName,
        };
        for (const script of ["script/Deploy.s.sol", "script/Seed.s.sol"]) {
            const run = spawnSync(forge, ["script", script, "--rpc-url", rpcUrl, "--broadcast"], {
                cwd: contracts,
                env,
                encoding: "utf8",
            });
            if (run.status !== 0) throw new Error(run.stdout + run.stderr);
        }

        const deployment = parseDeployment(readFileSync(deploymentFile, "utf8"));
        const chain = createChain({ id: deployment.chainId, name: "local", rpcUrl });
        const publicClient = createPublicClient({ chain, transport: http(rpcUrl) });
        testClient = createTestClient({ chain, mode: "anvil", transport: http(rpcUrl) });

        owner = new PayeeGuardClient({
            publicClient,
            walletClient: createWalletClient({ account: privateKeyToAccount(ownerKey), chain, transport: http(rpcUrl) }),
            deployment,
        });
        agent = new PayeeGuardClient({
            publicClient,
            walletClient: createWalletClient({ account: privateKeyToAccount(agentKey), chain, transport: http(rpcUrl) }),
            deployment,
        });
        acmePayee = (await owner.getVendor(ACME)).payee;
    }, 120_000);

    afterAll(() => {
        node?.kill();
        if (existsSync(deploymentFile)) rmSync(deploymentFile);
    });

    it("reads the seeded state", async () => {
        const policy = await owner.getPolicy();
        expect(policy.perInvoiceLimit).toBe(unit("1000"));
        expect(policy.timelock).toBe(60);
        expect(await owner.vaultBalance()).toBe(unit("10000"));
        expect(await owner.isSessionActive(agent.account as Address)).toBe(true);
        expect(acmePayee).not.toBe("0x0000000000000000000000000000000000000000");
    });

    it("pays a confirmed payee and records a receipt", async () => {
        const doc = hashInvoiceDocument("invoice-clean-001");
        const outcome = await agent.submit({ vendorId: ACME, payee: acmePayee, amount: unit("250"), invoiceHash: doc });
        expect(outcome.action).toBe("paid");
        expect(outcome.tx?.status).toBe("success");
        expect(await owner.tokenBalance(acmePayee)).toBe(unit("250"));

        const verification = await owner.verifyInvoiceDocument(doc);
        expect(verification.known).toBe(true);
        expect(verification.latest?.decision).toBe(Decision.Paid);
        expect(verification.latest?.actor).toBe(agent.account);
    });

    it("surfaces the on-chain reason when the agent is told to pay a new address", async () => {
        const doc = hashInvoiceDocument("invoice-injected-212");
        await expect(
            agent.pay({ vendorId: ACME, payee: attacker, amount: unit("900"), invoiceHash: doc }),
        ).rejects.toMatchObject({ errorName: "PayeeMismatch" });
    });

    it("lands the rejected payment on chain as a reverted transaction", async () => {
        const doc = hashInvoiceDocument("invoice-injected-213");
        const tx = await agent.pay(
            { vendorId: ACME, payee: attacker, amount: unit("900"), invoiceHash: doc },
            { skipSimulation: true, gas: 400_000n },
        );
        expect(tx.status).toBe("reverted");
        expect(await owner.tokenBalance(attacker)).toBe(0n);
        expect((await owner.getPayment(doc)).status).toBe(PaymentStatus.None);
    });

    it("holds an invoice with a changed payee instead of paying it", async () => {
        const doc = hashInvoiceDocument("invoice-changed-payee-214");
        const outcome = await agent.submit({ vendorId: ACME, payee: newAcmeAddress, amount: unit("400"), invoiceHash: doc });
        expect(outcome.action).toBe("held");
        expect(outcome.verdict).toBe(Verdict.PayeeMismatch);
        expect(outcome.reason).toBe(HoldReason.PayeeChanged);
        const payment = await owner.getPayment(doc);
        expect(payment.status).toBe(PaymentStatus.Held);
        expect(await owner.tokenBalance(newAcmeAddress)).toBe(0n);
    });

    it("lets a flagged invoice be held even when the contract would approve it", async () => {
        const doc = hashInvoiceDocument("invoice-flagged-215");
        const outcome = await agent.submit({
            vendorId: ACME,
            payee: acmePayee,
            amount: unit("100"),
            invoiceHash: doc,
            flagged: true,
        });
        expect(outcome.action).toBe("held");
        expect(outcome.reason).toBe(HoldReason.Flagged);
    });

    it("skips duplicates", async () => {
        const doc = hashInvoiceDocument("invoice-clean-001");
        const outcome = await agent.submit({ vendorId: ACME, payee: acmePayee, amount: unit("250"), invoiceHash: doc });
        expect(outcome.action).toBe("skipped");
        expect(outcome.verdict).toBe(Verdict.DuplicateInvoice);
    });

    it("matches local evaluation with the contract preflight", async () => {
        const doc = hashInvoiceDocument("invoice-preflight-216");
        for (const [payee, amount] of [
            [acmePayee, unit("10")],
            [attacker, unit("10")],
            [acmePayee, unit("5000")],
        ] as const) {
            const local = await owner.evaluateLocally(ACME, payee, amount, doc);
            const chain = await owner.preflight(ACME, payee, amount, doc);
            expect(local).toBe(chain);
        }
    });

    it("confirms the new payee after the timelock and releases the held payment", async () => {
        const doc = hashInvoiceDocument("invoice-changed-payee-214");
        await owner.proposePayee(ACME, newAcmeAddress);
        await expect(owner.confirmPayee(ACME)).rejects.toMatchObject({ errorName: "TimelockActive" });

        await testClient.increaseTime({ seconds: 61 });
        await testClient.mine({ blocks: 1 });

        await owner.confirmPayee(ACME);
        const released = await owner.releaseHold(doc);
        expect(released.status).toBe("success");
        expect(await owner.tokenBalance(newAcmeAddress)).toBe(unit("400"));

        const trail = await owner.receiptTrail(doc);
        expect(trail.map((r) => r.decision)).toEqual([Decision.Held, Decision.Released]);
    });

    it("disputes a held payment", async () => {
        const doc = hashInvoiceDocument("invoice-dispute-217");
        await agent.submit({ vendorId: ACME, payee: attacker, amount: unit("50"), invoiceHash: doc });
        await owner.disputeHold(doc);
        expect((await owner.getPayment(doc)).status).toBe(PaymentStatus.Disputed);
    });

    it("stops an agent whose session is revoked", async () => {
        const key = agent.account as Address;
        await owner.revokeSession(key);
        expect(await owner.isSessionActive(key)).toBe(false);
        const doc = hashInvoiceDocument("invoice-after-revoke-218");
        const error = await agent
            .pay({ vendorId: ACME, payee: newAcmeAddress, amount: unit("1"), invoiceHash: doc })
            .catch((e: unknown) => e);
        expect(error).toBeInstanceOf(VouchError);
        expect((error as VouchError).errorName).toBe("SessionRevokedError");
    });

    it("pages receipts and decodes guard logs", async () => {
        const all = await owner.getAllReceipts(3n);
        expect(BigInt(all.length)).toBe(await owner.receiptCount());
        expect(all[0]?.id).toBe(0n);

        await owner.grantSession(
            agent.account as Address,
            BigInt(Math.floor(Date.now() / 1000) + 10 * 86_400),
            PERMISSION_PAY | PERMISSION_HOLD,
            unit("5000"),
        );
        const doc = hashInvoiceDocument("invoice-logs-219");
        const outcome = await agent.submit({ vendorId: ACME, payee: newAcmeAddress, amount: unit("5"), invoiceHash: doc });
        expect(outcome.action).toBe("paid");
        const events = agent.decodeGuardLogs(outcome.tx as NonNullable<typeof outcome.tx>);
        expect(events.map((e) => e.eventName)).toContain("PaymentExecuted");
    });
});

