import { z } from "zod";

const schema = z.object({
    RPC_URL: z.string().url(),
    DEPLOYMENT_FILE: z.string().min(1),
    AGENT_KEY: z.string().regex(/^0x[0-9a-fA-F]{64}$/, "AGENT_KEY must be a 32 byte hex string"),
    ANTHROPIC_API_KEY: z.string().min(10),
    LLM_MODEL: z.string().default("claude-sonnet-5-5"),
    ANTHROPIC_BASE_URL: z.string().url().optional(),
    EXPLORER_URL: z.string().url().optional(),
    VENDORS_FILE: z.string().default("../agent/config/vendors.json"),
    VOUCH_API_URL: z.string().url().default("http://localhost:8787"),
    VOUCH_API_TOKEN: z.string().optional(),
    CHAIN_NAME: z.string().default("QDay Aevum Testnet"),
    CURRENCY_SYMBOL: z.string().default("tQDAY"),
});

export type LabConfig = z.infer<typeof schema>;

function cleanEnv(env: NodeJS.ProcessEnv): Record<string, string> {
    const cleaned: Record<string, string> = {};
    for (const [key, value] of Object.entries(env)) {
        const trimmed = value?.trim();
        if (trimmed) cleaned[key] = trimmed;
    }
    return cleaned;
}

export function loadConfig(env: NodeJS.ProcessEnv = process.env): LabConfig {
    const parsed = schema.safeParse(cleanEnv(env));
    if (!parsed.success) {
        const lines = parsed.error.issues.map((issue) => `${issue.path.join(".")}: ${issue.message}`);
        throw new Error(`invalid configuration\n${lines.join("\n")}`);
    }
    return parsed.data;
}
