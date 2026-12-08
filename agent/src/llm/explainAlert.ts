import type { Finding } from "../store/types.js";
import { topSeverity } from "../policy/decisions.js";
import type { LlmClient } from "./client.js";
import { loadPrompt } from "./extractInvoice.js";

export interface AlertContext {
    invoiceNumber: string | null;
    vendorName: string | null;
    amountText: string | null;
    tokenSymbol: string;
    findings: Finding[];
    verdictLabel: string;
    seconds: number;
}

export function sanitizeText(text: string, max = 400): string {
    return text
        .replace(/[\u0000-\u001f\u007f]/g, " ")
        .replace(/[`<>]/g, "")
        .replace(/\s+/g, " ")
        .trim()
        .slice(0, max);
}

export function templateAlert(context: AlertContext): string {
    const lead = [...context.findings].sort((a, b) => (a.severity === b.severity ? 0 : a.severity === "high" ? -1 : 1))[0];
    const subject = `Invoice ${context.invoiceNumber ? `#${context.invoiceNumber} ` : ""}from ${context.vendorName ?? "an unknown vendor"}`;
    const amount = context.amountText ? ` for ${context.amountText} ${context.tokenSymbol}` : "";
    const problem = lead ? `${lead.title}. ${lead.detail}.` : context.verdictLabel + ".";
    return sanitizeText(`${subject}${amount}: ${problem} Pay, hold or dispute? ${context.seconds}s.`, 600);
}

export async function explainAlert(context: AlertContext, llm?: LlmClient): Promise<string> {
    const fallback = templateAlert(context);
    if (!llm) return fallback;
    try {
        const facts = {
            invoiceNumber: context.invoiceNumber,
            vendor: context.vendorName,
            amount: context.amountText,
            token: context.tokenSymbol,
            severity: topSeverity(context.findings),
            contractCheck: context.verdictLabel,
            findings: context.findings.map((finding) => ({ severity: finding.severity, title: finding.title, detail: sanitizeText(finding.detail, 160) })),
        };
        const output = await llm.complete({ system: loadPrompt("explain.md"), user: JSON.stringify(facts), maxTokens: 250 });
        const text = sanitizeText(output, 420);
        if (text.length < 20) return fallback;
        return `${text} (${context.seconds}s)`;
    } catch {
        return fallback;
    }
}
