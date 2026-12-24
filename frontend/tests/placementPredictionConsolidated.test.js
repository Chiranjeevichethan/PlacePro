import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";

const predictionSource = await readFile(new URL("../src/pages/Prediction.jsx", import.meta.url), "utf8");
const experimentalSource = await readFile(new URL("../src/pages/ExperimentalV1Prediction.jsx", import.meta.url), "utf8");
const appSource = await readFile(new URL("../src/App.jsx", import.meta.url), "utf8");
const cssSource = await readFile(new URL("../src/App.css", import.meta.url), "utf8");

test("Prediction.jsx consolidates Primary and Experimental V1 behind an accessible tablist", () => {
  assert.match(predictionSource, /role="tablist"/);
  assert.match(predictionSource, /aria-label="Placement prediction model"/);
  assert.match(predictionSource, /id="tab-primary"/);
  assert.match(predictionSource, /id="tab-experimental-v1"/);
  assert.match(predictionSource, /aria-selected=\{mode === "primary"\}/);
  assert.match(predictionSource, /aria-selected=\{mode === "experimental-v1"\}/);
  assert.match(predictionSource, /id="panel-primary"[\s\S]*?role="tabpanel"[\s\S]*?hidden=\{mode !== "primary"\}/);
  assert.match(predictionSource, /id="panel-experimental-v1"[\s\S]*?role="tabpanel"[\s\S]*?hidden=\{mode !== "experimental-v1"\}/);
  assert.match(predictionSource, /<ExperimentalV1Prediction embedded \/>/);
});

test("Prediction.jsx defaults to Primary Prediction and supports ?mode=v1 URL selection and keyboard navigation", () => {
  assert.match(predictionSource, /return param === "v1" \|\| param === "experimental-v1" \? "experimental-v1" : "primary"/);
  assert.match(predictionSource, /useState\(readModeFromLocation\)/);
  assert.match(predictionSource, /window\.addEventListener\("popstate", syncMode\)/);
  assert.match(predictionSource, /event\.key === "ArrowRight"/);
  assert.match(predictionSource, /event\.key === "ArrowLeft"/);
  assert.match(predictionSource, /event\.key === "Home"/);
  assert.match(predictionSource, /event\.key === "End"/);
});

test("Primary and Experimental V1 keep independent endpoints, disclosures, and model badges", () => {
  assert.match(predictionSource, /usePredictionResult\(profileKey, draft, predictPlacement\)/);
  assert.match(predictionSource, /Primary Model • \{prediction\.modelVersion \|\| "placepro-final-v1"\}/);
  assert.match(predictionSource, /<ModelExplanation kind="placement" \/>/);
  assert.match(experimentalSource, /function ExperimentalV1Prediction\(\{ embedded = false \}\)/);
  assert.match(experimentalSource, /usePredictionResult\(profileKey, inputRevision, predictExperimentalV1\)/);
  assert.match(experimentalSource, /\{!embedded && \(\s*<div className="page-header">/);
  assert.match(experimentalSource, /Experimental • Synthetic Data/);
  assert.match(experimentalSource, /Experimental V1 — synthetic data only\./);
});

test("App.jsx routes placement prediction through consolidated Prediction page without separate experimental-v1 mount", () => {
  assert.doesNotMatch(appSource, /ExperimentalV1Prediction/);
  assert.doesNotMatch(appSource, /currentPage === "experimental-v1"/);
  assert.match(cssSource, /\.prediction-mode-tab:focus-visible/);
  assert.match(cssSource, /\.prediction-model-badge--primary/);
  assert.match(cssSource, /\.prediction-model-badge--experimental/);
});
