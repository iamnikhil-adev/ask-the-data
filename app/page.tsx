import App from "@/components/App";
import { Reveal } from "@/components/Reveal";
import results from "@/eval/results.json";

const pct = (x: number) => `${Math.round(x * 100)}%`;

const STEPS = [
  ["You ask", "Type a question in plain English."],
  ["The AI gets the schema", "It sees the table and column names plus a few example values, never the full data."],
  ["It writes SQL", "The reply is one SQL query and a one-line explanation."],
  ["A safety check runs", "Only a single read-only SELECT passes. Writes and file reads are blocked."],
  ["Your browser runs it", "DuckDB runs inside this page. No database server is involved."],
  ["It fixes itself", "If the query fails, the error goes back to the AI for up to 2 retries."],
];

type Results = { n: number; first_try?: number; after_repair?: number; by_difficulty?: Record<string, { n: number; first_try: number; after_repair: number }>; failures?: { question: string; reason: string }[] };

export default function Home() {
  const r = results as Results;
  return (
    <main>
      <App />
      <div className="mx-auto w-full max-w-4xl px-4 pb-16 sm:px-6">
        <section className="border-t border-line pt-10">
          <Reveal><h2 className="font-display text-4xl">How it works</h2></Reveal>
          <ol className="mt-5 grid gap-4 sm:grid-cols-2">
            {STEPS.map(([t, d], i) => (
              <Reveal as="li" key={t} delay={(i % 2) * 0.08 + Math.floor(i / 2) * 0.06} className="flex gap-3 rounded-lg border border-line bg-card p-4 transition-colors hover:border-accent">
                <span className="font-display text-2xl leading-none text-accent">{i + 1}</span>
                <span><span className="font-semibold">{t}.</span> <span className="text-mute">{d}</span></span>
              </Reveal>
            ))}
          </ol>
        </section>

        <Reveal className="mt-12 border-t border-line pt-10">
          <h2 className="font-display text-4xl">How accurate is it?</h2>
          {r.n ? (
            <>
              <p className="mt-3 max-w-2xl text-mute">
                A test of {r.n} questions about this database, each with a hand-written correct query. A question counts as right when the AI&apos;s query returns the same rows as the correct one.
              </p>
              <div className="mt-5 overflow-x-auto rounded-lg border border-line bg-card">
                <table className="tbl w-full border-collapse text-sm">
                  <thead><tr><th>Difficulty</th><th>Questions</th><th>Right first try</th><th>Right after auto-fix</th></tr></thead>
                  <tbody>
                    {Object.entries(r.by_difficulty ?? {}).map(([k, v]) => (
                      <tr key={k}><td className="capitalize">{k}</td><td>{v.n}</td><td>{pct(v.first_try)}</td><td>{pct(v.after_repair)}</td></tr>
                    ))}
                    <tr className="font-semibold"><td>All</td><td>{r.n}</td><td>{pct(r.first_try ?? 0)}</td><td>{pct(r.after_repair ?? 0)}</td></tr>
                  </tbody>
                </table>
              </div>
              {!!r.failures?.length && (
                <details className="mt-4">
                  <summary className="cursor-pointer text-sm font-semibold">Questions it got wrong</summary>
                  <ul className="mt-2 grid gap-2 text-sm">
                    {r.failures.slice(0, 5).map((f) => (
                      <li key={f.question}><span className="font-semibold">{f.question}</span> <span className="text-mute">{f.reason}</span></li>
                    ))}
                  </ul>
                </details>
              )}
            </>
          ) : (
            <p className="mt-3 text-mute">The accuracy test has not been run yet.</p>
          )}
        </Reveal>

        <Reveal><footer className="mt-12 border-t border-line pt-6 text-sm text-mute">
          Chinook is a sample database of a fictional music store.
        </footer></Reveal>
      </div>
    </main>
  );
}
