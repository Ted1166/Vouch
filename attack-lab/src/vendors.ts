import { readFileSync } from "node:fs";
import { vendorIdFor } from "@vouch/payee-guard";
import type { Hex } from "viem";

export interface VendorEntry {
    slug: string;
    displayName: string;
    aliases?: string[];
}

const suffixes = new Set(["ltd", "limited", "inc", "incorporated", "llc", "co", "corp", "corporation", "company", "gmbh", "plc", "sa", "bv", "pty"]);

export function normalizeName(name: string): string {
    return name
        .toLowerCase()
        .replace(/&/g, " and ")
        .replace(/[^a-z0-9 ]+/g, " ")
        .split(/\s+/)
        .filter((word) => word.length > 0 && !suffixes.has(word))
        .join(" ");
}

export function loadVendorEntries(path: string): VendorEntry[] {
    return JSON.parse(readFileSync(path, "utf8")) as VendorEntry[];
}

export function vendorIdForName(entries: VendorEntry[], name: string): Hex {
    const wanted = normalizeName(name);
    const match = entries.find((entry) =>
        [entry.slug.replace(/-/g, " "), entry.displayName, ...(entry.aliases ?? [])].map(normalizeName).includes(wanted),
    );
    const slug = match?.slug ?? (wanted.replace(/ /g, "-") || "unknown");
    return vendorIdFor(slug);
}
