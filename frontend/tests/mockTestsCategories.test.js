import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";

const mockTestsSource = await readFile(new URL("../src/pages/MockTests.jsx", import.meta.url), "utf8");

test("MockTests.jsx exposes all six MCQ assessment categories and keeps server-authoritative provenance", () => {
  for (const category of [
    "Coding Fundamentals",
    "Data Structures and Algorithms",
    "Machine Learning",
    "System Design",
    "Aptitude",
    "Communication",
  ]) {
    assert.match(mockTestsSource, new RegExp(`"${category}"`));
  }
  assert.match(mockTestsSource, /Core Assessment Categories/);
  assert.match(mockTestsSource, /Scores are evaluated server-side and remain separate from self-reported placement inputs\./);
});
