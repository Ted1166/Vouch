import { readFileSync } from "node:fs";
import { vendorIdFor } from "@vouch/payee-guard";
import { z } from "zod";
import type { Store } from "../store/db.js";
import type { VendorRow } from "../store/types.js";

const suffixes = new Set([
    "ltd",
    "limited",
    "inc",
    "incorporated",
    "llc",
    "co",
    "corp",
    "corporation",
    "company",
    "gmbh",
    "plc",
    "sa",
    "bv",
    "pty",
]);

export function normalizeVendorName(name: string): string {
    return name
        .toLowerCase()
        .replace(/&/g, " and ")
        .replace(/[^a-z0-9 ]+/g, " ")
        .split(/\s+/)
        .filter((word) => word.length > 0 && !suffixes.has(word))
        .join(" ");
}

export function slugify(name: string): string {
    const slug = normalizeVendorName(name).replace(/ /g, "-").slice(0, 60);
    return slug.length > 0 ? slug : "unknown";
}

export function resolveVendor(vendors: VendorRow[], name: string | null | undefined): VendorRow | undefined {
    if (!name) return undefined;
    const wanted = normalizeVendorName(name);
    if (wanted.length === 0) return undefined;
    return vendors.find((vendor) => {
        const candidates = [vendor.slug.replace(/-/g, " "), vendor.displayName, ...vendor.aliases].map(normalizeVendorName);
        return candidates.includes(wanted);
    });
}

const vendorFile = z.array(
    z.object({
        slug: z.string().regex(/^[a-z0-9]+(-[a-z0-9]+)*$/),
        displayName: z.string().min(1),
        aliases: z.array(z.string()).default([]),
        domains: z.array(z.string().toLowerCase()).default([]),
    }),
);

export function loadVendors(path: string, store: Store): VendorRow[] {
    const parsed = vendorFile.parse(JSON.parse(readFileSync(path, "utf8")));
    const rows = parsed.map<VendorRow>((entry) => ({
        slug: entry.slug,
        vendorId: vendorIdFor(entry.slug),
        displayName: entry.displayName,
        aliases: entry.aliases,
        domains: entry.domains,
    }));
    for (const row of rows) store.upsertVendor(row);
    return rows;
}
