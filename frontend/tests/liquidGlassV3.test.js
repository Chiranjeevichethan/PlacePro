import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";

const css = await readFile(new URL("../src/App.css", import.meta.url), "utf8");
const navbar = await readFile(new URL("../src/components/Navbar.jsx", import.meta.url), "utf8");
const sidebar = await readFile(new URL("../src/components/Sidebar.jsx", import.meta.url), "utf8");
const app = await readFile(new URL("../src/App.jsx", import.meta.url), "utf8");

test("Meridian Liquid Glass applies exclusively to .sidebar-glass with #1B2450 fallback", () => {
  assert.match(css, /background:\s*#1b2450;/);
  assert.match(css, /@supports not \(\(backdrop-filter:\s*blur\(1px\)\)/);
  assert.match(css, /-webkit-backdrop-filter:\s*blur\(28px\)\s*saturate\(170%\);/);
  assert.match(css, /backdrop-filter:\s*blur\(28px\)\s*saturate\(170%\);/);
  assert.doesNotMatch(css, /\.resume-paper\s*\{[^}]*backdrop-filter/);
});

test("Meridian provides an accessible mobile slide-in drawer without squeezing the desktop sidebar", () => {
  assert.match(navbar, /className="navbar-menu-toggle"/);
  assert.match(navbar, /aria-controls="primary-sidebar"/);
  assert.match(sidebar, /id="primary-sidebar"/);
  assert.match(sidebar, /className="sidebar-mobile-close"/);
  assert.match(app, /mobileNavOpen/);
  assert.match(app, /className="sidebar-backdrop"/);
});
