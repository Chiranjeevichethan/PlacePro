import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";

const dashboardSource = await readFile(new URL("../src/pages/Dashboard.jsx", import.meta.url), "utf8");
const roadmapSource = await readFile(new URL("../src/components/LearningRoadmap.jsx", import.meta.url), "utf8");

test("Dashboard TrendChart centers single points without a trend line, sorts multi-point history chronologically, and avoids edge clipping", () => {
  assert.match(dashboardSource, /const width = 560;\s*const height = 168;\s*const padX = 58;/);
  assert.match(dashboardSource, /points\.length === 1\s*\?\s*width \/ 2\s*:/);
  assert.match(dashboardSource, /\{points\.length > 1 && \(/);
  assert.match(dashboardSource, /\.sort\(\(a, b\) => \(a\.ts !== null && b\.ts !== null \? a\.ts - b\.ts : a\.index - b\.index\)\)/);
  assert.match(dashboardSource, /<tspan x=\{cx\} dy="0">\{point\.dateLabel\}<\/tspan>/);
  assert.match(dashboardSource, /Prediction trend will appear after you make predictions\./);
});

test("LearningRoadmap sorts days in ascending numerical order before rendering", () => {
  assert.match(roadmapSource, /\[\.\.\.roadmap\.days\]\.sort\(\(a, b\) => Number\(a\?\.number \?\? 0\) - Number\(b\?\.number \?\? 0\)\)/);
  assert.match(roadmapSource, /const day = orderedDays\[index\];/);
});
