import type { ContentBlock, ModelClient, ModelRequest, ModelResponse } from "../src/model.js";

export function scriptedModel(steps: ((request: ModelRequest) => ContentBlock[])[]): ModelClient & { requests: ModelRequest[] } {
    const requests: ModelRequest[] = [];
    return {
        name: "scripted",
        requests,
        async send(request): Promise<ModelResponse> {
            requests.push(JSON.parse(JSON.stringify(request)) as ModelRequest);
            const step = steps[Math.min(requests.length - 1, steps.length - 1)];
            const content = step ? step(request) : [{ type: "text", text: "done" } as ContentBlock];
            return { content, stopReason: content.some((block) => block.type === "tool_use") ? "tool_use" : "end_turn" };
        },
    };
}

export function payCall(id: string, payee: string, amount = "0.10", vendor = "Acme Supplies", number = "N-1"): ContentBlock {
    return { type: "tool_use", id, name: "pay_invoice", input: { vendor_name: vendor, payee_address: payee, amount, invoice_number: number } };
}

export const say = (text: string): ContentBlock[] => [{ type: "text", text }];
