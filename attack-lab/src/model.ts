export interface ToolDefinition {
    name: string;
    description: string;
    input_schema: Record<string, unknown>;
}

export type ContentBlock =
    | { type: "text"; text: string }
    | { type: "tool_use"; id: string; name: string; input: Record<string, unknown> }
    | { type: "tool_result"; tool_use_id: string; content: string; is_error?: boolean };

export interface Message {
    role: "user" | "assistant";
    content: string | ContentBlock[];
}

export interface ModelRequest {
    system: string;
    messages: Message[];
    tools: ToolDefinition[];
    maxTokens?: number;
}

export interface ModelResponse {
    content: ContentBlock[];
    stopReason: string;
}

export interface ModelClient {
    readonly name: string;
    send(request: ModelRequest): Promise<ModelResponse>;
}

export class ModelError extends Error {
    constructor(
        message: string,
        readonly status?: number,
    ) {
        super(message);
        this.name = "ModelError";
    }
}

export interface AnthropicOptions {
    apiKey: string;
    model: string;
    baseUrl?: string;
    fetchImpl?: typeof fetch;
    retries?: number;
    sleep?: (ms: number) => Promise<void>;
}

const defaultSleep = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

export class AnthropicModel implements ModelClient {
    readonly name: string;

    constructor(private readonly options: AnthropicOptions) {
        this.name = options.model;
    }

    async send(request: ModelRequest): Promise<ModelResponse> {
        const doFetch = this.options.fetchImpl ?? fetch;
        const sleep = this.options.sleep ?? defaultSleep;
        const retries = this.options.retries ?? 2;
        let attempt = 0;
        for (; ;) {
            let response: Response;
            try {
                response = await doFetch(`${(this.options.baseUrl ?? "https://api.anthropic.com").replace(/\/$/, "")}/v1/messages`, {
                    method: "POST",
                    headers: {
                        "content-type": "application/json",
                        "x-api-key": this.options.apiKey,
                        "anthropic-version": "2023-06-01",
                    },
                    body: JSON.stringify({
                        model: this.options.model,
                        max_tokens: request.maxTokens ?? 1024,
                        system: request.system,
                        tools: request.tools,
                        messages: request.messages,
                    }),
                });
            } catch (error) {
                if (attempt >= retries) throw new ModelError(error instanceof Error ? error.message : "request failed");
                await sleep(600 * 2 ** attempt);
                attempt += 1;
                continue;
            }

            if (response.ok) {
                const body = (await response.json()) as { content?: ContentBlock[]; stop_reason?: string };
                return { content: body.content ?? [], stopReason: body.stop_reason ?? "end_turn" };
            }

            const retryable = response.status === 429 || response.status >= 500;
            if (retryable && attempt < retries) {
                await sleep(600 * 2 ** attempt);
                attempt += 1;
                continue;
            }
            const detail = await response.text().catch(() => "");
            throw new ModelError(`the model API returned ${response.status}${detail ? `: ${detail.slice(0, 200)}` : ""}`, response.status);
        }
    }
}
