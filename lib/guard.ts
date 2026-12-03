export type Guarded = { ok: true; sql: string } | { ok: false; reason: string };

const BANNED = "INSERT UPDATE DELETE DROP ALTER CREATE ATTACH DETACH COPY EXPORT IMPORT INSTALL LOAD PRAGMA SET CALL CHECKPOINT VACUUM".split(" ");
// query()/query_table() run SQL built from strings, so they could rebuild any banned statement; *_scan and read_* read files.
const FILE_FUNCS = /\b(read_\w+|\w+_scan|glob|sniff_csv|query|query_table|getenv|current_setting)\b/i;
const BAD_LITERAL = /:\/\/|\.(csv|parquet|json)$/i;

/** One pass over the SQL. Drops comments. `masked` also blanks string literals and quoted names so keyword checks only see real code. */
function scan(sql: string) {
  let clean = "";
  let masked = "";
  const literals: string[] = [];
  for (let i = 0; i < sql.length; ) {
    const c = sql[i];
    if (c === "-" && sql[i + 1] === "-") {
      while (i < sql.length && sql[i] !== "\n") i++;
      clean += " ";
      masked += " ";
    } else if (c === "/" && sql[i + 1] === "*") {
      const end = sql.indexOf("*/", i + 2);
      i = end < 0 ? sql.length : end + 2;
      clean += " ";
      masked += " ";
    } else if (c === "'" || c === '"') {
      let j = i + 1;
      while (j < sql.length && !(sql[j] === c && sql[j + 1] !== c)) j += sql[j] === c ? 2 : 1;
      literals.push(sql.slice(i + 1, j).replace(new RegExp(c + c, "g"), c)); // double-quoted names can hold a file path too
      clean += sql.slice(i, j + 1);
      masked += c + c;
      i = j + 1;
    } else {
      clean += c;
      masked += c;
      i++;
    }
  }
  return { clean, masked, literals };
}

export function guard(input: string): Guarded {
  const { clean, masked, literals } = scan(input);
  const code = masked.trim().replace(/;\s*$/, "").trim();
  const no = (reason: string): Guarded => ({ ok: false, reason });
  if (!code) return no("The query is empty.");
  if (code.includes(";")) return no("Only one query at a time is allowed.");
  if (!/^(select|with)\b/i.test(code)) return no("Only read-only SELECT queries are allowed.");
  const word = BANNED.find((w) => new RegExp(`\\b${w}\\b`, "i").test(code));
  if (word) return no(`Only read-only SELECT queries are allowed (found ${word}).`);
  if (FILE_FUNCS.test(code) || literals.some((l) => BAD_LITERAL.test(l.trim()))) return no("Reading files or web addresses is not allowed.");
  return { ok: true, sql: clean.trim().replace(/;\s*$/, "").trim() };
}
