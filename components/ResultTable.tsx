import { Download } from "lucide-react";
import type { Result } from "@/lib/db";

const SHOWN = 100;

const csvCell = (v: unknown) => {
  const s = v === null || v === undefined ? "" : String(v);
  return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
};

function download(r: Result) {
  const text = [r.columns, ...r.rows].map((row) => row.map(csvCell).join(",")).join("\n");
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([text], { type: "text/csv" }));
  a.download = "result.csv";
  a.click();
  URL.revokeObjectURL(a.href);
}

export function ResultTable({ result }: { result: Result }) {
  const { columns, rows, truncated } = result;
  return (
    <div className="rise-in rounded-lg border border-line bg-card">
      <div className="flex items-center justify-between gap-3 border-b border-line px-4 py-2">
        <h3 className="text-sm font-semibold">
          Result <span className="font-normal text-mute">{rows.length}{truncated ? "+" : ""} {rows.length === 1 ? "row" : "rows"}</span>
        </h3>
        <button onClick={() => download(result)} className="inline-flex items-center gap-1.5 rounded-md border border-line px-2.5 py-1 text-sm hover:bg-paper">
          <Download size={14} aria-hidden /> Download CSV
        </button>
      </div>
      {/* the table scrolls sideways inside this box, never the page */}
      <div className="max-h-96 overflow-auto" tabIndex={0} role="region" aria-label="Result table">
        <table className="tbl w-full border-collapse text-sm">
          <thead>
            <tr>{columns.map((c, i) => <th key={i} className={typeof rows[0]?.[i] === "number" ? "num" : ""}>{c}</th>)}</tr>
          </thead>
          <tbody>
            {rows.slice(0, SHOWN).map((row, i) => (
              <tr key={i} className="row-in" style={{ animationDelay: `${Math.min(i, 20) * 25}ms` }}>
                {row.map((v, j) => (
                  <td key={j} className={typeof v === "number" ? "num" : ""}>{v === null ? <span className="text-mute">null</span> : String(v)}</td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {(rows.length > SHOWN || truncated) && (
        <p className="border-t border-line px-4 py-2 text-sm text-mute">
          {rows.length > SHOWN ? `Showing the first ${SHOWN} rows. ` : ""}
          {truncated ? "The result was cut at 1,000 rows. " : ""}Download the CSV to get {truncated ? "those rows" : "all of them"}.
        </p>
      )}
    </div>
  );
}
