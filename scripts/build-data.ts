// Chinook (SQLite) -> snake_case parquet files + manifest.json for the prompt and the browser.
import { DuckDBInstance } from "@duckdb/node-api";
import { mkdirSync, writeFileSync } from "node:fs";

const snake = (s: string) => s.replace(/([a-z0-9])([A-Z])/g, "$1_$2").toLowerCase();
const out = "public/data";
mkdirSync(out, { recursive: true });

const db = await (await DuckDBInstance.create(":memory:")).connect();
await db.run("LOAD 'scripts/raw/sqlite_scanner.duckdb_extension'; ATTACH 'scripts/raw/chinook.sqlite' AS src (TYPE sqlite);");
const rows = async (sql: string) => (await db.runAndReadAll(sql)).getRowObjectsJson() as Record<string, any>[];

const tables = (await rows("SELECT table_name FROM duckdb_tables() WHERE database_name='src' ORDER BY 1")).map((r) => r.table_name as string);
const manifest: { tables: { name: string; rows: number; columns: { name: string; type: string; values?: string[] }[] }[] } = { tables: [] };

for (const t of tables) {
  const name = snake(t);
  const cols = await rows(`SELECT column_name, data_type FROM duckdb_columns() WHERE database_name='src' AND table_name='${t}' ORDER BY column_index`);
  const select = cols.map((c) => `"${c.column_name}" AS ${snake(c.column_name)}`).join(", ");
  await db.run(`COPY (SELECT ${select} FROM src."${t}") TO '${out}/${name}.parquet' (FORMAT parquet, COMPRESSION zstd)`);
  const count = Number((await rows(`SELECT count(*) AS n FROM src."${t}"`))[0].n);
  const columns = [];
  for (const c of cols) {
    const col = { name: snake(c.column_name), type: c.data_type as string, values: undefined as string[] | undefined };
    if (col.type === "VARCHAR") {
      const v = await rows(`SELECT DISTINCT "${c.column_name}" AS v FROM src."${t}" WHERE "${c.column_name}" IS NOT NULL ORDER BY 1 LIMIT 31`);
      if (v.length > 0 && v.length < 30) col.values = v.map((r) => String(r.v));
    }
    columns.push(col);
  }
  manifest.tables.push({ name, rows: count, columns });
}
writeFileSync(`${out}/manifest.json`, JSON.stringify(manifest));
console.log(manifest.tables.map((t) => `${t.name}:${t.rows}`).join(" "));
