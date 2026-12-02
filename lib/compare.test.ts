import { test } from "node:test";
import assert from "node:assert/strict";
import { hasOuterOrderBy, sameResult } from "./compare.ts";

test("order does not matter when unordered", () => {
  assert.ok(sameResult([[1, "a"], [2, "b"]], [[2, "b"], [1, "a"]], false));
});
test("order matters when ordered", () => {
  assert.ok(!sameResult([[1], [2]], [[2], [1]], true));
  assert.ok(sameResult([[1], [2]], [[1], [2]], true));
});
test("floats round to 2 decimals, strings trim, bigint equals number", () => {
  assert.ok(sameResult([[1.004, " x"]], [[1, "x"]], false));
  assert.ok(sameResult([[BigInt(5)]], [[5]], false));
  assert.ok(!sameResult([[1.02]], [[1]], false));
});
test("different row counts or values fail", () => {
  assert.ok(!sameResult([[1]], [[1], [1]], false));
  assert.ok(!sameResult([[1, 2]], [[1, 3]], false));
});
test("outer ORDER BY detection ignores subqueries and strings", () => {
  assert.ok(hasOuterOrderBy("select a from t order by a"));
  assert.ok(!hasOuterOrderBy("select * from (select a from t order by a limit 3)"));
  assert.ok(!hasOuterOrderBy("select 'order by' from t"));
});
