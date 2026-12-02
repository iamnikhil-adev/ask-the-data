import type { Table } from "@/lib/schema";

/** A collapsible list of tables and columns, so people know what they can ask about. */
export function SchemaPanel({ tables }: { tables: Table[] }) {
  return (
    <details className="rounded-lg border border-line bg-card">
      <summary className="cursor-pointer px-4 py-3 text-sm font-semibold">What is in the database? <span className="font-normal text-mute">{tables.length} tables</span></summary>
      <div className="grid gap-4 border-t border-line p-4 sm:grid-cols-2">
        {tables.map((t) => (
          <div key={t.name}>
            <p className="font-mono text-sm font-semibold">{t.name} <span className="font-sans font-normal text-mute">{t.rows.toLocaleString()} rows</span></p>
            <p className="mt-1 text-sm leading-relaxed text-mute">{t.columns.map((c) => c.name).join(", ")}</p>
          </div>
        ))}
      </div>
    </details>
  );
}
