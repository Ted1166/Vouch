import { PayeeGuardClient, Verdict, describeVerdict } from "@vouch/payee-guard";
import type { Address, Hex } from "viem";

export interface PreflightInput {
    vendorId: Hex;
    payee: Address;
    amount: bigint;
    invoiceHash: Hex;
}

export async function onChainVerdict(client: PayeeGuardClient, input: PreflightInput): Promise<Verdict> {
    return client.preflight(input.vendorId, input.payee, input.amount, input.invoiceHash);
}

export async function localVerdict(client: PayeeGuardClient, input: PreflightInput): Promise<Verdict> {
    return client.evaluateLocally(input.vendorId, input.payee, input.amount, input.invoiceHash);
}

export function verdictLabel(verdict: number | null): string {
    return verdict === null ? "not evaluated" : describeVerdict(verdict as Verdict);
}
