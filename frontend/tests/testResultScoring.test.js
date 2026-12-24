import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";

const testResultSource = await readFile(new URL("../src/components/TestResult.jsx", import.meta.url), "utf8");

test("TestResult clearly explains difficulty-weighted scoring alongside Correct / Total counts", () => {
  assert.match(testResultSource, /Weighted Score/);
  assert.match(testResultSource, /Score is weighted by question difficulty \(Easy: 1 pt, Medium: 2 pts, Hard: 3 pts\)/);
  assert.match(testResultSource, /Correct \/ Total/);
});
