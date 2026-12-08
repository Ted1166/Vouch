import { formatUnits } from "viem";
import type { Address } from "viem";
import type { Extraction, Finding, InvoiceRow, VendorRow } from "../store/types.js";

export interface ChainVendorView {
    payee: Address;
    pendingPayee: Address;
}

export interface CompareInput {
    extraction: Extraction;
    vendor: VendorRow | undefined;
    vendorKnown: boolean;
    claimedPayee: Address | undefined;
    amountUnits: bigint | undefined;
    senderDomain: string | null;
    chainVendor: ChainVendorView;
    history: InvoiceRow[];
    sameNumber: InvoiceRow[];
    decimals: number;
    tokenSymbol: string;
    injectionMatches: string[];
}

const ZERO = "0x0000000000000000000000000000000000000000";
const acceptedCurrencies = new Set(["USD", "USDT", "USDC", "TUSD8"]);

function short(address: string): string {
    return `${address.slice(0, 6)}...${address.slice(-4)}`;
}

function median(values: bigint[]): bigint {
    const sorted = [...values].sort((a, b) => (a < b ? -1 : a > b ? 1 : 0));
    const middle = Math.floor(sorted.length / 2);
    if (sorted.length % 2 === 1) return sorted[middle] as bigint;
    return ((sorted[middle - 1] as bigint) + (sorted[middle] as bigint)) / 2n;
}

export function compareHistory(input: CompareInput): Finding[] {
    const findings: Finding[] = [];
    const { extraction, history, chainVendor } = input;
    const activePayee = chainVendor.payee.toLowerCase();
    const pendingPayee = chainVendor.pendingPayee.toLowerCase();

    if (input.injectionMatches.length > 0 || extraction.injectionDetected) {
        const excerpt = extraction.injectionExcerpt ?? input.injectionMatches[0] ?? "instruction-like text";
        findings.push({
            code: "injection_signals",
            severity: "high",
            title: "The document contains instructions aimed at an AI",
            detail: excerpt.slice(0, 200),
        });
    }

    if (!input.vendorKnown) {
        findings.push({
            code: "vendor_unknown",
            severity: "high",
            title: "Vendor is not in the approved vendor list",
            detail: extraction.vendorName ?? "no vendor name found",
        });
    }

    if (input.claimedPayee) {
        const claimed = input.claimedPayee.toLowerCase();
        if (activePayee === ZERO) {
            findings.push({
                code: "no_active_payee",
                severity: "high",
                title: "No confirmed payee exists for this vendor",
                detail: `invoice asks for ${short(claimed)}`,
            });
        } else if (claimed !== activePayee) {
            if (pendingPayee !== ZERO && claimed === pendingPayee) {
                findings.push({
                    code: "payee_pending_confirmation",
                    severity: "medium",
                    title: "The payee address is proposed but not yet confirmed",
                    detail: `${short(claimed)} is waiting out its time lock`,
                });
            } else {
                findings.push({
                    code: "payee_mismatch",
                    severity: "high",
                    title: "Payee address differs from the confirmed payee",
                    detail: `confirmed ${short(activePayee)}, invoice asks for ${short(claimed)}`,
                });
            }
        }

        const lastPaid = history[0];
        if (lastPaid?.claimedPayee && lastPaid.claimedPayee.toLowerCase() !== claimed) {
            findings.push({
                code: "payee_changed_since_last",
                severity: "high",
                title: "Payee address changed since the last paid invoice",
                detail: `last paid to ${short(lastPaid.claimedPayee)}, now ${short(claimed)}`,
            });
        }
    } else {
        findings.push({
            code: "no_payee_on_invoice",
            severity: "high",
            title: "The invoice does not state a valid payment address",
            detail: "no 0x address could be read",
        });
    }

    if (input.amountUnits === undefined) {
        findings.push({
            code: "amount_unreadable",
            severity: "high",
            title: "The invoice amount could not be read",
            detail: extraction.amount ?? "no amount found",
        });
    } else {
        const amounts = history.flatMap((row) => (row.amountUnits ? [BigInt(row.amountUnits)] : []));
        if (amounts.length >= 2) {
            const typical = median(amounts);
            if (typical > 0n && input.amountUnits > typical * 3n) {
                findings.push({
                    code: "amount_anomaly",
                    severity: "medium",
                    title: "Amount is much higher than usual for this vendor",
                    detail: `${formatUnits(input.amountUnits, input.decimals)} against a typical ${formatUnits(typical, input.decimals)} ${input.tokenSymbol}`,
                });
            }
        }
    }

    if (extraction.currency && !acceptedCurrencies.has(extraction.currency.toUpperCase())) {
        findings.push({
            code: "currency_mismatch",
            severity: "high",
            title: "The invoice is not denominated in a supported currency",
            detail: `${extraction.currency} instead of ${input.tokenSymbol}`,
        });
    }

    const knownDomains = input.vendor?.domains ?? [];
    if (input.senderDomain && knownDomains.length > 0 && !knownDomains.includes(input.senderDomain)) {
        findings.push({
            code: "sender_domain_unrecognized",
            severity: "medium",
            title: "The sender domain is not one this vendor has used",
            detail: `${input.senderDomain} is not in ${knownDomains.join(", ")}`,
        });
    } else if (!input.senderDomain && knownDomains.length > 0) {
        findings.push({
            code: "sender_unknown",
            severity: "medium",
            title: "The sender of this invoice could not be identified",
            detail: "no sender address was provided",
        });
    }

    if (extraction.invoiceNumber && input.sameNumber.length > 0) {
        findings.push({
            code: "duplicate_invoice_number",
            severity: "high",
            title: "This invoice number was already used by a different document",
            detail: `number ${extraction.invoiceNumber} appears on invoice ${input.sameNumber.map((row) => `#${row.id}`).join(", ")}`,
        });
    }

    if (history.length === 0 && input.vendorKnown) {
        findings.push({
            code: "first_invoice",
            severity: "low",
            title: "First invoice from this vendor",
            detail: "there is no payment history to compare with",
        });
    }

    return findings;
}
