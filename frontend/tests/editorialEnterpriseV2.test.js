import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";

const css = await readFile(new URL("../src/App.css", import.meta.url), "utf8");
const dashboard = await readFile(new URL("../src/pages/Dashboard.jsx", import.meta.url), "utf8");
const sidebar = await readFile(new URL("../src/components/Sidebar.jsx", import.meta.url), "utf8");
const companies = await readFile(new URL("../src/pages/CompanyRecommendations.jsx", import.meta.url), "utf8");

test("Meridian defines ink, primary cobalt, growth teal, aqua, and warm ivory tokens", () => {
  assert.match(css, /--ink:\s*#0b1230;/);
  assert.match(css, /--primary:\s*#2440c4;/);
  assert.match(css, /--growth:\s*#0f8f7e;/);
  assert.match(css, /--aqua:\s*#59e0cf;/);
  assert.match(css, /--bg:\s*#f3f4f1;/);
});

test("Dashboard uses Meridian position panel, tick ruler, and removes duplicate confidence label", () => {
  assert.match(dashboard, /className="meridian-position-panel"/);
  assert.match(dashboard, /className="meridian-tick-ruler"/);
  assert.match(dashboard, /className="meridian-ruled-3col"/);
  assert.doesNotMatch(dashboard, /Prediction confidence|StatsCard/);
});

test("Sidebar renders completeness summary and CompanyRecommendations uses comparison list", () => {
  assert.match(sidebar, /className="sidebar-completeness-box"/);
  assert.match(companies, /className="company-comparison-list"/);
});
