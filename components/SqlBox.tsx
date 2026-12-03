"use client";
import { useState } from "react";
import { Check, Copy, Play } from "lucide-react";

export const KW = "select from where join left right inner outer full cross on group by order having limit offset with as and or not in is null like ilike between case when then else end distinct union all over partition rank row_number dense_rank desc asc count sum avg min max round year month strftime date_trunc cast".split(" ");
const TOKEN = new RegExp(`('(?:[^']|'')*')|(--[^\\n]*)|\\b(\\d+(?:\\.\\d+)?)\\b|\\b(${KW.join("|")})\\b`, "gi");

// A tiny highlighter: strings, comments, numbers and keywords. Everything else stays plain.
function highlight(sql: string) {
  const out: React.ReactNode[] = [];
  let last = 0;
  let i = 0;
  for (const m of sql.matchAll(TOKEN)) {
    if (m.index > last) out.push(sql.slice(last, m.index));
    const cls = m[1] ? "tk-str" : m[2] ? "tk-com" : m[3] ? "tk-num" : "tk-kw";
    out.push(<span key={i++} className={cls}>{m[0]}</span>);
    last = m.index + m[0].length;
  }
  out.push(sql.slice(last) + "\n");
  return out;
}

export function SqlBox({ value, onChange, onRun, busy }: { value: string; onChange: (v: string) => void; onRun: () => void; busy: boolean }) {
  const [copied, setCopied] = useState(false);
  const copy = async () => {
    await navigator.clipboard.writeText(value).catch(() => {});
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  };
  return (
    <div className="rounded-lg border border-line bg-card">
      <div className="flex items-center justify-between border-b border-line px-4 py-2">
        <h3 className="text-sm font-semibold">SQL <span className="font-normal text-mute">(you can edit it)</span></h3>
        <div className="flex gap-2">
          <button onClick={copy} className="inline-flex items-center gap-1.5 rounded-md border border-line px-2.5 py-1 text-sm hover:bg-paper">
            {copied ? <Check size={14} aria-hidden /> : <Copy size={14} aria-hidden />}
            {copied ? "Copied" : "Copy"}
          </button>
          <button onClick={onRun} disabled={busy} className="inline-flex items-center gap-1.5 rounded-md bg-accent px-2.5 py-1 text-sm font-medium text-on-accent disabled:opacity-50">
            <Play size={14} aria-hidden /> Run
          </button>
        </div>
      </div>
      <div className="relative">
        <pre aria-hidden className="sql-layer m-0">{highlight(value)}</pre>
        <textarea
          aria-label="SQL query"
          spellCheck={false}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          onKeyDown={(e) => { if ((e.ctrlKey || e.metaKey) && e.key === "Enter") onRun(); }}
          className="sql-layer absolute inset-0 h-full w-full resize-none overflow-hidden bg-transparent text-transparent caret-ink outline-none focus-visible:outline-2 focus-visible:outline-accent"
        />
      </div>
    </div>
  );
}
