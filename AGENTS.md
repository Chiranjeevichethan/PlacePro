# PlacePro Project Rules (`AGENTS.md`)

These rules apply to all AI agents working in the **PlacePro** repository.

## Core Engineering Rules
1. **Understand before editing:** Inspect the existing architecture, route contracts, and phase documentation (`docs/ANTIGRAVITY_PROJECT_GUIDE.md` and `docs/phase*.md`) before modifying any code.
2. **Minimal, targeted changes:** Prefer small, focused edits. Do not replace entire files unnecessarily.
3. **Preserve tests and security:** Keep all existing tests, validation checks, provenance rules, and security boundaries intact.
4. **No broad cleanup or reformatting:** Do not run repo-wide formatting, linting refactors, or stylistic cleanups unless explicitly requested.
5. **Respect ML & data integrity:**
   - Never fabricate missing student data or convert resume skill mentions into numeric scores.
   - Never modify trained model artifacts (`models/*.pkl`, `models/*.json`) or `requirements*.txt` / `package.json` dependencies without a clear, approved reason.

## Data, Secrets & Local Files
6. **Never expose secrets or user data:** Never read, print, log, or commit `.env` files, private credentials, OAuth secrets, API keys, or student records in `data/profiles/` or `data/assessments/`.
7. **Never delete user data or excluded local files:** Do not remove untracked, gitignored, or local user files (such as `models/`, `data/profiles/`, `data/assessments/`, `.venv/`, or local notes).

## Verification, Git & Deployment
8. **Run relevant tests after edits:** Run the affected backend test scripts (`pytest` or `backend/tests/test_*.py`) and frontend checks (`npm run lint`, `npm run build`) after code changes, and report exact results.
9. **Report exact changes:** Always list the exact file paths modified or created.
10. **Follow Git safety rules:** Use the `.agents/skills/placepro-git/SKILL.md` workflow for all Git operations. Never commit, push, merge, or force-push without explicit user instruction.
11. **Never deploy without explicit instruction:** Do not trigger Render, Vercel, Docker production pushes, or PR merges unless explicitly instructed by the user.
