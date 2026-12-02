export type Column = { name: string; type: string; values?: string[] };
export type Table = { name: string; rows: number; columns: Column[] };

// Columns that identify people never get sample values sent to the model.
const PRIVATE = /address|phone|fax|email|postal|first_name|last_name|birth|company|composer/;

/** One line per table, then example values for low-cardinality text columns. Sent to the model with every question. */
const id = (n: string) => (/^[a-z_][a-z0-9_]*$/i.test(n) ? n : `"${n.replace(/"/g, '""')}"`);

export function schemaText(tables: Table[]): string {
  const lines = tables.map((t) => `${t.name}(${t.columns.map((c) => `${id(c.name)} ${c.type}`).join(", ")}) -- ${t.rows} rows`);
  const values = tables.flatMap((t) =>
    t.columns
      .filter((c) => c.values?.length && !PRIVATE.test(c.name))
      .map((c) => `${t.name}.${id(c.name)}:${c.values!.map((v) => `'${v.replace(/'/g, "''")}'`).join(", ")}`),
  );
  return lines.join("\n") + (values.length ? "\n\nExample values (use these exact spellings):\n" + values.join("\n") : "");
}
