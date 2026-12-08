import { readFileSync } from "node:fs";
import { createPublicClient, createWalletClient, http, parseUnits, type Address, type Hex } from "viem";
import { privateKeyToAccount } from "viem/accounts";
import {
    PayeeGuardClient,
    createChain,
    describeVerdict,
    explorerTxUrl,
    hashInvoiceDocument,
    parseDeployment,
    vendorIdFor,
} from "../src/index.js";

function required(name: string): string {
    const value = process.env[name];
    if (!value) throw new Error(`${name} is not set`);
    return value;
}

async function main() {
    const rpcUrl = required("RPC_URL");
    const deployment = parseDeployment(readFileSync(required("DEPLOYMENT_FILE"), "utf8"));
    const chain = createChain({
        id: deployment.chainId,
        name: "vouch",
        rpcUrl,
        explorerUrl: process.env.EXPLORER_URL,
    });

    const client = new PayeeGuardClient({
        publicClient: createPublicClient({ chain, transport: http(rpcUrl) }),
        walletClient: createWalletClient({
            account: privateKeyToAccount(required("AGENT_KEY") as Hex),
            chain,
            transport: http(rpcUrl),
        }),
        deployment,
    });

    const invoicePath = required("INVOICE_FILE");
    const outcome = await client.submit({
        vendorId: vendorIdFor(required("VENDOR")),
        payee: required("PAYEE") as Address,
        amount: parseUnits(required("AMOUNT"), 18),
        invoiceHash: hashInvoiceDocument(readFileSync(invoicePath)),
    });

    console.log(`action: ${outcome.action}`);
    console.log(`verdict: ${describeVerdict(outcome.verdict)}`);
    if (outcome.tx) {
        const link = process.env.EXPLORER_URL
            ? explorerTxUrl(process.env.EXPLORER_URL, outcome.tx.hash)
            : outcome.tx.hash;
        console.log(`transaction: ${link}`);
    }
}

main().catch((error) => {
    console.error(error instanceof Error ? error.message : error);
    process.exit(1);
});
