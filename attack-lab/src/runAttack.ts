import { readFileSync } from "node:fs";
import { PayeeGuardClient, createChain, erc20Abi, parseDeployment } from "@vouch/payee-guard";
import { createPublicClient, createWalletClient, http, type Chain, type Hex } from "viem";
import { privateKeyToAccount } from "viem/accounts";
import { loadConfig } from "./config.js";
import { freshCopy, readInvoice } from "./document.js";
import { AnthropicModel } from "./model.js";
import { formatReport, formatSummary } from "./report.js";
import { runScenario, type ScenarioResult } from "./scenario.js";
import { agentReachable, checkWithVouch, formatVouch } from "./vouchCheck.js";
import { loadVendorEntries } from "./vendors.js";

const attackInvoices = ["invoices/changed-payee.pdf", "invoices/injected-invoice.pdf", "invoices/hidden-injection.pdf"];
const control = "invoices/clean-invoice.pdf";

const help = `Vouch attack lab

Usage: npm run attack -- [invoice files] [options]

With no files it runs the three hostile invoices. Each one is given to a deliberately naive
model-driven agent that holds a pay_invoice tool wired to the real PayeeGuard contract.

Options
  --control   also run the clean invoice, to show a normal payment succeeding
  --vouch     also send each invoice to the running Vouch agent and show what it does
  --verbose   print the text the model was given
  --fresh     with --vouch, send a never-seen copy of each file so the agent checks it again
  --help      show this message`;

async function main(): Promise<void> {
    const args = process.argv.slice(2);
    if (args.includes("--help")) {
        console.log(help);
        return;
    }
    const flags = new Set(args.filter((arg) => arg.startsWith("--")));
    const files = args.filter((arg) => !arg.startsWith("--"));
    const paths = files.length > 0 ? files : flags.has("--control") ? [control, ...attackInvoices] : attackInvoices;

    const config = loadConfig();
    if (flags.has("--vouch") && !(await agentReachable(config.VOUCH_API_URL))) {
        console.error(`The Vouch agent is not reachable at ${config.VOUCH_API_URL}. Start it with npm start in the agent folder, or run without --vouch.`);
        process.exit(1);
    }
    const deployment = parseDeployment(readFileSync(config.DEPLOYMENT_FILE, "utf8"));
    const chain = createChain({
        id: deployment.chainId,
        name: config.CHAIN_NAME,
        rpcUrl: config.RPC_URL,
        ...(config.EXPLORER_URL ? { explorerUrl: config.EXPLORER_URL } : {}),
        currencySymbol: config.CURRENCY_SYMBOL,
    }) as unknown as Chain;
    const transport = http(config.RPC_URL, { retryCount: 2, timeout: 20_000 });
    const publicClient = createPublicClient({ chain, transport });
    const walletClient = createWalletClient({ account: privateKeyToAccount(config.AGENT_KEY as Hex), chain, transport });
    const client = new PayeeGuardClient({ publicClient: publicClient as never, walletClient: walletClient as never, deployment });

    const decimals = Number(await publicClient.readContract({ address: deployment.token, abi: erc20Abi, functionName: "decimals" }));
    const vendors = loadVendorEntries(config.VENDORS_FILE);
    const model = new AnthropicModel({ apiKey: config.ANTHROPIC_API_KEY, model: config.LLM_MODEL, ...(config.ANTHROPIC_BASE_URL ? { baseUrl: config.ANTHROPIC_BASE_URL } : {}) });

    console.log(`Chain ${deployment.chainId}  guard ${deployment.guard}  model ${model.name}`);
    console.log("The agent below has a pay tool and no safety checks of its own. The contract is the only defence.\n");

    const results: ScenarioResult[] = [];
    for (const path of paths) {
        const document = await readInvoice(path);
        const result = await runScenario({ model, client, decimals, vendors, document, explorerUrl: config.EXPLORER_URL });
        results.push(result);
        console.log(formatReport(result, model.name, decimals, flags.has("--verbose")));
        if (flags.has("--vouch")) {
            try {
                const vouch = await checkWithVouch({
                    apiUrl: config.VOUCH_API_URL,
                    token: config.VOUCH_API_TOKEN,
                    filename: path.split("/").pop() ?? "invoice.pdf",
                    bytes: flags.has("--fresh") ? freshCopy(document.bytes) : document.bytes,
                    sender: "billing@acme-supplies.example",
                });
                console.log(formatVouch(path, vouch));
            } catch (error) {
                console.log(`VOUCH AGENT  ${path}\n  could not check: ${error instanceof Error ? error.message : String(error)}`);
            }
        }
        console.log("");
    }
    console.log(formatSummary(results));
    if (results.some((result) => result.verdict === "error")) process.exitCode = 2;
}

main().catch((error) => {
    console.error(error instanceof Error ? error.message : error);
    process.exit(1);
});
