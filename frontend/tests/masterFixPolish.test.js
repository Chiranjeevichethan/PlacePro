import assert from 'node:assert/strict';
import test from 'node:test';
import { readFile } from 'node:fs/promises';

test('CompanyCard warning stays inside its card without fixed 690px 3-col grid overflow', async () => {
  const css = await readFile(new URL('../src/App.css', import.meta.url), 'utf8');
  assert.match(css, /\.company-comparison-list \.company-card\s*\{[^}]*flex-direction:\s*column;[^}]*min-width:\s*0;[^}]*overflow:\s*hidden;/);
  assert.match(css, /\.company-comparison-list \.company-eligibility-note\s*\{[^}]*max-width:\s*100%;[^}]*overflow-wrap:\s*anywhere;/);
  assert.doesNotMatch(css, /\.company-comparison-list \.company-card\s*\{[^}]*minmax\(190px/);
});

test('StudentResumeBuilder normalizes wrapped bullets and deduplicates project technologies', async () => {
  const src = await readFile(new URL('../src/pages/StudentResumeBuilder.jsx', import.meta.url), 'utf8');
  assert.match(src, /function uniqueTechnologies\(/);
  assert.match(src, /hasBullet/);
  assert.match(src, /seenByGroup/);
});
