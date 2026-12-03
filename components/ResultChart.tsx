"use client";
import { useReducedMotion } from "motion/react";
import { Bar, BarChart, CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import type { Result } from "@/lib/db";
import type { Chart } from "@/lib/llm";

/** Returns null (no chart) unless both columns exist and y is numeric, so a bad model suggestion never crashes the page. */
export function ResultChart({ result, chart }: { result: Result; chart: Chart }) {
  const still = useReducedMotion(); // hook must run before the early returns
  if (chart.type === "none") return null;
  const xi = result.columns.indexOf(chart.x);
  const yi = result.columns.indexOf(chart.y);
  if (xi < 0 || yi < 0 || result.rows.length < 2) return null;
  const rows = result.rows.slice(0, 30);
  if (!rows.every((r) => typeof r[yi] === "number")) return null;
  const data = rows.map((r) => ({ x: String(r[xi]), y: r[yi] as number }));
  const axis = { stroke: "var(--mute)", fontSize: 12, tickLine: false } as const;
  const common = { data, margin: { top: 8, right: 8, bottom: 8, left: 0 } };
  const grid = <CartesianGrid stroke="var(--line)" vertical={false} />;
  const tip = <Tooltip contentStyle={{ background: "var(--card)", border: "1px solid var(--line)", borderRadius: 8, color: "var(--ink)" }} cursor={{ fill: "var(--line)", opacity: 0.4 }} />;
  const many = data.length > 8;
  return (
    <div className="rise-in rounded-lg border border-line bg-card p-4" style={{ animationDelay: "120ms" }}>
      <h3 className="mb-3 text-sm font-semibold">{chart.y} by {chart.x}</h3>
      <div role="img" aria-label={`${chart.type} chart of ${chart.y} by ${chart.x}`}>
        <ResponsiveContainer width="100%" height={280}>
          {chart.type === "line" ? (
            <LineChart {...common}>
              {grid}<XAxis dataKey="x" {...axis} /><YAxis {...axis} width={56} />{tip}
              <Line dataKey="y" stroke="var(--accent)" strokeWidth={2.5} dot={data.length < 25} isAnimationActive={!still} animationDuration={1100} animationEasing="ease-out" />
            </LineChart>
          ) : (
            <BarChart {...common}>
              {grid}
              <XAxis dataKey="x" {...axis} interval={0} angle={many ? -35 : 0} textAnchor={many ? "end" : "middle"} height={many ? 80 : 30} />
              <YAxis {...axis} width={56} />{tip}
              <Bar dataKey="y" fill="var(--accent)" radius={[3, 3, 0, 0]} isAnimationActive={!still} animationDuration={800} animationEasing="ease-out" />
            </BarChart>
          )}
        </ResponsiveContainer>
      </div>
    </div>
  );
}
