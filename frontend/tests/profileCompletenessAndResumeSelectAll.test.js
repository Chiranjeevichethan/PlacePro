import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { canonicalProfileCompleteness } from '../src/services/profileConfig.js';
import { buildCareerReadinessView } from '../src/services/careerReadiness.js';
import {
  mergeResumeSelection,
  resumeComparisonRows,
  resumeSelectionState,
} from '../src/services/profileReview.js';

const baseProfile = () => ({
  profile_id: '11111111-1111-4111-8111-111111111111',
  revision: 2,
  verified: true,
  personal: {
    name: 'Synthetic Student',
    email: 'student@example.com',
    phone: '9999999999',
    location: 'Bengaluru',
    linkedin: 'https://linkedin.com/in/synthetic',
    github: 'https://github.com/synthetic',
    portfolio: null,
  },
  education: { degree: 'B.E.', branch: 'CSE', college: 'Demo Institute', cgpa: 8.2, graduation_year: 2026 },
  skills: { programming_languages: ['Python'], frameworks: [], databases: [], cloud: [], ai_ml: [], web_technologies: [], tools: [], other_skills: [] },
  projects: [{ project_name: 'PlacePro', description: 'Portal', technologies: ['React'] }],
  internships: [],
  experience: [],
  certifications: [{ name: 'SQL', issuer: 'Coursera', year: 2025 }],
  achievements: { hackathons: [], awards: [], coding_achievements: [], open_source_contributions: [], extracurriculars: [] },
  ml_inputs: { college_tier: 'Tier-2', backlogs: 0, coding_skills: 7, dsa_score: 7, aptitude_score: 75, communication_skills: 7, ml_knowledge: 6, system_design: 5, open_source_contributions: 1, extracurriculars: 2 },
  additional_info: {},
});

test('Student Profile and Career Readiness show identical completeness for the same saved profile and update together', () => {
  const saved = baseProfile();
  // 5 of 8 canonical sections filled (personal, education, skills, projects, certifications) -> 63% (or 62% backend)
  const backendCompleteness = { percentage: 63, missing_fields: ['internships', 'experience', 'achievements'] };
  const profileView = canonicalProfileCompleteness(saved, backendCompleteness);
  const readinessView = buildCareerReadinessView({
    profile_id: saved.profile_id,
    source_revision: saved.revision,
    verified: true,
    readiness: {
      readiness_score: 46,
      readiness_level: 'Developing',
      profile_completeness: backendCompleteness,
      strengths: [],
      skill_gaps: [],
      improvement_plan: [],
    },
    summary: {},
    prediction_history: [],
    assessment_history: [],
  }, null);

  assert.equal(profileView.percentage, readinessView.profileCompleteness.percentage);
  assert.equal(canonicalProfileCompleteness(saved).percentage, 63);

  // Updating profile with experience + internships refreshes completeness identically
  const updated = {
    ...saved,
    revision: 3,
    internships: [{ role: 'Intern', company: 'TechCo', duration: '2m', technologies: ['Python'] }],
    experience: [{ role: 'Volunteer', company: 'Club', duration: '1y', technologies: [] }],
  };
  assert.equal(canonicalProfileCompleteness(updated).percentage, 88);
});

test('Resume import Select all selects every eligible field, disables unavailable ones, and tracks partial state', () => {
  const current = baseProfile();
  const extraction = {
    ...current,
    personal: {
      ...current.personal,
      location: 'Mysuru',
      linkedin: null,
      github: '',
    },
    education: {
      ...current.education,
      cgpa: 8.6,
    },
    skills: {
      ...current.skills,
      programming_languages: ['Python', 'JavaScript'],
      frameworks: ['React'],
    },
  };

  const rows = resumeComparisonRows(current, extraction);
  const linkedinRow = rows.find((r) => r.path === 'personal.linkedin');
  const githubRow = rows.find((r) => r.path === 'personal.github');
  const locationRow = rows.find((r) => r.path === 'personal.location');
  assert.equal(linkedinRow.eligible, false);
  assert.equal(githubRow.eligible, false);
  assert.equal(locationRow.eligible, true);

  // Select all selects every eligible field and excludes unavailable ones
  const initialState = resumeSelectionState(rows, []);
  assert.equal(initialState.allSelected, false);
  assert.equal(initialState.indeterminate, false);
  assert.ok(initialState.eligiblePaths.includes('personal.location'));
  assert.ok(!initialState.eligiblePaths.includes('personal.linkedin'));
  assert.ok(!initialState.eligiblePaths.includes('personal.github'));

  const allState = resumeSelectionState(rows, initialState.eligiblePaths);
  assert.equal(allState.allSelected, true);
  assert.equal(allState.indeterminate, false);
  assert.equal(allState.selectedCount, initialState.eligiblePaths.length);

  // Individual deselection sets indeterminate state
  const partialSelected = initialState.eligiblePaths.filter((p) => p !== 'personal.location');
  const partialState = resumeSelectionState(rows, partialSelected);
  assert.equal(partialState.allSelected, false);
  assert.equal(partialState.indeterminate, true);
  assert.equal(partialState.selectedCount, initialState.eligiblePaths.length - 1);
});

test('mergeResumeSelection preserves existing LinkedIn, GitHub, email, and phone when extracted values are missing', () => {
  const current = baseProfile();
  const extraction = {
    ...current,
    personal: {
      name: 'Synthetic Student',
      email: null,
      phone: '',
      location: 'Hyderabad',
      linkedin: null,
      github: '   ',
      portfolio: null,
    },
  };

  // Even if unavailable paths are passed in selected, existing values are never cleared
  const merged = mergeResumeSelection(current, extraction, [
    'personal.location',
    'personal.linkedin',
    'personal.github',
    'personal.email',
    'personal.phone',
  ]);

  assert.equal(merged.personal.location, 'Hyderabad');
  assert.equal(merged.personal.linkedin, 'https://linkedin.com/in/synthetic');
  assert.equal(merged.personal.github, 'https://github.com/synthetic');
  assert.equal(merged.personal.email, 'student@example.com');
  assert.equal(merged.personal.phone, '9999999999');
});

test('StudentProfile.jsx, App.jsx, and ResumeUploadModal.jsx wire authoritative completeness and eligible-only checkboxes', async () => {
  const [profileSource, appSource, modalSource] = await Promise.all([
    readFile(new URL('../src/pages/StudentProfile.jsx', import.meta.url), 'utf8'),
    readFile(new URL('../src/App.jsx', import.meta.url), 'utf8'),
    readFile(new URL('../src/components/ResumeUploadModal.jsx', import.meta.url), 'utf8'),
  ]);

  assert.match(profileSource, /canonicalProfileCompleteness/);
  assert.match(appSource, /completionPercentage=\{profileCompleteness\?\.percentage \?\? null\}/);
  assert.match(modalSource, /disabled=\{verifying \|\| !eligible\}/);
  assert.match(modalSource, /checked=\{eligible && selectedFields\.includes\(path\)\}/);
});
