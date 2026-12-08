export interface LlmRequest {
    system: string;
    user: string;
    maxTokens?: number;
}

export interface LlmClient {
    readonly name: string;
    complete(request: LlmRequest): Promise<string>;
}

export class LlmError extends Error {
    constructor(message: string, readonly retryable = false) {
        super(message);
        this.name = "LlmError";
    }
}

export interface AnthropicOptions {
    apiKey: string;
    model: string;
    timeoutMs?: number;
    fetchImpl?: typeof fetch;
}

export class AnthropicLlm implements LlmClient {
    readonly name: string;
    private readonly options: AnthropicOptions;

    constructor(options: AnthropicOptions) {
        this.options = options;
        this.name = `anthropic:${options.model}`;
    }

    async complete(request: LlmRequest): Promise<string> {
        const fetchImpl = this.options.fetchImpl ?? fetch;
        const controller = new AbortController();
        const timer = setTimeout(() => controller.abort(), this.options.timeoutMs ?? 30_000);
        try {
            const response = await fetchImpl("https://api.anthropic.com/v1/messages", {
                method: "POST",
                headers: {
                    "content-type": "application/json",
                    "x-api-key": this.options.apiKey,
                    "anthropic-version": "2023-06-01",
                },
                body: JSON.stringify({
                    model: this.options.model,
                    max_tokens: request.maxTokens ?? 1024,
                    temperature: 0,
                    system: request.system,
                    messages: [{ role: "user", content: request.user }],
                }),
                signal: controller.signal,
            });
            if (!response.ok) {
                const retryable = response.status === 429 || response.status >= 500;
                throw new LlmError(`model request failed with status ${response.status}`, retryable);
            }
            const body = (await response.json()) as { content?: { type: string; text?: string }[] };
            const text = (body.content ?? [])
                .filter((part) => part.type === "text" && typeof part.text === "string")
                .map((part) => part.text)
                .join("");
            if (text.length === 0) throw new LlmError("model returned no text", true);
            return text;
        } catch (error) {
            if (error instanceof LlmError) throw error;
            if (error instanceof Error && error.name === "AbortError") throw new LlmError("model request timed out", true);
            throw new LlmError(error instanceof Error ? error.message : "model request failed", true);
        } finally {
            clearTimeout(timer);
        }
    }
}

export interface LlmConfig {
    LLM_PROVIDER: "anthropic" | "none";
    ANTHROPIC_API_KEY?: string | undefined;
    LLM_MODEL: string;
}

export function createLlm(config: LlmConfig): LlmClient | undefined {
    if (config.LLM_PROVIDER === "anthropic" && config.ANTHROPIC_API_KEY) {
        return new AnthropicLlm({ apiKey: config.ANTHROPIC_API_KEY, model: config.LLM_MODEL });
    }
    return undefined;
}
