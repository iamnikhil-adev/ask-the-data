"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { AnimatePresence, motion, MotionConfig } from "motion/react";
import { ArrowRight, Check, Loader2, Moon, Sun, Upload } from "lucide-react";
import { guard } from "@/lib/guard";
import { schemaText, type Table } from "@/lib/schema";
import type { Chart } from "@/lib/llm";
import type { Result } from "@/lib/db";
import { SqlBox } from "./SqlBox";
import { ResultTable } from "./ResultTable";
import { ResultChart } from "./ResultChart";
import { SchemaPanel } from "./SchemaPanel";

const SUGGESTIONS = [
  "Which 5 countries spent the most on rock music?",
  "Who are the top 10 artists by revenue?",
  "How has monthly revenue changed over time?",
  "Which genre has the longest tracks on average?",
  "Who is the top customer in each country?",
  "How many tracks are in each playlist?",
];
const HISTORY_KEY = "atd-history";
const STEPS = ["Writing SQL", "Running it", "Done"];

type Db = typeof import("@/lib/db");
type Phase = "idle" | "writing" | "running";

const oneLine = (e: unknown) => String((e as Error)?.message ?? e).split("\n")[0].slice(0, 300);

export default function App() {
  const db = useRef<Db | null>(null);
  const reqId = useRef(0);
  const [tables, setTables] = useState<Table[]>([]);
  const [dbError, setDbError] = useState("");
  const [question, setQuestion] = useState("");
  const [phase, setPhase] = useState<Phase>("idle");
  const [sql, setSql] = useState("");
  const [explanation, setExplanation] = useState("");
  const [chart, setChart] = useState<Chart>({ type: "none", x: "", y: "" });
  const [result, setResult] = useState<Result | null>(null);
  const [error, setError] = useState("");
  const [repairs, setRepairs] = useState(0);
  const [demo, setDemo] = useState(false);
  const [history, setHistory] = useState<string[]>([]);
  const [sendValues, setSendValues] = useState(false);
  const [uploadNote, setUploadNote] = useState("");
  const [finished, setFinished] = useState(false);
  const [runNo, setRunNo] = useState(0); // remounts table and chart so they animate in for every new result

  useEffect(() => {
    try { setHistory(JSON.parse(localStorage.getItem(HISTORY_KEY) ?? "[]")); } catch {}
    import("@/lib/db").then(async (m) => { db.current = m; setTables(await m.openDb()); }).catch((e) => setDbError(oneLine(e)));
  }, []);

  const ready = tables.length > 0;
  const busy = phase !== "idle";
  const schema = schemaText(tables.map((t) => (t.name === "uploaded" && !sendValues ? { ...t, columns: t.columns.map(({ name, type }) => ({ name, type })) } : t)));

  /** Guard first, then run. Returns the error text instead of throwing so the repair loop can feed it back to the model. */
  const execute = useCallback(async (q: string): Promise<{ result?: Result; error?: string }> => {
    const g = guard(q);
    if (!g.ok) return { error: g.reason };
    try { return { result: await db.current!.run(g.sql) }; } catch (e) { return { error: oneLine(e) }; }
  }, []);

  async function ask(q: string) {
    q = q.trim();
    if (!q || !ready) return;
    const id = ++reqId.current;
    setQuestion(q); setPhase("writing"); setError(""); setFinished(false); setRepairs(0); setDemo(false);
    let previous: { sql: string; error: string } | undefined;
    for (let attempt = 0; attempt <= 2; attempt++) {
      let d;
      try {
        const res = await fetch("/api/sql", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ question: q, schema, previous }) });
        d = await res.json();
        if (!res.ok) throw new Error(d.error);
      } catch (e) {
        if (id !== reqId.current) return;
        setError(oneLine(e) || "Could not reach the server. Check your connection and try again.");
        setPhase("idle");
        return;
      }
      if (id !== reqId.current) return; // a newer question replaced this one
      setExplanation(d.explanation ?? ""); setChart(d.chart); setDemo(!!d.demo);
      if (!d.sql) { setSql(""); setResult(null); setPhase("idle"); return; }
      setSql(d.sql); setPhase("running");
      const out = d.guardError ? { error: d.guardError as string } : await execute(d.sql);
      if (id !== reqId.current) return;
      if (out.result) {
        setResult(out.result); setRunNo((n) => n + 1); setRepairs(attempt); setPhase("idle"); setFinished(true);
        const next = [q, ...history.filter((h) => h !== q)].slice(0, 10);
        setHistory(next); localStorage.setItem(HISTORY_KEY, JSON.stringify(next));
        return;
      }
      previous = { sql: d.sql, error: out.error! };
      if (attempt === 2) { setError(`The SQL did not run: ${out.error} You can edit it below and press Run.`); setRepairs(2); }
      else setPhase("writing");
    }
    setPhase("idle");
  }

  async function runEdited() {
    const id = ++reqId.current;
    setPhase("running"); setError(""); setRepairs(0); setFinished(false);
    const out = await execute(sql);
    if (id !== reqId.current) return;
    if (out.result) { setResult(out.result); setRunNo((n) => n + 1); setFinished(true); } else setError(out.error!);
    setPhase("idle");
  }

  async function upload(file: File | undefined) {
    if (!file || !db.current) return;
    try {
      const t = await db.current.loadCsv(file);
      setTables((prev) => [...prev.filter((x) => x.name !== "uploaded"), t]);
      setUploadNote(`Loaded ${file.name} as the table "uploaded" (${t.rows.toLocaleString()} rows). Ask about it by name.`);
    } catch (e) {
      setUploadNote(`Could not read that file: ${oneLine(e)}`);
    }
  }

  /** The new theme spreads out in a circle from the button. Falls back to an instant switch without View Transitions or with reduced motion. */
  const toggleTheme = (e: React.MouseEvent) => {
    const flip = () => {
      const dark = document.documentElement.classList.toggle("dark");
      localStorage.setItem("atd-theme", dark ? "dark" : "light");
    };
    if (!document.startViewTransition || matchMedia("(prefers-reduced-motion: reduce)").matches) return flip();
    const { clientX: x, clientY: y } = e;
    const r = Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y));
    document.startViewTransition(flip).ready.then(() =>
      document.documentElement.animate(
        { clipPath: [`circle(0px at ${x}px ${y}px)`, `circle(${r}px at ${x}px ${y}px)`] },
        { duration: 650, easing: "cubic-bezier(0.22, 1, 0.36, 1)", pseudoElement: "::view-transition-new(root)" },
      ),
    );
  };

  const step = phase === "writing" ? 0 : phase === "running" ? 1 : 2;

  return (
    <MotionConfig reducedMotion="user">
    <div className="mx-auto w-full max-w-5xl px-4 pb-16 pt-6 sm:px-6">
      <header className="flex items-center justify-between">
        <p className="font-display text-2xl">Ask the Data</p>
        <button onClick={toggleTheme} aria-label="Switch light and dark theme" className="group rounded-md border border-line p-2 transition-colors hover:border-accent hover:bg-card">
          <Moon size={16} className="transition-transform duration-500 group-hover:-rotate-12 dark:hidden" aria-hidden /><Sun size={16} className="hidden transition-transform duration-500 group-hover:rotate-90 dark:block" aria-hidden />
        </button>
      </header>

      <section className="pt-14 sm:pt-20">
        <h1 className="font-display text-5xl leading-[1.05] sm:text-7xl">
          {"Ask your data a question.".split(" ").map((w, i) => (
            <motion.span key={i} className="inline-block" initial={{ opacity: 0, y: 24, filter: "blur(6px)" }} animate={{ opacity: 1, y: 0, filter: "blur(0px)" }} transition={{ duration: 0.7, delay: 0.08 * i, ease: [0.22, 1, 0.36, 1] }}>
              {w}&nbsp;
            </motion.span>
          ))}
        </h1>
        <motion.p initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.6, delay: 0.45 }} className="mt-4 max-w-xl text-lg text-mute">Type it in plain English. An AI writes the SQL, your browser runs it, and you see the answer as a table and a chart.</motion.p>

        <motion.form initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.6, delay: 0.6, ease: [0.22, 1, 0.36, 1] }} onSubmit={(e) => { e.preventDefault(); ask(question); }} className="mt-8">
          <label htmlFor="q" className="sr-only">Your question</label>
          <div className="rounded-xl border-2 border-ink bg-card shadow-[0_0_0_0_var(--accent)] transition-[border-color,box-shadow] duration-300 focus-within:border-accent focus-within:shadow-[0_0_0_4px_color-mix(in_oklab,var(--accent)_22%,transparent)]">
            <textarea
              id="q" rows={2} maxLength={500} value={question} onChange={(e) => setQuestion(e.target.value)}
              onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); ask(question); } }}
              placeholder="For example: which 5 countries spent the most on rock music?"
              className="w-full resize-none bg-transparent px-4 pt-3 text-lg outline-none placeholder:text-mute"
            />
            <div className="flex items-center justify-between gap-3 px-3 pb-3">
              <span className="text-sm text-mute" aria-live="polite">
                {dbError ? <span className="text-warn">The database could not start: {dbError}</span> : ready ? `Database ready, ${tables.filter((t) => t.name !== "uploaded").length} tables` : "Loading the database…"}
              </span>
              <button type="submit" disabled={!ready || busy || !question.trim()} className="inline-flex items-center gap-2 rounded-lg bg-accent px-4 py-2 font-semibold text-on-accent transition-transform hover:-translate-y-px active:scale-95 disabled:opacity-50 disabled:hover:translate-y-0">
                {busy ? <Loader2 size={16} className="animate-spin" aria-hidden /> : <ArrowRight size={16} aria-hidden />} Ask
              </button>
            </div>
          </div>
        </motion.form>

        <div className="mt-4 flex flex-wrap gap-2">
          {SUGGESTIONS.map((s, i) => (
            <motion.button key={s} onClick={() => ask(s)} disabled={!ready || busy} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.4, delay: 0.75 + i * 0.05 }} className="rounded-full border border-line px-3 py-1.5 text-left text-sm transition-colors hover:border-accent hover:bg-card disabled:opacity-50">{s}</motion.button>
          ))}
        </div>

        <div className="mt-6 flex flex-wrap items-center gap-x-6 gap-y-3 text-sm">
          <label className="inline-flex cursor-pointer items-center gap-2 rounded-md border border-line px-3 py-1.5 hover:bg-card focus-within:outline-2 focus-within:outline-accent">
            <Upload size={14} aria-hidden /> Use your own CSV
            <input type="file" accept=".csv,text/csv" className="sr-only" disabled={!ready} onChange={(e) => { upload(e.target.files?.[0]); e.target.value = ""; }} />
          </label>
          <label className="inline-flex items-center gap-2">
            <input type="checkbox" checked={sendValues} onChange={(e) => setSendValues(e.target.checked)} className="size-4 accent-[var(--accent)]" />
            Send example values to the AI (better answers)
          </label>
        </div>
        <p className="mt-2 max-w-2xl text-sm text-mute">Your CSV stays in this browser. The AI only gets column names and types, plus up to 5 example values per text column if the box is ticked.</p>
        {uploadNote && <p className="mt-2 text-sm" role="status">{uploadNote}</p>}

        {history.length > 0 && (
          <div className="mt-6">
            <p className="text-sm font-semibold">Recent questions</p>
            <ul className="mt-2 flex flex-col items-start gap-1">
              {history.map((h) => (
                <li key={h}><button onClick={() => ask(h)} disabled={!ready || busy} className="text-left text-sm text-mute underline-offset-2 hover:text-ink hover:underline disabled:opacity-50">{h}</button></li>
              ))}
            </ul>
          </div>
        )}
      </section>

      <section className="mt-12" aria-live="polite">
        <AnimatePresence>
          {busy && (
            <motion.div key="progress" initial={{ opacity: 0, y: -6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} transition={{ duration: 0.25 }}>
              <ol className="flex flex-wrap gap-x-5 gap-y-1 text-sm" aria-label="Progress">
                {STEPS.map((s, i) => (
                  <li key={s} className={`inline-flex items-center gap-1.5 transition-colors duration-300 ${i === step ? "font-semibold text-accent" : i < step ? "text-mute" : "text-mute opacity-60"}`}>
                    {i < step ? (
                      <motion.span initial={{ scale: 0 }} animate={{ scale: 1 }} transition={{ type: "spring", stiffness: 500, damping: 22 }}><Check size={13} aria-hidden /></motion.span>
                    ) : i === step ? (
                      <span className="relative flex size-2"><span className="absolute inline-flex size-full animate-ping rounded-full bg-accent opacity-60" /><span className="relative inline-flex size-2 rounded-full bg-accent" /></span>
                    ) : null}
                    {s}{i === step ? "…" : ""}
                  </li>
                ))}
              </ol>
              <div className="mt-3 h-1 overflow-hidden rounded-full bg-line">
                <motion.div className="h-full rounded-full bg-accent" initial={{ width: "4%" }} animate={{ width: step === 0 ? "45%" : "85%" }} transition={{ duration: step === 0 ? 2.5 : 0.8, ease: "easeOut" }} />
              </div>
              {!sql && (
                <div className="mt-5 grid gap-2" aria-hidden>
                  {[90, 70, 80].map((w, i) => <div key={i} className="h-4 animate-pulse rounded bg-line" style={{ width: `${w}%`, animationDelay: `${i * 120}ms` }} />)}
                </div>
              )}
            </motion.div>
          )}
        </AnimatePresence>
        {error && <p role="alert" className="mt-3 rounded-lg border border-warn px-4 py-3 text-warn">{error}</p>}
        {!error && !busy && explanation && !sql && <p className="mt-3 rounded-lg border border-line bg-card px-4 py-3">{explanation}</p>}

        {sql && (
          <motion.div initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.3 }} className="mt-4 grid gap-4">
            <p className="text-lg">
              {explanation}
              {repairs > 0 && finished && <span className="ml-2 rounded-full border border-line px-2 py-0.5 align-middle text-xs text-mute">auto-fixed {repairs}x</span>}
              {demo && <span className="ml-2 rounded-full border border-line px-2 py-0.5 align-middle text-xs text-mute">demo mode</span>}
            </p>
            <SqlBox value={sql} onChange={setSql} onRun={runEdited} busy={busy} />
            {result && <ResultTable key={`t${runNo}`} result={result} />}
            {result && <ResultChart key={`c${runNo}`} result={result} chart={chart} />}
          </motion.div>
        )}
      </section>

      {ready && <div className="mt-12"><SchemaPanel tables={tables} /></div>}
    </div>
    </MotionConfig>
  );
}
