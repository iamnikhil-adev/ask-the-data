import { test } from "node:test";
import assert from "node:assert/strict";
import { guard } from "./guard.ts";

const ok = (s: string) => assert.equal(guard(s).ok, true, s);
const bad = (s: string) => assert.equal(guard(s).ok, false, s);

test("plain SELECT and WITH pass", () => {
  ok("SELECT * FROM track");
  ok("with a as (select 1) select * from a;");
});
test("words inside names and strings are fine", () => {
  ok("SELECT update_date, created FROM t");
  ok("SELECT * FROM t WHERE x = 'delete' AND y = 'drop table; --'");
  ok('SELECT "set" FROM t');
});
test("more than one statement is rejected", () => bad("SELECT 1; SELECT 2"));
test("write and admin statements are rejected", () => {
  bad("DROP TABLE track");
  bad("drop table track");
  bad("COPY track TO 'x'");
  bad("SELECT 1 UNION SELECT 2; DELETE FROM track");
  bad("SET enable_external_access = true");
});
test("file readers are rejected", () => {
  bad("SELECT * FROM read_csv('x')");
  bad("SELECT * FROM read_parquet ('x')");
  bad("SELECT * FROM 'data.parquet'");
  bad("SELECT * FROM 'https://example.com/a'");
});
test("a statement hidden behind a comment is still caught", () => {
  bad("SELECT 1 -- ok\n; DROP TABLE t");
  bad("SELECT 1 /* x */; DROP TABLE t");
  assert.deepEqual(guard("SELECT 1 -- note\n"), { ok: true, sql: "SELECT 1" });
});
test("non-select and empty are rejected", () => {
  bad("");
  bad("-- only a comment");
  bad("EXPLAIN SELECT 1");
});
test("file paths in double quotes and string-built SQL are rejected", () => {
  bad('SELECT * FROM "https://example.com/a"');
  bad('SELECT * FROM "data.parquet"');
  bad("SELECT * FROM query('DROP TABLE t')");
  bad("SELECT * FROM query_table('t')");
  bad("SELECT * FROM parquet_scan('x')");
  bad("SELECT getenv('HOME')");
});
