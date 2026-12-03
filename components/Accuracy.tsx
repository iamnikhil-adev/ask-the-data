"use client";
import { useRef } from "react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { useGSAP } from "@gsap/react";
import CountUp from "./CountUp";

gsap.registerPlugin(ScrollTrigger, useGSAP);

export type Results = { n: number; first_try?: number; after_repair?: number; by_difficulty?: Record<string, { n: number; first_try: number; after_repair: number }>; failures?: { question: string; reason: string }[] };

const pct = (x: number) => Math.round(x * 100);

/** Eval results: the overall score rolls up like an odometer, and each difficulty bar fills when it scrolls into view. */
export function Accuracy({ r }: { r: Results }) {
  const root = useRef<HTMLElement>(null);
  useGSAP(() => {
    gsap.matchMedia().add("(prefers-reduced-motion: no-preference)", () => {
      gsap.from(gsap.utils.toArray<HTMLElement>("[data-fill]", root.current), {
        scaleX: 0, duration: 1.2, ease: "expo.out", stagger: 0.15,
        scrollTrigger: { trigger: root.current, start: "top 70%" },
      });
    });
  }, { scope: root });

  if (!r.n) return <section className="mt-12 border-t border-line pt-10"><h2 className="font-display text-5xl">How accurate is it?</h2><p className="mt-3 text-mute">The accuracy test has not been run yet.</p></section>;
  const levels = Object.entries(r.by_difficulty ?? {});
  return (
    <section ref={root} className="mt-12 border-t border-line pt-10" aria-labelledby="acc">
      <div className="grid gap-10 md:grid-cols-[1fr_1.2fr] md:items-end">
        <div>
          <h2 id="acc" className="font-display text-5xl">How accurate is it?</h2>
          <p className="mt-4 font-display text-8xl leading-none text-accent"><CountUp to={pct(r.first_try ?? 0)} mode="roll" easing="spring" duration={1.6} suffix="%" /></p>
          <p className="mt-3 max-w-md text-mute">
            right on the first try, across {r.n} test questions with hand-written correct queries. A question counts as right when the AI&apos;s query returns the same rows. After auto-fix: {pct(r.after_repair ?? 0)}%.
          </p>
        </div>
        <ul className="grid gap-5" aria-label="Accuracy by difficulty">
          {levels.map(([k, v]) => (
            <li key={k}>
              <div className="flex justify-between text-sm"><span className="capitalize">{k} <span className="text-mute">({v.n} questions)</span></span><span className="tabular-nums">{pct(v.first_try)}%</span></div>
              <div className="mt-2 h-2.5 overflow-hidden rounded-full bg-line">
                <div data-fill className="h-full origin-left rounded-full" style={{ width: `${pct(v.first_try)}%`, background: "linear-gradient(90deg, var(--accent), var(--violet))" }} />
              </div>
            </li>
          ))}
        </ul>
      </div>
      {!!r.failures?.length && (
        <details className="mt-8">
          <summary className="cursor-pointer text-sm font-semibold">Questions it got wrong</summary>
          <ul className="mt-2 grid gap-2 text-sm">
            {r.failures.slice(0, 5).map((f) => (
              <li key={f.question}><span className="font-semibold">{f.question}</span> <span className="text-mute">{f.reason}</span></li>
            ))}
          </ul>
        </details>
      )}
    </section>
  );
}
