/**
 * The only place the app talks to Anthropic. Server-side only: the key is read from the environment by the
 * caller and goes in a request header, never into a page, a log or an error message. Failure is a value, not a
 * crash, so a page can say what happened and carry on with the figures it already has.
 */

export const MODEL = "claude-sonnet-5-5";
export type AiResult = { ok: true; text: string } | { ok: false; message: string };
export type Explain = (prompt: string) => Promise<AiResult>;

export async function callClaude(prompt: string, opts: { apiKey: string | undefined; fetch?: typeof fetch; model?: string }): Promise<AiResult> {
  if (!opts.apiKey) return { ok: false, message: "No ANTHROPIC_API_KEY is set, so Claude is off." };
  const doFetch = opts.fetch ?? fetch;
  let res: Response;
  try {
    res = await doFetch("https://api.anthropic.com/v1/messages", {
      method: "POST",
      headers: { "x-api-key": opts.apiKey, "anthropic-version": "2023-06-01", "content-type": "application/json" },
      body: JSON.stringify({ model: opts.model ?? MODEL, max_tokens: 600, messages: [{ role: "user", content: prompt }] }),
      signal: AbortSignal.timeout(60_000),
    });
  } catch {
    return { ok: false, message: "Could not reach Anthropic." };
  }
  if (res.status === 401) return { ok: false, message: "Anthropic rejected the API key." };
  if (res.status === 403) return { ok: false, message: "This API key is not allowed to use that model." };
  if (res.status === 429) return { ok: false, message: "Anthropic is rate limiting this key. Try again in a minute." };
  if (!res.ok) return { ok: false, message: `Anthropic returned an error (${res.status}).` };
  try {
    const body = (await res.json()) as { content?: { type: string; text?: string }[] };
    const text = (body.content ?? []).flatMap((b) => (b.type === "text" && b.text ? [b.text] : [])).join("\n").trim();
    return text ? { ok: true, text } : { ok: false, message: "Claude returned no text." };
  } catch {
    return { ok: false, message: "Claude's reply could not be read." };
  }
}
