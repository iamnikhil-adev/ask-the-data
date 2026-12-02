export type Cell = string | number | bigint | boolean | null | Date | undefined;

const norm = (v: Cell): string => {
  if (v === null || v === undefined) return "null";
  if (typeof v === "number" || typeof v === "bigint") return String(Math.round(Number(v) * 100) / 100);
  if (v instanceof Date) return v.toISOString();
  const s = String(v).trim();
  return /^-?\d+(\.\d+)?$/.test(s) ? String(Math.round(Number(s) * 100) / 100) : s;
};

/** True when the gold SQL has a top-level ORDER BY, so row order is part of the answer. */
export function hasOuterOrderBy(sql: string): boolean {
  let depth = 0;
  const s = sql.replace(/'(?:[^']|'')*'/g, "''").toLowerCase();
  for (let i = 0; i < s.length; i++) {
    if (s[i] === "(") depth++;
    else if (s[i] === ")") depth--;
    else if (depth === 0 && /^order\s+by\b/.test(s.slice(i)) && (i === 0 || /\W/.test(s[i - 1]))) return true;
  }
  return false;
}

/** Same rows, ignoring column names; order only counts when `ordered`. Numbers round to 2 decimals, strings are trimmed. */
export function sameResult(gold: Cell[][], got: Cell[][], ordered: boolean): boolean {
  if (gold.length !== got.length) return false;
  const key = (r: Cell[]) => JSON.stringify(r.map(norm));
  const a = gold.map(key);
  const b = got.map(key);
  if (!ordered) { a.sort(); b.sort(); }
  return a.every((k, i) => k === b[i]);
}
