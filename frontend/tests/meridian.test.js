import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";

const prediction = await readFile(new URL("../src/pages/Prediction.jsx", import.meta.url), "utf8");
const salary = await readFile(new URL("../src/pages/SalaryPrediction.jsx", import.meta.url), "utf8");
const readiness = await readFile(new URL("../src/pages/CareerReadiness.jsx", import.meta.url), "utf8");
const timer = await readFile(new URL("../src/components/TestTimer.jsx", import.meta.url), "utf8");
const logo = await readFile(new URL("../src/components/Logo.jsx", import.meta.url), "utf8");

test("Meridian Placement & Salary preserve model contracts, arc meter, and Reset to profile", () => {
  assert.match(prediction, /className="meridian-arc-meter"/);
  assert.match(prediction, /prediction\.confidence !== prediction\.probability/);
  assert.match(salary, /Reset to profile/);
  assert.match(salary, /meridian-ink-result/);
});

test("Meridian Career Readiness, TestTimer, and Logo enforce collapsible rationale, SR milestones, and mortarboard mark", () => {
  assert.match(readiness, /className="meridian-why-disclosure"/);
  assert.match(timer, /safe <= 60 \? "critical" : safe <= 300 \? "warning" : "normal"/);
  assert.match(timer, /5 minutes remaining\./);
  assert.match(timer, /1 minute remaining\./);
  assert.match(logo, /const capFill = onInk \? "#FFFFFF" : "#0B1230"/);
  assert.match(logo, /const barFill = onInk \? "#59E0CF" : "#0F8F7E"/);
});
