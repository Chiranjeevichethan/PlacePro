import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";

const cssSource = await readFile(new URL("../src/App.css", import.meta.url), "utf8");
const predictionSource = await readFile(new URL("../src/pages/Prediction.jsx", import.meta.url), "utf8");
const salarySource = await readFile(new URL("../src/pages/SalaryPrediction.jsx", import.meta.url), "utf8");

test("Signature Design System defines navy/cobalt tokens, tabular numerals, and reduced-motion accessibility", () => {
  assert.match(cssSource, /--navy:\s*#0f172a;/);
  assert.match(cssSource, /--primary:\s*#2356a8;/);
  assert.match(cssSource, /font-variant-numeric:\s*tabular-nums;/);
  assert.match(cssSource, /@media\s*\(prefers-reduced-motion:\s*reduce\)/);
  assert.match(cssSource, /border-bottom:\s*1px solid var\(--border\);/);
});

test("Prediction and SalaryPrediction disclose branch model normalization without modifying canonical profile", () => {
  assert.match(predictionSource, /Model compatibility: your Student Profile branch/);
  assert.match(salarySource, /Model compatibility: your Student Profile branch/);
});
