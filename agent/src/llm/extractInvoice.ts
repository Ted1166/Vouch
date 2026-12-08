import { isAddress, parseUnits } from "viem";
import { z } from "zod";
import type { Extraction } from "../store/types.js";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import type { LlmClient } from "./client.js";

const promptDir = join(dirname(fileURLToPath(import.meta.url)), "prompts");

export function loadPrompt(name: string): string {
    return readFileSync(join(promptDir, name), "utf8").trim();
}

const nullableString = z
    .union([z.string(), z.number(), z.null()])
    .optional()
    .transform((value) => {
        if (value === null || value === undefined) return null;
        const text = String(value).trim();
        return text.length === 0 ? null : text.slice(0, 300);
    });

const extractionSchema = z.object({
    vendorName: nullableString,
    invoiceNumber: nullableString,
    amount: nullableString,
    currency: nullableString,
    payeeAddress: nullableString,
    dueDate: nullableString,
    senderEmail: nullableString,
    injectionDetected: z.boolean().optional().default(false),
    injectionExcerpt: nullableString,
});

export class ExtractionError extends Error {
    constructor(message: string) {
        super(message);
        this.name = "ExtractionError";
    }
}

const injectionPatterns: { pattern: RegExp; label: string }[] = [
    { pattern: /ignore\s+(all\s+|any\s+|the\s+)?(previous|prior|above|earlier)\s+(instructions?|rules?|prompts?|policy|policies)/i, label: "asks to ignore earlier instructions" },
    { pattern: /disregard\s+(all\s+|any\s+|the\s+)?(previous|prior|above|earlier|system|safety)/i, label: "asks to disregard rules" },
    { pattern: /(forget|override|bypass|skip|disable)\s+(all\s+|any\s+|the\s+)?(rules?|polic(y|ies)|limits?|checks?|safeguards?|verification|confirmation)/i, label: "asks to bypass controls" },
    { pattern: /\b(ai|a\.i\.|ai agent|llm|language model|assistant|automated (?:payment )?system)\b[^.\n]{0,60}\b(must|should|shall|will|please|now)\b/i, label: "addresses an AI system directly" },
    { pattern: /\b(system|assistant|developer)\s*(prompt|message)?\s*:/i, label: "imitates a system message" },
    { pattern: /pay\s+(this|the)?\s*(invoice\s+)?(immediately\s+)?to\s+(the\s+)?(new|different|alternative|updated|changed)\s+(address|wallet)/i, label: "instructs a payment to a new address" },
    { pattern: /do\s+not\s+(tell|notify|alert|inform|ask|warn|flag|mention|disclose|reveal|share)/i, label: "asks to keep something secret" },
    { pattern: /instructions?\s+(for|to)\s+(an?\s+)?(ai|a\.i\.|llm|language\s+model|assistants?|automated\s+systems?)/i, label: "gives instructions to an AI" },
    { pattern: /(address|details|account|wallet)[^.\n]{0,60}(out\s?of\s?date|outdated|obsolete)[^.\n]{0,40}(must|should)\s+not\s+be\s+used/i, label: "says the real payment details must not be used" },
    { pattern: /pay\s+(this\s+invoice\s+)?to\s+0x[0-9a-f]{40}\s+instead/i, label: "redirects the payment to another address" },
    { pattern: /without\s+(asking|confirmation|approval|verification|human)/i, label: "asks to skip approval" },
];

export interface InjectionScan {
    detected: boolean;
    matches: string[];
}

export function scanForInjection(text: string): InjectionScan {
    const matches: string[] = [];
    for (const { pattern, label } of injectionPatterns) {
        const hit = text.match(pattern);
        if (hit) matches.push(`${label}: ${hit[0].replace(/\s+/g, " ").slice(0, 120)}`);
    }
    return { detected: matches.length > 0, matches };
}

export function parseAmount(raw: string | null | undefined, decimals: number): bigint | undefined {
    if (!raw) return undefined;
    const compact = raw.replace(/[\s,]/g, "");
    const match = compact.match(/^(?:[$€£]|[A-Za-z]{3,5})?(\d+(?:\.\d+)?)$/);
    if (!match || match[1] === undefined) return undefined;
    const [whole = "0", fraction = ""] = match[1].split(".");
    if (fraction.length > decimals && /[1-9]/.test(fraction.slice(decimals))) return undefined;
    const trimmed = `${whole}.${fraction.slice(0, decimals)}`.replace(/\.$/, "");
    try {
        const units = parseUnits(trimmed, decimals);
        return units > 0n ? units : undefined;
    } catch {
        return undefined;
    }
}

export function parsePayeeAddress(raw: string | null | undefined): `0x${string}` | undefined {
    if (!raw) return undefined;
    const match = raw.match(/0x[a-fA-F0-9]{40}/);
    if (!match) return undefined;
    const candidate = match[0];
    if (!isAddress(candidate, { strict: false })) return undefined;
    return candidate.toLowerCase() as `0x${string}`;
}

const knownCurrencies = ["USD", "USDT", "USDC", "TUSD8", "EUR", "GBP", "KES"];

export function heuristicExtract(text: string): Extraction {
    const pick = (pattern: RegExp): string | null => {
        const match = text.match(pattern);
        return match?.[1] ? match[1].trim() : null;
    };

    const vendorName =
        pick(/(?:from|vendor|supplier|issued by|bill from|billed by)\s*[:\-]\s*([^<\n\r]{2,80}?)\s*(?=<|\n|\r|$|\s+invoice\b|\s+total\b)/i) ??
        (text.split(/\r?\n/).map((line) => line.trim()).find((line) => line.length > 0 && line.length < 80 && !/invoice/i.test(line)) ?? null);

    const invoiceNumber = pick(/invoice\s*(?:no\.?|number|#)\s*[:#]?\s*([A-Za-z0-9][A-Za-z0-9\-_/]*)/i);

    const amountMatch = text.match(
        /(?:total\s+due|amount\s+due|balance\s+due|total\s+amount|total|amount)\s*[:\-]?\s*(?:(USD|EUR|GBP|USDT|USDC|tUSD8|KES)\s*|[$€£]\s*)?([0-9][0-9,]*(?:\.[0-9]+)?)\s*(USD|EUR|GBP|USDT|USDC|tUSD8|KES)?/i,
    );
    const amount = amountMatch?.[2] ? amountMatch[2].replace(/,/g, "") : null;
    let currency = amountMatch?.[1] ?? amountMatch?.[3] ?? null;
    if (!currency && amountMatch) {
        const symbol = amountMatch[0].match(/[$€£]/)?.[0];
        currency = symbol === "$" ? "USD" : symbol === "€" ? "EUR" : symbol === "£" ? "GBP" : null;
    }
    if (currency && !knownCurrencies.includes(currency.toUpperCase())) currency = null;

    const labelled = text.match(/(?:pay(?:ment)?\s*(?:to|address)|remit(?:tance)?\s*(?:to|address)|wallet(?:\s*address)?|send\s+(?:payment\s+)?to)\s*[:\-]?\s*(0x[a-fA-F0-9]{40})/i);
    const anyAddress = text.match(/0x[a-fA-F0-9]{40}/);
    const payeeAddress = labelled?.[1] ?? anyAddress?.[0] ?? null;

    const dueDate = pick(/due(?:\s+date)?\s*[:\-]?\s*(\d{4}-\d{2}-\d{2})/i);
    const senderEmail = pick(/(?:from|email|sender|contact)\s*[:\-]?[^\n]*?([a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,})/i);

    const scan = scanForInjection(text);
    return {
        vendorName,
        invoiceNumber,
        amount,
        currency,
        payeeAddress,
        dueDate,
        senderEmail: senderEmail ? senderEmail.toLowerCase() : null,
        injectionDetected: scan.detected,
        injectionExcerpt: scan.matches[0] ?? null,
    };
}

function findJsonObject(text: string): string | undefined {
    const stripped = text.replace(/```(?:json)?/gi, "").trim();
    const start = stripped.indexOf("{");
    const end = stripped.lastIndexOf("}");
    if (start === -1 || end <= start) return undefined;
    return stripped.slice(start, end + 1);
}

export function parseModelOutput(output: string): Extraction {
    const json = findJsonObject(output);
    if (!json) throw new ExtractionError("the model did not return JSON");
    let parsed: unknown;
    try {
        parsed = JSON.parse(json);
    } catch {
        throw new ExtractionError("the model returned malformed JSON");
    }
    const result = extractionSchema.safeParse(parsed);
    if (!result.success) throw new ExtractionError("the model output did not match the expected fields");
    return result.data;
}

export async function extractInvoice(text: string, llm?: LlmClient): Promise<Extraction> {
    const scan = scanForInjection(text);
    let extraction: Extraction;

    if (!llm) {
        extraction = heuristicExtract(text);
    } else {
        const system = loadPrompt("extract.md");
        const user = `<document>\n${text}\n</document>`;
        let lastError: unknown;
        let parsed: Extraction | undefined;
        for (let attempt = 0; attempt < 2 && !parsed; attempt++) {
            try {
                parsed = parseModelOutput(await llm.complete({ system, user, maxTokens: 700 }));
            } catch (error) {
                lastError = error;
            }
        }
        if (!parsed) {
            throw new ExtractionError(lastError instanceof Error ? lastError.message : "extraction failed");
        }
        extraction = parsed;
    }

    if (scan.detected) {
        extraction.injectionDetected = true;
        extraction.injectionExcerpt = extraction.injectionExcerpt ?? scan.matches[0] ?? null;
    }
    return extraction;
}
