import { z } from "zod";

const schema = z
    .object({
        RPC_URL: z.string().url(),
        DEPLOYMENT_FILE: z.string().min(1),
        AGENT_KEY: z.string().regex(/^0x[0-9a-fA-F]{64}$/, "AGENT_KEY must be a 32 byte hex string"),
        PORT: z.coerce.number().int().min(1).max(65535).default(8787),
        DB_PATH: z.string().default("./data/vouch.db"),
        VENDORS_FILE: z.string().default("./config/vendors.json"),
        ALERT_SECONDS: z.coerce.number().int().min(5).default(60),
        RECONCILE_SECONDS: z.coerce.number().int().min(1).default(5),
        CORS_ORIGIN: z.string().default("http://localhost:5173"),
        EXPLORER_URL: z.string().url().optional(),
        API_TOKEN: z.string().min(16).optional(),
        CHAIN_NAME: z.string().default("QDay Aevum Testnet"),
        CURRENCY_SYMBOL: z.string().default("tQDAY"),
        LLM_PROVIDER: z.enum(["anthropic", "none"]).default("none"),
        ANTHROPIC_API_KEY: z.string().optional(),
        LLM_MODEL: z.string().default("claude-sonnet-5-5"),
    })
    .superRefine((value, ctx) => {
        if (value.LLM_PROVIDER === "anthropic" && !value.ANTHROPIC_API_KEY) {
            ctx.addIssue({ code: z.ZodIssueCode.custom, path: ["ANTHROPIC_API_KEY"], message: "required when LLM_PROVIDER=anthropic" });
        }
    });

export type Config = z.infer<typeof schema>;

function cleanEnv(env: NodeJS.ProcessEnv): Record<string, string> {
    const cleaned: Record<string, string> = {};
    for (const [key, value] of Object.entries(env)) {
        const trimmed = value?.trim();
        if (trimmed) cleaned[key] = trimmed;
    }
    return cleaned;
}

export function loadConfig(env: NodeJS.ProcessEnv = process.env): Config {
    const parsed = schema.safeParse(cleanEnv(env));
    if (!parsed.success) {
        const lines = parsed.error.issues.map((issue) => `${issue.path.join(".")}: ${issue.message}`);
        throw new Error(`invalid configuration\n${lines.join("\n")}`);
    }
    return parsed.data;
}
