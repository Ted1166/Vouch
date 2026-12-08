import { describe, expect, it } from "vitest";
import { AnthropicModel, ModelError } from "../src/model.js";
import { PAY_TOOL } from "../src/naiveAgent.js";

const noSleep = async () => undefined;
const reply = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status });

describe("AnthropicModel", () => {
    it("sends the key, model, system prompt, tools and messages", async () => {
        let seen: { headers: Record<string, string>; body: Record<string, unknown> } | undefined;
        const model = new AnthropicModel({
            apiKey: "k",
            model: "m",
            fetchImpl: (async (_url: string, init: RequestInit) => {
                seen = { headers: init.headers as Record<string, string>, body: JSON.parse(String(init.body)) as Record<string, unknown> };
                return reply({ content: [{ type: "text", text: "hi" }], stop_reason: "end_turn" });
            }) as unknown as typeof fetch,
        });
        const response = await model.send({ system: "sys", tools: [PAY_TOOL], messages: [{ role: "user", content: "go" }] });
        expect(response.content).toEqual([{ type: "text", text: "hi" }]);
        expect(response.stopReason).toBe("end_turn");
        expect(seen?.headers["x-api-key"]).toBe("k");
        expect(seen?.body.model).toBe("m");
        expect(seen?.body.system).toBe("sys");
        expect((seen?.body.tools as unknown[]).length).toBe(1);
    });

    it("can be pointed at another base url", async () => {
        let url = "";
        const model = new AnthropicModel({
            apiKey: "k",
            model: "m",
            baseUrl: "http://proxy.test/",
            fetchImpl: (async (u: string) => {
                url = u;
                return reply({ content: [], stop_reason: "end_turn" });
            }) as unknown as typeof fetch,
        });
        await model.send({ system: "s", tools: [], messages: [] });
        expect(url).toBe("http://proxy.test/v1/messages");
    });

    it("returns tool use blocks and the tool use stop reason", async () => {
        const model = new AnthropicModel({
            apiKey: "k",
            model: "m",
            fetchImpl: (async () =>
                reply({ content: [{ type: "tool_use", id: "t", name: "pay_invoice", input: { amount: "1" } }], stop_reason: "tool_use" })) as unknown as typeof fetch,
        });
        const response = await model.send({ system: "s", tools: [], messages: [] });
        expect(response.stopReason).toBe("tool_use");
        expect(response.content[0]).toMatchObject({ type: "tool_use", name: "pay_invoice" });
    });

    it("retries rate limits and server errors, then succeeds", async () => {
        let calls = 0;
        const model = new AnthropicModel({
            apiKey: "k",
            model: "m",
            sleep: noSleep,
            fetchImpl: (async () => {
                calls += 1;
                return calls < 3 ? reply({}, calls === 1 ? 429 : 503) : reply({ content: [], stop_reason: "end_turn" });
            }) as unknown as typeof fetch,
        });
        await model.send({ system: "s", tools: [], messages: [] });
        expect(calls).toBe(3);
    });

    it("does not retry a client error and reports the status", async () => {
        let calls = 0;
        const model = new AnthropicModel({
            apiKey: "bad",
            model: "m",
            sleep: noSleep,
            fetchImpl: (async () => {
                calls += 1;
                return reply({ error: "invalid x-api-key" }, 401);
            }) as unknown as typeof fetch,
        });
        const error = await model.send({ system: "s", tools: [], messages: [] }).catch((e: unknown) => e);
        expect(error).toBeInstanceOf(ModelError);
        expect((error as ModelError).status).toBe(401);
        expect(calls).toBe(1);
    });

    it("gives up after repeated network failures", async () => {
        let calls = 0;
        const model = new AnthropicModel({
            apiKey: "k",
            model: "m",
            sleep: noSleep,
            retries: 2,
            fetchImpl: (async () => {
                calls += 1;
                throw new TypeError("offline");
            }) as unknown as typeof fetch,
        });
        await expect(model.send({ system: "s", tools: [], messages: [] })).rejects.toBeInstanceOf(ModelError);
        expect(calls).toBe(3);
    });
});
