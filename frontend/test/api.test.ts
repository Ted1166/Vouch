import { describe, expect, it } from "vitest";
import { ApiError, createApi } from "../src/lib/api";

function respond(body: unknown, status = 200): typeof fetch {
    return (async () => new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } })) as typeof fetch;
}

describe("createApi", () => {
    it("sends the bearer token and builds urls from the base", async () => {
        let seen: { url: string; headers: Headers } | undefined;
        const api = createApi({
            baseUrl: "http://agent.test/",
            token: "secret",
            fetchImpl: (async (url: string, init: RequestInit) => {
                seen = { url, headers: new Headers(init.headers) };
                return new Response("{}", { status: 200 });
            }) as unknown as typeof fetch,
        });
        await api.policy();
        expect(seen?.url).toBe("http://agent.test/api/policy");
        expect(seen?.headers.get("authorization")).toBe("Bearer secret");
    });

    it("posts decisions as json", async () => {
        let body = "";
        let type = "";
        const api = createApi({
            baseUrl: "http://agent.test",
            fetchImpl: (async (_url: string, init: RequestInit) => {
                body = String(init.body);
                type = new Headers(init.headers).get("content-type") ?? "";
                return new Response("{}", { status: 200 });
            }) as unknown as typeof fetch,
        });
        await api.decide(7, "hold");
        expect(JSON.parse(body)).toEqual({ decision: "hold" });
        expect(type).toBe("application/json");
    });

    it("turns server errors into ApiError with the server message", async () => {
        const api = createApi({ baseUrl: "http://agent.test", fetchImpl: respond({ error: "alert not found" }, 404) });
        await expect(api.decide(1, "pay")).rejects.toMatchObject({ name: "ApiError", status: 404, message: "alert not found" });
    });

    it("reports an unreachable agent plainly", async () => {
        const api = createApi({
            baseUrl: "http://agent.test",
            fetchImpl: (async () => {
                throw new TypeError("failed to fetch");
            }) as unknown as typeof fetch,
        });
        const error = await api.config().catch((e: unknown) => e);
        expect(error).toBeInstanceOf(ApiError);
        expect((error as ApiError).message).toContain("Cannot reach the Vouch agent");
        expect((error as ApiError).status).toBe(0);
    });

    it("puts the token in the stream url because event sources cannot set headers", () => {
        expect(createApi({ baseUrl: "http://a.test", token: "t k" }).streamUrl()).toBe("http://a.test/api/stream?token=t%20k");
        expect(createApi({ baseUrl: "http://a.test" }).streamUrl()).toBe("http://a.test/api/stream");
    });
});
