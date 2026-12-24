import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";

const perfSource = await readFile(new URL("../src/pages/PerformanceAnalysis.jsx", import.meta.url), "utf8");
const cssSource = await readFile(new URL("../src/App.css", import.meta.url), "utf8");

test("HistoryChart uses compact viewBox, safe horizontal padding, and centered single-point layout", () => {
  assert.match(perfSource, /const width = 560;\s*const height = 168;\s*const padX = 58;/);
  assert.match(perfSource, /points\.length === 1\s*\?\s*width \/ 2\s*:/);
  assert.match(perfSource, /\{points\.length > 1 && \(/);
  assert.match(perfSource, /formatChartDateParts/);
  assert.match(perfSource, /<tspan x=\{cx\} dy="0">\{point\.dateLabel\}<\/tspan>/);
  assert.match(perfSource, /<tspan x=\{cx\} dy="12" className="chart-sublabel">/);
});

test("App.css constrains .analysis-card .trend-chart width so SVG labels never scale oversized", () => {
  assert.match(cssSource, /\.analysis-card \.trend-chart\s*\{[\s\S]*?max-width:\s*620px;/);
  assert.match(cssSource, /\.chart-label\s*\{[\s\S]*?font-size:\s*10\.5px;/);
  assert.match(cssSource, /\.chart-sublabel\s*\{[\s\S]*?font-size:\s*9\.5px;/);
  assert.match(cssSource, /\.chart-value\s*\{[\s\S]*?font-size:\s*11px;/);
});
