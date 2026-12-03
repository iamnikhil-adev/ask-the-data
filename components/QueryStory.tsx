"use client";
import { useRef } from "react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { useGSAP } from "@gsap/react";
import { ShieldCheck } from "lucide-react";
import { KW } from "./SqlBox";

gsap.registerPlugin(ScrollTrigger, useGSAP);

const STEPS = [
  ["You ask", "Type a question in plain English."],
  ["The AI gets the schema", "It sees table and column names plus a few example values, never the full data."],
  ["It writes SQL", "The reply is one SQL query and a one-line explanation."],
  ["A safety check runs", "Only a single read-only SELECT passes. Writes and file reads are blocked."],
  ["Your browser runs it", "DuckDB runs inside this page. No database server is involved."],
  ["It fixes itself", "If the query fails, the error goes back to the AI for up to 2 retries."],
];

// A real run from the live site, so the story shows exactly what the app does.
const QUESTION = "Which 5 countries spent the most on rock music?";
const TABLES = ["customer", "invoice", "invoice_line", "track", "genre", "album", "artist", "employee", "playlist", "media_type", "playlist_track"];
const USED = new Set(TABLES.slice(0, 5));
const SQL = "SELECT c.country, round(sum(il.unit_price * il.quantity), 2) AS total FROM invoice i JOIN customer c ON c.customer_id = i.customer_id JOIN invoice_line il ON il.invoice_id = i.invoice_id JOIN track t ON t.track_id = il.track_id JOIN genre g ON g.genre_id = t.genre_id WHERE g.name = 'Rock' GROUP BY c.country ORDER BY total DESC LIMIT 5";
const ROWS: [string, number][] = [["USA", 155.43], ["Canada", 105.93], ["Brazil", 80.19], ["France", 64.35], ["Germany", 61.38]];
const KEYWORDS = new Set(KW);

/** "How it works" told as one query being built: pinned and scrubbed by scroll on wide screens, played once on phones, static with reduced motion. */
export function QueryStory() {
  const root = useRef<HTMLElement>(null);

  useGSAP(() => {
    const q = gsap.utils.selector(root);
    const mm = gsap.matchMedia();

    const build = (tl: gsap.core.Timeline) => {
      const steps = q("[data-step]");
      const at = (i: number) => {
        tl.to(steps[i], { opacity: 1, duration: 0.3 }, `s${i}`);
        if (i) tl.to(steps[i - 1], { opacity: 0.35, duration: 0.3 }, `s${i}`);
      };
      tl.addLabel("s0");
      at(0);
      tl.from(q("[data-q] span"), { opacity: 0, duration: 0.05, stagger: 0.02 }, "s0");
      tl.addLabel("s1");
      at(1);
      tl.to(q("[data-used]"), { opacity: 1, borderColor: "var(--accent)", color: "var(--accent)", duration: 0.3, stagger: 0.08 }, "s1");
      tl.addLabel("s2");
      at(2);
      tl.from(q("[data-sql] span"), { opacity: 0, y: 6, duration: 0.1, stagger: 0.025 }, "s2");
      tl.addLabel("s3");
      at(3);
      tl.from(q("[data-guard]"), { opacity: 0, scale: 0.94, duration: 0.4, ease: "back.out(2)" }, "s3");
      tl.from(q("[data-blocked] s"), { opacity: 0, x: -8, duration: 0.2, stagger: 0.08 }, "s3+=0.2");
      tl.addLabel("s4");
      at(4);
      tl.from(q("[data-row]"), { opacity: 0, y: 14, duration: 0.25, stagger: 0.1 }, "s4");
      tl.from(q("[data-bar]"), { scaleX: 0, duration: 0.5, stagger: 0.1, ease: "power2.out" }, "s4+=0.1");
      tl.addLabel("s5");
      at(5);
      tl.from(q("[data-err]"), { opacity: 0, x: -10, duration: 0.3 }, "s5");
      tl.to(q("[data-err] code"), { textDecorationColor: "var(--warn)", opacity: 0.45, duration: 0.3 }, "s5+=0.4");
      tl.from(q("[data-fix]"), { opacity: 0, x: -10, duration: 0.3 }, "s5+=0.6");
      return tl;
    };

    // Wide screens: the console stays pinned while scrolling plays the query forward and backward.
    mm.add("(min-width: 900px) and (prefers-reduced-motion: no-preference)", () => {
      gsap.set(q("[data-step]"), { opacity: 0.35 });
      const tl = build(gsap.timeline({ scrollTrigger: { trigger: q("[data-pin]")[0], pin: true, start: "center center", end: "+=2400", scrub: 0.6 } }));
      tl.fromTo(q("[data-rail]"), { scaleY: 0 }, { scaleY: 1, ease: "none", duration: tl.duration() }, 0);
    });

    // Phones: no pinning, the story plays once when the console scrolls into view.
    mm.add("(max-width: 899px) and (prefers-reduced-motion: no-preference)", () => {
      const tl = build(gsap.timeline({ scrollTrigger: { trigger: q("[data-console]")[0], start: "top 75%" } }));
      tl.timeScale(tl.duration() / 3.5); // whole story in about 3.5 seconds
    });
  }, { scope: root });

  return (
    <section ref={root} className="border-t border-line pt-10" aria-labelledby="how">
      <div data-pin className="grid items-center gap-10 py-6 min-[900px]:min-h-[86vh] min-[900px]:grid-cols-[0.9fr_1.1fr]">
        <div>
          <h2 id="how" className="font-display text-5xl">How it works</h2>
          <div className="relative mt-6 pl-6">
            <span aria-hidden className="absolute left-0 top-1 h-[calc(100%-0.5rem)] w-px bg-line" />
            <span aria-hidden data-rail className="absolute left-0 top-1 h-[calc(100%-0.5rem)] w-px origin-top bg-violet" />
            <ol className="grid gap-4">
              {STEPS.map(([t, d], i) => (
                <li key={t} data-step className="flex gap-3">
                  <span className="w-5 shrink-0 font-display text-2xl leading-none text-accent">{i + 1}</span>
                  <span><span className="font-semibold">{t}.</span> <span className="text-mute">{d}</span></span>
                </li>
              ))}
            </ol>
          </div>
        </div>

        <div data-console className="overflow-hidden rounded-2xl border border-line bg-card text-sm shadow-[0_30px_80px_-40px_color-mix(in_oklab,var(--accent)_55%,transparent)]" aria-label="Example: one question answered step by step">
          <p data-q className="border-b border-line px-5 py-4 text-lg" aria-label={QUESTION}>
            {[...QUESTION].map((c, i) => <span key={i} aria-hidden>{c}</span>)}
          </p>
          <div className="flex flex-wrap gap-1.5 border-b border-line px-5 py-3">
            {TABLES.map((t) => (
              <span key={t} {...(USED.has(t) ? { "data-used": "" } : {})} className="rounded-md border border-line px-2 py-0.5 font-mono text-xs text-mute opacity-50">{t}</span>
            ))}
          </div>
          <p data-sql className="border-b border-line px-5 py-4 font-mono text-[0.78rem] leading-relaxed">
            {SQL.split(" ").map((w, i) => (
              <span key={i} className={`inline-block ${KEYWORDS.has(w.toLowerCase()) ? "tk-kw" : w.startsWith("'") ? "tk-str" : ""}`}>{w}&nbsp;</span>
            ))}
          </p>
          <div className="flex flex-wrap items-center gap-x-4 gap-y-2 border-b border-line px-5 py-3">
            <span data-guard className="inline-flex items-center gap-1.5 font-semibold text-accent"><ShieldCheck size={16} aria-hidden /> Read-only SELECT, allowed</span>
            <span data-blocked className="inline-flex gap-2 font-mono text-xs text-violet">
              {["DROP", "COPY", "ATTACH", "read_csv"].map((k) => <s key={k}>{k}</s>)}
            </span>
          </div>
          <table className="w-full text-sm">
            <tbody>
              {ROWS.map(([c, v]) => (
                <tr key={c} data-row className="border-b border-line last:border-0">
                  <td className="w-24 px-5 py-2">{c}</td>
                  <td className="py-2 pr-3"><span data-bar className="block h-2 origin-left rounded-full bg-accent" style={{ width: `${(v / ROWS[0][1]) * 100}%` }} /></td>
                  <td className="w-20 px-5 py-2 text-right tabular-nums">{v.toFixed(2)}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <div className="grid gap-1 border-t border-line bg-paper/40 px-5 py-3 font-mono text-xs">
            <p data-err className="text-warn"><code className="line-through decoration-transparent">Error: column &quot;totl&quot; not found</code></p>
            <p data-fix className="text-accent">Sent back to the AI, fixed to &quot;total&quot;, run again</p>
          </div>
        </div>
      </div>
    </section>
  );
}
