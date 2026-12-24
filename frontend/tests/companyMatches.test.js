import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";

const companiesSource = await readFile(new URL("../src/pages/CompanyRecommendations.jsx", import.meta.url), "utf8");
const cardSource = await readFile(new URL("../src/components/CompanyCard.jsx", import.meta.url), "utf8");
const cssSource = await readFile(new URL("../src/App.css", import.meta.url), "utf8");

test("CompanyRecommendations supports search, group filters, eligibility filter, and backend-score sorting", () => {
  assert.match(companiesSource, /aria-label="Search companies or skills"/);
  assert.match(companiesSource, /aria-label="Filter by eligibility status"/);
  assert.match(companiesSource, /aria-label="Sort company recommendations"/);
  assert.match(companiesSource, /aria-label="Filter by recommendation group"/);
  assert.match(companiesSource, /Reset filters/);
  assert.match(companiesSource, /synthetic demonstration data/i);
  assert.match(companiesSource, /INCOMPLETE \/ UNKNOWN/);
});

test("CompanyCard displays human-readable Eligible, Not eligible, and Incomplete labels", () => {
  assert.match(cardSource, /const eligibilityLabel = eligibility === 'ELIGIBLE' \? 'Eligible'/);
  assert.match(cardSource, /eligibility === 'NOT_ELIGIBLE' \? 'Not eligible'/);
  assert.match(cardSource, /eligibility === 'INCOMPLETE' \? 'Incomplete'/);
  assert.match(cssSource, /\.company-controls-bar/);
  assert.match(cssSource, /\.company-group-pill\.is-active/);
});
