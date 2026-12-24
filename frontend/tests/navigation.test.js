import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";

const app = await readFile(new URL("../src/App.jsx", import.meta.url), "utf8");
const sidebar = await readFile(new URL("../src/components/Sidebar.jsx", import.meta.url), "utf8");
const navbar = await readFile(new URL("../src/components/Navbar.jsx", import.meta.url), "utf8");
const dropdown = await readFile(new URL("../src/components/ProfileDropdown.jsx", import.meta.url), "utf8");
const search = await readFile(new URL("../src/components/SearchBar.jsx", import.meta.url), "utf8");
const css = await readFile(new URL("../src/App.css", import.meta.url), "utf8");
const mockTests = await readFile(new URL("../src/pages/MockTests.jsx", import.meta.url), "utf8");
const studentProfile = await readFile(new URL("../src/pages/StudentProfile.jsx", import.meta.url), "utf8");

test("primary navigation has exactly seven approved items and exposes About in ProfileDropdown", () => {
  assert.match(sidebar, /<nav className="sidebar-menu" aria-label="Primary navigation">/);
  assert.match(sidebar, /<a\s+href=\{appHrefForPage\(item\.page\)\}[\s\S]*?aria-current=\{currentPage === item\.page \? "page" : undefined\}[\s\S]*?handleAppLinkClick/);
  const sidebarPages = [...sidebar.matchAll(/\{\s*page:\s*"([^"]+)",\s*label:\s*"([^"]+)"/g)]
    .map(([, page, label]) => ({ page, label }));
  assert.deepEqual(sidebarPages, [
    { page: "dashboard", label: "Dashboard" },
    { page: "profile", label: "Student Profile" },
    { page: "prediction", label: "Placement Prediction" },
    { page: "salary", label: "Salary Prediction" },
    { page: "readiness", label: "Career Readiness" },
    { page: "mocktests", label: "Mock Tests" },
    { page: "companies", label: "Company Matches" },
  ]);
  const searchPages = [...search.matchAll(/\{\s*page:\s*"([^"]+)"/g)].map(([, page]) => page);
  assert.deepEqual(searchPages, [
    "dashboard", "profile", "prediction", "salary", "readiness", "mocktests", "companies", "resume", "about",
  ]);
  assert.match(navbar, /<button[\s\S]*?aria-haspopup="dialog"[\s\S]*?onToggleNotifications/);
  assert.match(search, /<a\s+href=\{appHrefForPage\(item\.page\)\}/);
  assert.match(dropdown, /href=\{appHrefForPage\("profile"\)\}/);
  assert.match(dropdown, /href=\{appHrefForPage\("about"\)\}/);
  assert.match(studentProfile, /href="\/resume-builder"[\s\S]*?Open Resume Builder/);
  assert.match(app, /onOpenResumeBuilder=\{\(\) => handleNavigate\("resume"\)\}/);
  assert.match(css, /\.sidebar-menu :is\(a, button\):focus-visible|\.sidebar-menu :is\(a, button\)\s*\{/);
});

test("URL state initializes the app and handles navigation, legacy redirects, Back/Forward, title, and focus", () => {
  assert.match(app, /useState\(\(\) => resolveAppRoute\(window\.location\.pathname\)\.page\)/);
  assert.match(app, /window\.history\.pushState\(\{ placeProPage: page \}, "", path\)/);
  assert.match(app, /window\.history\.replaceState\(\{ placeProPage: page \}, "", redirectTo\)/);
  assert.match(app, /window\.addEventListener\("popstate", onPopState\)/);
  assert.match(app, /document\.title = `\$\{appTitleForPage\(currentPage\)\} \| PLACE PRO`/);
  assert.match(app, /getElementById\("main-content"\)\?\.focus/);
  assert.match(app, /LEGACY_PAGE_REDIRECTS\[page\] \?\? page/);
  assert.match(app, /handleNavigate\('goals'\)/);
});

test("Mock Tests stays mounted while its timer and assessment state survive route changes", () => {
  assert.match(app, /<div hidden=\{currentPage !== "mocktests"\}>\s*<MockTests[\s\S]*?onAssessmentStateChange=\{handleAssessmentStateChange\}/);
  assert.match(app, /return <AppContent key=\{profileId \|\| 'empty'\} \/>/);
  assert.match(app, /<StudentProfileProvider key=\{session\.account\.account_id \+ ':' \+ session\.epoch\}/);
  assert.match(mockTests, /onAssessmentStateChange\?\.\(\{[\s\S]*?active: state\.phase === "loading" \|\| state\.phase === "running"/);
  assert.match(mockTests, /window\.addEventListener\("placepro:request-assessment-leave", requestLeave\)/);
  assert.match(mockTests, /if \(showSubmitConfirm\) queuedExitConfirm\.current = true;\s*else setShowExitConfirm\(true\)/);
  assert.match(mockTests, /onCancelExit\?\.\(\)/);
  assert.match(mockTests, /onExit=\{onAssessmentLeaveConfirmed\}/);
});

test("navigation attempts during an active assessment reuse its existing leave confirmation", () => {
  assert.match(app, /currentPageRef\.current === "mocktests" && assessmentStateRef\.current\.active/);
  assert.match(app, /pendingNavigationRef\.current = \{ page, historyMode: "pop" \}/);
  assert.match(app, /if \(pending\?\.historyMode === "pop"\) window\.history\.forward\(\)/);
  assert.match(mockTests, /Your answers are kept in this tab\. The assessment deadline continues while you are away\./);
  assert.match(mockTests, /onAssessmentLeaveConfirmed/);
});
