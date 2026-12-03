import { NextResponse } from "next/server";
import { askModel } from "@/lib/llm";
import { guard } from "@/lib/guard";

export const runtime = "nodejs";
export const maxDuration = 60; // three providers at 15 seconds each must fit

// shortcut: in-memory limits reset per serverless instance; move to Upstash/Vercel KV if abused
const hits = new Map<string, number[]>();
function limited(ip: string) {
  const now = Date.now();
  const recent = (hits.get(ip) ?? []).filter((t) => now - t < 600_000);
  recent.push(now);
  hits.set(ip, recent);
  if (hits.size > 5000) hits.delete(hits.keys().next().value!); // drop the oldest, so a flood of fake IPs cannot reset everyone's count
  return recent.length > 10;
}

// site-wide guard so one busy day cannot burn the whole free quota
let day = "";
let used = 0;
function overDailyCap() {
  const d = new Date().toISOString().slice(0, 10);
  if (d !== day) { day = d; used = 0; }
  return ++used > Number(process.env.DAILY_LIMIT ?? 400);
}

const str = (v: unknown, max: number) => (typeof v === "string" && v.length <= max ? v.trim() : undefined);

// No API key: a fixed example so the UI still works.
const DEMO = {
  sql: "SELECT billing_country AS country, round(sum(total), 2) AS revenue FROM invoice GROUP BY billing_country ORDER BY revenue DESC LIMIT 5",
  explanation: "Demo answer (no AI key is set): the five countries with the most invoice revenue.",
  chart: { type: "bar", x: "country", y: "revenue" },
  provider: "demo",
  demo: true,
};

export async function POST(req: Request) {
  const ip = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "local";
  if (limited(ip)) return NextResponse.json({ error: "Too many questions. Wait a few minutes, or edit the SQL yourself." }, { status: 429 });

  if (!req.headers.get("content-type")?.startsWith("application/json")) return NextResponse.json({ error: "Send JSON." }, { status: 415 }); // a cross-site form post must not spend the quota
  const body = await req.json().catch(() => null);
  const question = str(body?.question, 500);
  const schema = str(body?.schema, 12_000);
  if (!question || !schema) return NextResponse.json({ error: "Ask a question of 1 to 500 characters." }, { status: 400 });
  const p = body?.previous;
  const previous = p && typeof p.sql === "string" && typeof p.error === "string" ? { sql: p.sql.slice(0, 4000), error: p.error.slice(0, 800) } : undefined;

  if (!process.env.GEMINI_API_KEY && !process.env.GROQ_API_KEY) return NextResponse.json(DEMO);
  if (overDailyCap()) return NextResponse.json({ error: "Today's free AI quota is used up. Try again tomorrow, or edit the SQL yourself." }, { status: 429 });

  try {
    const a = await askModel(question, schema, previous);
    if (!a.sql) return NextResponse.json(a); // the model says the schema cannot answer this
    const g = guard(a.sql);
    return NextResponse.json(g.ok ? { ...a, sql: g.sql } : { ...a, guardError: g.reason });
  } catch {
    return NextResponse.json({ error: "The free AI quota is busy. Try again in a minute, or edit the SQL yourself." }, { status: 502 });
  }
}
