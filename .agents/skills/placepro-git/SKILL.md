---
name: placepro-git
description: Safe Git workflow for the PlacePro repository. Use before any Git status inspection, staging, committing, or pushing operation to enforce branch safety, explicit commit/push rules, non-destructive commands, and post-push verification.
---

# PlacePro Git Workflow

Follow these rules strictly for every Git operation in the PlacePro repository.

## 1. Mandatory Preflight Checks
Before any staging, commit, or push:
1. Verify the working directory is the PlacePro repository root.
2. Check the current branch and remote tracking branch:
   ```powershell
   git branch -vv
   ```
3. Inspect `git status` and diffs before staging anything:
   ```powershell
   git status
   git diff
   ```

## 2. Destructive Commands & File Safety (Strictly Forbidden)
- **NEVER** use force push (`git push --force`, `git push -f`, `git push --force-with-lease`).
- **NEVER** use `git reset --hard`, `git clean` (any flags), or destructive `git checkout --` / `git restore` commands that discard uncommitted work.
- **NEVER** delete untracked or gitignored/excluded user files (such as `.env`, `models/*.pkl`, `data/profiles/`, `data/assessments/`, `.venv/`).
- **NEVER** stage `.env`, secrets, credentials, or `data/profiles/` / `data/assessments/`.

## 3. Staging & Commit Rules
- **NEVER** commit without an explicit commit instruction from the user.
- Stage **only intended files** explicitly by path (`git add <file1> <file2>`), never blind `git add -A` when unrelated or sensitive untracked files could exist.
- Verify staged changes with `git diff --cached --stat` before committing.

## 4. Push & Branch Rules
- **NEVER** push to `main` unless the user **explicitly** instructs you to push to `main`.
- **When the user explicitly says `"push"`:**
  1. Run preflight checks (`git branch -vv`, `git status`).
  2. If uncommitted changes exist, **do NOT silently commit them**. Stop and explain to the user that uncommitted changes exist and must be committed first.
  3. Otherwise, push the existing committed changes to the current intended remote branch (`git push` or `git push -u origin <current-branch>`) without asking for redundant approval.
- **When the user explicitly says `"commit and push"`:**
  1. Run preflight checks (`git branch -vv`, `git status`, `git diff`).
  2. Stage only the intended files.
  3. Run relevant tests/checks before committing.
  4. Commit with a clear, meaningful commit message.
  5. Push normally (respecting the `main` branch rule above).

## 5. Post-Push Verification & Reporting
After every push:
1. Verify the remote branch state:
   ```powershell
   git status -sb
   git log -n 1 --oneline
   git ls-remote origin refs/heads/<branch>
   ```
2. Report:
   - Target branch and remote
   - Exact commit hash (`git rev-parse --short HEAD` / full hash)
   - Push result and remote verification output
3. If Git authentication, network, or permissions block any operation, report the **exact error output** instead of claiming or implying success.
