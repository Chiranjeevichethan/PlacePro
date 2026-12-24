import assert from "node:assert/strict";
import test from "node:test";
import {
  buildPredictionDraftFromProfile,
  buildSalaryDraftFromProfile,
  flattenBackendProfile,
} from "../src/services/profileConfig.js";

test("Placement and Salary drafts use the same canonical branch from Student Profile", () => {
  const flat = flattenBackendProfile({
    education: { branch: "Information Science and Engineering", cgpa: 8.4 },
    ml_inputs: { college_tier: "Tier-2" },
  });
  const placementDraft = buildPredictionDraftFromProfile(flat);
  const salaryDraft = buildSalaryDraftFromProfile(flat);

  assert.equal(placementDraft.branch, "CSE");
  assert.equal(salaryDraft.branch, "CSE");
});

test("Missing branch stays omitted in both Placement and Salary drafts without substitution", () => {
  const flat = flattenBackendProfile({ education: { cgpa: 8.4 } });
  const placementDraft = buildPredictionDraftFromProfile(flat);
  const salaryDraft = buildSalaryDraftFromProfile(flat);

  assert.equal(flat.branchDisplay, "Not set");
  assert.equal(placementDraft.branch, undefined);
  assert.equal(salaryDraft.branch, undefined);
});
