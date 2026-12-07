import { describe, expect, it, vi } from "vitest";
import { callClaude } from "./ai";

const KEY = "sk-ant-test-secret-1234";
const reply = (status: number, body: unknown) => vi.fn(async () => ({ ok: status >= 200 && status < 300, status, json: async () => body }) as Response);

describe("callClaude", () => {
  it("sends the prompt with the key in a header and returns the text", async () => {
    const f = reply(200, { content: [{ type: "text", text: "Hello." }], stop_reason: "end_turn" });
    const r = await callClaude("Say hello", { apiKey: KEY, fetch: f as unknown as typeof fetch });
    expect(r).toEqual({ ok: true, text: "Hello." });
    const [url, init] = f.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe("https://api.anthropic.com/v1/messages");
    expect((init.headers as Record<string, string>)["x-api-key"]).toBe(KEY);
    expect(JSON.parse(String(init.body)).messages).toEqual([{ role: "user", content: "Say hello" }]);
  });
  it("says so when no key is set, without calling out", async () => {
    const f = vi.fn();
    const r = await callClaude("x", { apiKey: undefined, fetch: f as unknown as typeof fetch });
    expect(r).toEqual({ ok: false, message: "No ANTHROPIC_API_KEY is set, so Claude is off." });
    expect(f).not.toHaveBeenCalled();
  });
  it("gives a plain message for a rejected key, and never repeats the key", async () => {
    const r = await callClaude("x", { apiKey: KEY, fetch: reply(401, { error: { message: `bad key ${KEY}` } }) as unknown as typeof fetch });
    expect(r.ok).toBe(false);
    expect(JSON.stringify(r)).not.toContain(KEY);
    expect(r).toMatchObject({ message: "Anthropic rejected the API key." });
  });
  it("handles rate limits, server errors, network failure and an empty reply", async () => {
    expect(await callClaude("x", { apiKey: KEY, fetch: reply(429, {}) as unknown as typeof fetch })).toMatchObject({ ok: false, message: "Anthropic is rate limiting this key. Try again in a minute." });
    expect(await callClaude("x", { apiKey: KEY, fetch: reply(500, {}) as unknown as typeof fetch })).toMatchObject({ ok: false, message: "Anthropic returned an error (500)." });
    const down = vi.fn(async () => {
      throw new Error("ENOTFOUND");
    });
    expect(await callClaude("x", { apiKey: KEY, fetch: down as unknown as typeof fetch })).toMatchObject({ ok: false, message: "Could not reach Anthropic." });
    expect(await callClaude("x", { apiKey: KEY, fetch: reply(200, { content: [] }) as unknown as typeof fetch })).toMatchObject({ ok: false, message: "Claude returned no text." });
  });
});
