import { SYSTEM, userMessage, type Previous } from "./prompt.ts";

export type Chart = { type: "bar" | "line" | "none"; x: string; y: string };
export type Answer = { sql: string; explanation: string; chart: Chart; provider: string };

// Plain fields, not constructor parameter properties: Node's TypeScript stripping (used by the eval script) does not support those.
export class LlmError extends Error {
  statuses: (number | string)[];
  constructor(statuses: (number | string)[]) { super("all providers failed: " + statuses.join(",")); this.statuses = statuses; }
}

class HttpError extends Error {
  status: number;
  constructor(status: number) { super(`HTTP ${status}`); this.status = status; }
}

async function post(url: string, headers: Record<string, string>, body: unknown) {
  const res = await fetch(url, {
    method: "POST",
    headers: { "content-type": "application/json", ...headers },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(15_000),
  });
  if (!res.ok) throw new HttpError(res.status);
  return res.json();
}

type Provider = { name: string; run: (user: string) => Promise<string> };

// Order = preference. Only providers with a key are used. Model names live in env vars because vendors retire them.
export function providers(): Provider[] {
  const list: Provider[] = [];
  const g = process.env.GEMINI_API_KEY;
  const models = (process.env.GEMINI_MODEL ?? "gemini-flash-lite-latest,gemini-flash-latest").split(",").map((m) => m.trim()).filter(Boolean);
  for (const model of g ? models : []) {
    list.push({
      name: model,
      run: async (user) => {
        const d = await post(
          `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`,
          { "x-goog-api-key": g! },
          {
            systemInstruction: { parts: [{ text: SYSTEM }] },
            contents: [{ role: "user", parts: [{ text: user }] }],
            generationConfig: { maxOutputTokens: 8192, temperature: 0.1, responseMimeType: "application/json" },
          },
        );
        return (d.candidates?.[0]?.content?.parts ?? []).map((p: { text?: string }) => p.text ?? "").join("");
      },
    });
  }
  const q = process.env.GROQ_API_KEY;
  if (q) {
    list.push({
      name: "groq",
      run: async (user) => {
        const d = await post(
          "https://api.groq.com/openai/v1/chat/completions",
          { authorization: `Bearer ${q}` },
          {
            model: process.env.GROQ_MODEL ?? "openai/gpt-oss-120b",
            temperature: 0.1,
            max_tokens: 4000,
            response_format: { type: "json_object" },
            messages: [{ role: "system", content: SYSTEM }, { role: "user", content: user }],
          },
        );
        return d.choices?.[0]?.message?.content ?? "";
      },
    });
  }
  return list;
}

/** Pulls the JSON object out of the reply and checks its shape. Returns null if unusable. */
export function parseAnswer(text: string, provider: string): Answer | null {
  const a = text.indexOf("{");
  const b = text.lastIndexOf("}");
  if (a < 0 || b < a) return null;
  try {
    const j = JSON.parse(text.slice(a, b + 1));
    if (typeof j.sql !== "string") return null;
    const c = j.chart ?? {};
    const type = c.type === "bar" || c.type === "line" ? c.type : "none";
    return { sql: j.sql.trim(), explanation: String(j.explanation ?? ""), chart: { type, x: String(c.x ?? ""), y: String(c.y ?? "") }, provider };
  } catch {
    return null;
  }
}

/** Each provider is tried once, in order. A bad or unparseable reply counts as a failure and moves on to the next. */
export async function askModel(question: string, schema: string, previous?: Previous): Promise<Answer> {
  const user = userMessage(question, schema, previous);
  const statuses: (number | string)[] = [];
  for (const p of providers()) {
    try {
      const a = parseAnswer(await p.run(user), p.name);
      if (a) return a;
      statuses.push("bad-json");
    } catch (e) {
      statuses.push((e as { status?: number }).status ?? "timeout");
    }
  }
  throw new LlmError(statuses);
}
