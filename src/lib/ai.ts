// Pluggable AI: any OpenAI-compatible chat completions API.
// If AI_API_KEY is not set, every function returns null and callers fall back
// to rules-based scoring and template emails.

type ChatMessage = { role: "system" | "user" | "assistant"; content: string };

export async function chatJSON<T = unknown>(messages: ChatMessage[], opts: { maxTokens?: number } = {}): Promise<T | null> {
  const key = process.env.AI_API_KEY;
  if (!key) return null;
  const base = (process.env.AI_BASE_URL || "https://api.openai.com/v1").replace(/\/$/, "");
  const model = process.env.AI_MODEL || "gpt-4o-mini";
  try {
    const res = await fetch(`${base}/chat/completions`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${key}` },
      body: JSON.stringify({
        model,
        messages,
        temperature: 0.3,
        max_tokens: opts.maxTokens ?? 1200,
        response_format: { type: "json_object" },
      }),
      signal: AbortSignal.timeout(45_000),
    });
    if (!res.ok) {
      console.error("[ai] request failed", res.status, (await res.text()).slice(0, 300));
      return null;
    }
    const data = await res.json();
    const text: string | undefined = data?.choices?.[0]?.message?.content;
    if (!text) return null;
    return JSON.parse(stripFences(text)) as T;
  } catch (err) {
    console.error("[ai] error", err);
    return null;
  }
}

function stripFences(s: string) {
  return s.replace(/^```(?:json)?\s*/i, "").replace(/```\s*$/i, "").trim();
}
