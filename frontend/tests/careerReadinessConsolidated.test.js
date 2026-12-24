import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";

const careerSource = await readFile(new URL("../src/pages/CareerReadiness.jsx", import.meta.url), "utf8");
const skillGapSource = await readFile(new URL("../src/pages/SkillGapAnalysis.jsx", import.meta.url), "utf8");
const perfSource = await readFile(new URL("../src/pages/PerformanceAnalysis.jsx", import.meta.url), "utf8");
const roadmapSource = await readFile(new URL("../src/components/LearningRoadmap.jsx", import.meta.url), "utf8");
const dashboardSource = await readFile(new URL("../src/pages/Dashboard.jsx", import.meta.url), "utf8");
const appSource = await readFile(new URL("../src/App.jsx", import.meta.url), "utf8");
const cssSource = await readFile(new URL("../src/App.css", import.meta.url), "utf8");

test("CareerReadiness.jsx consolidates Overview, Skill Gaps, Performance, and Learning Roadmap behind an accessible tablist", () => {
  assert.match(careerSource, /role="tablist"/);
  assert.match(careerSource, /aria-label="Career readiness sections"/);
  for (const id of ["overview", "skill-gaps", "performance", "roadmap"]) {
    assert.match(careerSource, new RegExp(`id:\\s*'${id}'`));
    assert.match(careerSource, new RegExp(`id="career-panel-${id}"[\\s\\S]*?role="tabpanel"[\\s\\S]*?hidden=\\{section !== '${id}'\\}`));
  }
  assert.match(careerSource, /<SkillGapAnalysis embedded \/>/);
  assert.match(careerSource, /<PerformanceAnalysis embedded \/>/);
  assert.match(careerSource, /<LearningRoadmap[\s\S]*?onOpenSection=\{selectSection\}/);
  assert.match(careerSource, /<GoalManagement/);
});

test("CareerReadiness.jsx supports ?section= / hash deep links, popstate, and keyboard navigation", () => {
  assert.match(careerSource, /new URLSearchParams\(window\.location\.search\)\.get\('section'\)/);
  assert.match(careerSource, /if \(hash === 'learning-roadmap'\) return 'roadmap';/);
  assert.match(careerSource, /window\.addEventListener\('popstate', syncSection\)/);
  assert.match(careerSource, /event\.key === 'ArrowRight'/);
  assert.match(careerSource, /event\.key === 'ArrowLeft'/);
  assert.match(careerSource, /event\.key === 'Home'/);
  assert.match(careerSource, /event\.key === 'End'/);
});

test("SkillGapAnalysis and PerformanceAnalysis support embedded mode without duplicate page headers", () => {
  assert.match(skillGapSource, /function SkillGapAnalysis\(\{ embedded = false \}\)/);
  assert.match(skillGapSource, /\{!embedded && \(\s*<div className="page-header">/);
  assert.match(perfSource, /function PerformanceAnalysis\(\{ embedded = false \}\)/);
  assert.match(perfSource, /\{!embedded && \(\s*<div className="page-header">/);
  assert.match(roadmapSource, /onOpenSection\('skill-gaps'\)/);
  assert.match(roadmapSource, /onOpenSection\('performance'\)/);
});

test("Dashboard.jsx isolates recommendation failures and links to canonical Career Readiness", () => {
  assert.match(dashboardSource, /if \(error\?\.status === 401 \|\| error\?\.status === 403\) throw error;/);
  assert.match(dashboardSource, /data\.recommendationError/);
  assert.match(dashboardSource, /Open career readiness/i);
  assert.doesNotMatch(dashboardSource, /onNavigate\(["'](?:skillgap|performance)["']\)/);
});

test("App.jsx removes standalone SkillGapAnalysis and PerformanceAnalysis mounts and App.css styles career tabs", () => {
  assert.doesNotMatch(appSource, /SkillGapAnalysis/);
  assert.doesNotMatch(appSource, /PerformanceAnalysis/);
  assert.doesNotMatch(appSource, /currentPage === "skillgap"/);
  assert.doesNotMatch(appSource, /currentPage === "performance"/);
  assert.match(cssSource, /\.career-mode-tab:focus-visible/);
  assert.match(cssSource, /\.career-mode-tabs/);
});
