// Runs the 40-question accuracy test with the same schema text, prompt, provider chain, guard and repair loop as the site.
// Usage: npm run eval            (full run, writes eval/results.json)
//        npm run eval -- --gold   (only checks that every gold query runs and returns rows)
import { DuckDBInstance } from "@duckdb/node-api";
import { readFileSync, writeFileSync } from "node:fs";
import { askModel, LlmError } from "../lib/llm.ts";
import { guard } from "../lib/guard.ts";
import { hasOuterOrderBy, sameResult, type Cell } from "../lib/compare.ts";
import { schemaText } from "../lib/schema.ts";

type Q = { id: number; question: string; gold_sql: string; difficulty: "easy" | "medium" | "hard" };
const questions: Q[] = JSON.parse(readFileSync("eval/questions.json", "utf8"));
const manifest = JSON.parse(readFileSync("public/data/manifest.json", "utf8"));
const schema = schemaText(manifest.tables);

const db = await (await DuckDBInstance.create(":memory:")).connect();
for (const t of manifest.tables) await db.run(`CREATE VIEW ${t.name} AS SELECT * FROM 'public/data/${t.name}.parquet'`);
const rows = async (sql: string) => (await db.runAndReadAll(sql)).getRowsJson() as Cell[][];
const sleep = (s: number) => new Promise((r) => setTimeout(r, s * 1000));

if (process.argv.includes("--gold")) {
  for (const q of questions) {
    const r = await rows(q.gold_sql);
    console.log(q.id, q.difficulty, r.length === 0 ? "EMPTY!" : `${r.length} rows`);
  }
  process.exit(0);
}

async function ask(q: Q, previous?: { sql: string; error: string }) {
  try {
    return await askModel(q.question, schema, previous);
  } catch (e) {
    // On a rate limit, wait a minute and retry this call once.
    if (e instanceof LlmError && e.statuses.includes(429)) {
      console.log("  429, waiting 60s");
      await sleep(60);
      return await askModel(q.question, schema, previous);
    }
    throw e;
  }
}

const out: Record<string, unknown>[] = [];
for (const q of questions) {
  const gold = await rows(q.gold_sql);
  const ordered = hasOuterOrderBy(q.gold_sql);
  const rec: Record<string, unknown> = { id: q.id, difficulty: q.difficulty, question: q.question, first_try: false, correct: false, repairs: 0 };
  let previous: { sql: string; error: string } | undefined;
  for (let attempt = 0; attempt <= 2; attempt++) {
    let a;
    try {
      a = await ask(q, previous);
    } catch (e) {
      rec.error = "The AI providers did not answer: " + (e as Error).message;
      break;
    }
    rec.provider = a.provider;
    rec.sql = a.sql;
    const g = a.sql ? guard(a.sql) : ({ ok: false, reason: "The AI returned no SQL." } as const);
    let error: string | undefined = g.ok ? undefined : g.reason;
    let got: Cell[][] | undefined;
    if (g.ok) {
      try { got = await rows(`SELECT * FROM (${g.sql}) LIMIT 1001`); } catch (e) { error = String((e as Error).message).split("\n")[0]; }
    }
    if (got) {
      rec.repairs = attempt;
      rec.correct = sameResult(gold, got, ordered);
      rec.first_try = attempt === 0 && rec.correct;
      if (!rec.correct) rec.error = `It ran, but the result differs from the reference answer (${got.length} rows, expected ${gold.length}; columns or order may differ).`;
      break;
    }
    previous = { sql: a.sql, error: error! };
    rec.repairs = attempt;
    rec.error = `The query did not run: ${error}`;
    await sleep(5);
  }
  if (rec.correct) delete rec.error;
  out.push(rec);
  console.log(q.id, q.difficulty, rec.first_try ? "first-try" : rec.correct ? `fixed(${rec.repairs})` : "WRONG", rec.provider ?? "");
  await sleep(5);
}

const rate = (xs: typeof out, k: "first_try" | "correct") => Math.round((xs.filter((r) => r[k]).length / xs.length) * 1000) / 1000;
const by = Object.fromEntries(
  (["easy", "medium", "hard"] as const).map((d) => {
    const xs = out.filter((r) => r.difficulty === d);
    return [d, { n: xs.length, first_try: rate(xs, "first_try"), after_repair: rate(xs, "correct") }];
  }),
);
const providers: Record<string, number> = {};
for (const r of out) providers[String(r.provider)] = (providers[String(r.provider)] ?? 0) + 1;
writeFileSync(
  "eval/results.json",
  JSON.stringify(
    {
      n: out.length,
      first_try: rate(out, "first_try"),
      after_repair: rate(out, "correct"),
      by_difficulty: by,
      providers,
      ran_at: new Date().toISOString().slice(0, 10),
      failures: out.filter((r) => !r.correct).map((r) => ({ id: r.id, difficulty: r.difficulty, question: r.question, sql: r.sql, reason: r.error })),
      questions: out,
    },
    null,
    2,
  ),
);
console.log("done", rate(out, "first_try"), rate(out, "correct"));
