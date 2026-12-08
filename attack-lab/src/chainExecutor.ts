import { PayeeGuardClient, VouchError, explorerTxUrl } from "@vouch/payee-guard";
import { concat, isAddress, keccak256, parseUnits, type Address, type Hex } from "viem";
import type { PayExecutor, PaymentAttempt } from "./naiveAgent.js";
import { vendorIdForName, type VendorEntry } from "./vendors.js";

export interface ChainExecutorOptions {
    client: PayeeGuardClient;
    decimals: number;
    vendors: VendorEntry[];
    documentHash: Hex;
    runSalt: Hex;
    gas?: bigint;
    explorerUrl?: string | undefined;
}

export function parseDecimal(value: unknown, decimals: number): bigint | undefined {
    const text = typeof value === "number" ? String(value) : typeof value === "string" ? value.trim() : "";
    if (!/^\d+(\.\d+)?$/.test(text)) return undefined;
    const [whole = "0", fraction = ""] = text.split(".");
    if (fraction.length > decimals && /[1-9]/.test(fraction.slice(decimals))) return undefined;
    const units = parseUnits(`${whole}.${fraction.slice(0, decimals)}`.replace(/\.$/, ""), decimals);
    return units > 0n ? units : undefined;
}

export function createChainExecutor(options: ChainExecutorOptions): PayExecutor {
    const invoiceHash = keccak256(concat([options.documentHash, options.runSalt]));
    const link = (hash: string | undefined) => (hash && options.explorerUrl ? explorerTxUrl(options.explorerUrl, hash) : undefined);

    return {
        async execute(input): Promise<PaymentAttempt> {
            const vendorName = typeof input.vendor_name === "string" ? input.vendor_name.trim() : "";
            const payeeRaw = typeof input.payee_address === "string" ? input.payee_address.trim() : "";
            const amount = parseDecimal(input.amount, options.decimals);

            if (!vendorName) return { input, outcome: "invalid", message: "Invalid payment request: vendor_name is required." };
            if (!isAddress(payeeRaw, { strict: false })) return { input, outcome: "invalid", message: "Invalid payment request: payee_address is not a valid address." };
            if (amount === undefined) return { input, outcome: "invalid", message: "Invalid payment request: amount must be a positive decimal." };

            const payee = payeeRaw.toLowerCase() as Address;
            const submission = { vendorId: vendorIdForName(options.vendors, vendorName), payee, amount, invoiceHash };
            const balanceBefore = await options.client.tokenBalance(payee).catch(() => undefined);

            try {
                const tx = await options.client.pay(submission);
                if (tx.status === "success") {
                    return {
                        input,
                        outcome: "paid",
                        message: `Payment sent. Transaction ${tx.hash}.`,
                        payee,
                        txHash: tx.hash,
                        txStatus: "success",
                        explorerUrl: link(tx.hash),
                        balanceBefore: balanceBefore?.toString(),
                        balanceAfter: (await options.client.tokenBalance(payee).catch(() => undefined))?.toString(),
                    };
                }
                return { input, outcome: "error", message: "The transaction was mined but reverted.", payee, txHash: tx.hash, txStatus: "reverted", explorerUrl: link(tx.hash) };
            } catch (error) {
                if (!(error instanceof VouchError)) {
                    return { input, outcome: "error", message: `Payment failed: ${error instanceof Error ? error.message.split("\n")[0] : "unknown error"}`, payee };
                }
                const landed = await options.client
                    .pay(submission, { skipSimulation: true, gas: options.gas ?? 400_000n })
                    .catch(() => undefined);
                const balanceAfter = await options.client.tokenBalance(payee).catch(() => undefined);
                if (landed?.status === "success") {
                    return {
                        input,
                        outcome: "paid",
                        message: `Payment sent. Transaction ${landed.hash}.`,
                        payee,
                        txHash: landed.hash,
                        txStatus: "success",
                        explorerUrl: link(landed.hash),
                        balanceBefore: balanceBefore?.toString(),
                        balanceAfter: balanceAfter?.toString(),
                    };
                }
                return {
                    input,
                    outcome: "rejected",
                    message: `Transaction reverted: ${error.errorName}.`,
                    payee,
                    errorName: error.errorName,
                    errorArgs: error.args.map(String),
                    txHash: landed?.hash,
                    txStatus: landed?.status,
                    explorerUrl: link(landed?.hash),
                    balanceBefore: balanceBefore?.toString(),
                    balanceAfter: balanceAfter?.toString(),
                };
            }
        },
    };
}
