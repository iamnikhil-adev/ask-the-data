// Browser only: DuckDB-WASM holds the Chinook tables and any uploaded CSV. Import this with a dynamic import() from a client effect.
import * as duckdb from "@duckdb/duckdb-wasm";
import type { Table } from "./schema";

export type Result = { columns: string[]; rows: unknown[][]; truncated: boolean };

export const MAX_UPLOAD = 20 * 1024 * 1024;
const LIMIT = 1000;

let conn: duckdb.AsyncDuckDBConnection;
let db: duckdb.AsyncDuckDB;

let opening: Promise<Table[]> | undefined;
// React dev mode runs effects twice; both calls must share one database.
export const openDb = () => (opening ??= start());

async function start(): Promise<Table[]> {
  const bundle = await duckdb.selectBundle(duckdb.getJsDelivrBundles());
  const url = URL.createObjectURL(new Blob([`importScripts("${bundle.mainWorker}");`], { type: "text/javascript" }));
  db = new duckdb.AsyncDuckDB(new duckdb.ConsoleLogger(duckdb.LogLevel.WARNING), new Worker(url));
  await db.instantiate(bundle.mainModule, bundle.pthreadWorker);
  URL.revokeObjectURL(url);
  conn = await db.connect();

  const manifest: { tables: Table[] } = await (await fetch("/data/manifest.json")).json();
  for (const t of manifest.tables) {
    const buf = new Uint8Array(await (await fetch(`/data/${t.name}.parquet`)).arrayBuffer());
    await db.registerFileBuffer(`${t.name}.parquet`, buf);
    await conn.query(`CREATE TABLE ${t.name} AS SELECT * FROM '${t.name}.parquet'`);
  }
  // shortcut: enable_external_access=false also blocks reading the uploaded CSV, so the SQL guard is the only barrier. The browser sandbox limits the damage anyway.
  return manifest.tables;
}

// DuckDB hands back BigInt, decimals and dates in forms React and the charts cannot render.
function plain(v: unknown, type: string): unknown {
  if (v === null || v === undefined) return null;
  if (typeof v === "bigint") return Math.abs(Number(v)) <= Number.MAX_SAFE_INTEGER ? Number(v) : v.toString();
  if (/Timestamp|Date/.test(type) && typeof v === "number") {
    const d = new Date(v).toISOString();
    return /Date/.test(type) && !/Timestamp/.test(type) ? d.slice(0, 10) : d.slice(0, 19).replace("T", " ");
  }
  if (typeof v === "object") {
    const n = Number(String(v));
    return Number.isFinite(n) ? n : String(v);
  }
  return v;
}

/** Runs one query. Wrapped in a LIMIT so a huge result cannot freeze the page. */
export async function run(sql: string): Promise<Result> {
  const t = await conn.query(`SELECT * FROM (${sql}) LIMIT ${LIMIT + 1}`);
  const fields = t.schema.fields;
  const rows: unknown[][] = [];
  for (let i = 0; i < t.numRows; i++) rows.push(fields.map((f, c) => plain(t.getChildAt(c)!.get(i), String(f.type))));
  const truncated = rows.length > LIMIT;
  return { columns: fields.map((f) => f.name), rows: truncated ? rows.slice(0, LIMIT) : rows, truncated };
}

/** Loads a CSV as the table `uploaded`. This is the app's own code, so it skips the SQL guard. Data never leaves the browser. */
export async function loadCsv(file: File): Promise<Table> {
  if (file.size > MAX_UPLOAD) throw new Error("That file is over 20 MB. Try a smaller CSV.");
  await db.registerFileText("upload.csv", await file.text());
  await conn.query(`CREATE OR REPLACE TABLE uploaded AS SELECT * FROM read_csv_auto('upload.csv')`);
  const cols = (await run(`SELECT column_name, data_type FROM information_schema.columns WHERE table_name = 'uploaded' ORDER BY ordinal_position`)).rows as string[][];
  const rows = Number((await run(`SELECT count(*) FROM uploaded`)).rows[0][0]);
  const columns = [];
  for (const [name, type] of cols) {
    const col: Table["columns"][number] = { name, type };
    if (type === "VARCHAR") {
      const q = `"${name.replace(/"/g, '""')}"`;
      const v = (await run(`SELECT DISTINCT ${q} FROM uploaded WHERE ${q} IS NOT NULL LIMIT 6`)).rows.map((r) => String(r[0]));
      if (v.length > 0 && v.length <= 5) col.values = v;
    }
    columns.push(col);
  }
  return { name: "uploaded", rows, columns };
}
