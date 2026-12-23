# PlacePro — Antigravity Project Guide

> **Repository:** `Chiranjeevichethan/PlacePro`
> **Workspace:** `C:\Users\Chiru\OneDrive\Desktop\PlacePro-integration` (Git worktree)
> **Current Branch:** `integration/first-deployment` (HEAD `73d98e4`, targeting `main`)

---

## 1. Branch & Deployment Context

This workspace is checked out on `integration/first-deployment`, which contains the full Phase 29–31 integration and deployment-ready codebase:
- **Fail-closed backend security** (`PrivateGate`, `SecurityConfig`, session cookies, CSRF protection, origin/transport checks, ownership enforcement).
- **Authentication & account management** (password login, session restoration/renewal/logout, optional Google OAuth, development student seeding; public registration remains disabled pending email activation).
- **Owned domain workflows** (owned profiles, resume extraction & evidence editing, assessments, prediction history & analytics, goals/milestones, notifications, resume builder & PDF export).
- **Three ML/inference models** (production placement model, salary prediction model, and isolated experimental V1 model).
- **Container & CI tooling** (`Dockerfile`, `backend/container_start.py`, `backend/DEPLOYMENT.md`, `frontend/vercel.json`, `.github/workflows/release-linux.yml`, `scripts/ci/verify_release.py`).

---

## 2. Project Overview & Core Principles

**PlacePro** is an AI-assisted student placement prediction, career readiness, salary estimation, and company recommendation system.

Core design principles enforced across the codebase:
- **No fabricated data:** Missing student attributes are returned as `null` / `[]` / `UNKNOWN` (`missing_fields`), never invented.
- **Fail-closed security:** `SecurityConfig` defaults to `production` mode (`HTTPS` origins only, `__Host-placepro_*` cookies). Explicit `PLACEPRO_SECURITY_MODE=development` is required for local HTTP loopback development.
- **Strict conceptual separation:**
  - **ML Placement Probability** comes only from the trained scikit-learn pipeline (`src/pipeline.py`, `models/placepro_final_model.pkl`).
  - **Salary Prediction** comes from `models/placepro_salary_model_v2.pkl` via `backend/app/services/salary_prediction_service.py` and `POST /api/salary-predict`.
  - **Experimental V1 Inference** is isolated in `experimental/v1/` (`feature_schema.py`, `placepro_v1_production_fields.pkl`) and served via `POST /api/experimental/v1/predict` (synthetic results, not validated real-world probabilities).
  - **Readiness Score** is a rule-based heuristic (`backend/app/services/readiness_service.py`).
  - **Company Eligibility** is rule-based (`backend/app/data/companies.py`, `backend/app/services/company_store.py`).
  - **Skill Assessment Scores** come only from server-side evaluated assessments (`assessment_service.py` / `owned_assessment_service.py`), never from resume keyword presence alone.

---

## 3. Architecture & Important Folders

```text
PlacePro-integration/
├── .github/workflows/
│   └── release-linux.yml            # CI: Backend Linux, Production Docker, Frontend Linux
├── backend/
│   ├── container_start.py           # Production Uvicorn launcher (1 worker, proxy headers, umask 077)
│   ├── DEPLOYMENT.md                # Release snapshot, 50-operation inventory & container docs
│   ├── app/
│   │   ├── main.py                  # create_app(), PrivateGate + CORSMiddleware, /health
│   │   ├── security.py              # PrivateGate authentication/CSRF/origin middleware
│   │   ├── data/companies.py        # Server-side demo company requirements
│   │   ├── routes/                  # auth, experimental_v1, resume, owned_profile,
│   │   │                            # owned_assessment, owned_analytics, owned_goals,
│   │   │                            # owned_resume_builder (+ legacy/domain routers)
│   │   ├── services/                # Account, session, Google OAuth, ownership, security_config,
│   │   │                            # profile, resume, assessment, readiness, eligibility,
│   │   │                            # recommendation, salary, experimental_v1, goals, resume_builder
│   │   └── schemas*.py              # Pydantic request/response models
│   ├── offline_tests/               # Offline salary training tests (excluded from default CI)
│   └── tests/                       # pytest suite (1,362 default tests in release snapshot)
├── frontend/
│   ├── package.json                 # React ^19.2.8 + Vite ^8.2.0 + ESLint ^10.8.0
│   ├── vercel.json                  # Vercel SPA rewrites + no-store headers on /api/*
│   ├── browser-tests/               # Browser / CDP test scripts
│   ├── tests/                       # Node test runner suite (node --test)
│   └── src/
│       ├── App.jsx                  # Client-side routing via URL mapping & History API
│       ├── hooks/                   # useAuth, StudentProfileProvider, useProfile, etc.
│       ├── pages/                   # Login, Dashboard, Prediction, SalaryPrediction,
│       │                            # ExperimentalV1Prediction, Resume, StudentProfile,
│       │                            # StudentResumeBuilder, CareerReadiness, SkillGapAnalysis,
│       │                            # CompanyRecommendations, MockTests, PerformanceAnalysis,
│       │                            # NotificationCenter, About
│       ├── components/              # Navbar, Sidebar, OwnedProfileSelector, ResumeUploadModal,
│       │                            # ResumeEvidenceEditor, GoalManagement, StudentForm, etc.
│       └── services/                # api.js, apiTransport.js, auth.js (server sessions),
│                                    # ownedProfiles.js, salaryPrediction.js, goalsApi.js, etc.
├── src/
│   ├── pipeline.py                  # Single source of truth for production placement ML pipeline
│   ├── predictor.py
│   ├── feature_engineering.py
│   └── feature_analysis.py
├── experimental/v1/
│   ├── feature_schema.py            # Isolated V1 contract (16 validated inputs -> 11 features)
│   ├── placepro_v1_production_fields.pkl
│   └── placepro_v1_production_fields_metadata.json
├── models/
│   ├── placepro_final_model.pkl     # Production placement model
│   └── placepro_salary_model_v2.pkl # Production salary prediction model
├── scripts/
│   ├── ci/verify_release.py         # Release baseline verifier (Python/Node/hashes/inference/tests)
│   ├── check_environment.py         # Local Python environment & model check
│   ├── placepro.ps1                 # Windows PowerShell helper (Check/Backend/Frontend/Tests)
│   └── seed_dev_student.py          # Development student provisioning (development mode only)
├── docs/                            # Phase 29–31 architecture, security & viva documentation
├── Dockerfile                       # python:3.14.6-slim-bookworm, non-root user 10001:10001
├── pytest.ini                       # testpaths = backend/tests, live_http marker
├── .python-version                  # 3.14.6
├── .node-version                    # 24.15.0
├── .env.example                     # Reference backend environment variables
├── requirements.txt                 # Pinned runtime Python dependencies
└── requirements-dev.txt             # Pinned dev/test Python dependencies
```

---

## 4. Frontend & Backend Technology

### Frontend (`frontend/`)
- **Stack:** React `^19.2.8`, React DOM `^19.2.8`, Vite `^8.2.0`, ESLint `^10.8.0` (Node `24.15.0` / npm `11.12.1` baseline).
- **Routing:** URL mapping + History API in `frontend/src/App.jsx` and `frontend/src/services/appRoutes.js` (no React Router).
- **Authentication:** `frontend/src/services/auth.js` uses server-side sessions only (`GET /api/auth/session`, `POST /api/auth/login`, `POST /api/auth/logout`, `POST /api/auth/session/renew`, Google OAuth). No passwords, auth flags, or tokens are stored in browser storage.
- **API Transport:** `frontend/src/services/apiTransport.js` & `api.js` use `VITE_API_BASE_URL` with credentials and `X-CSRF-Token` / `Idempotency-Key` support.

### Backend (`backend/`)
- **Stack:** Python `3.14.6`, FastAPI `0.141.1`, Uvicorn `0.52.3`, Pydantic `2.13.4`, `scikit-learn 1.9.0`, `pandas 3.0.5`, `numpy 2.5.2`, `joblib 1.5.3`, `pypdf 6.16.1`, `python-docx 1.2.0`, `argon2-cffi 25.1.0`.
- **Entrypoint:** `backend/app/main.py` (`create_app()`). Swagger/OpenAPI docs (`/docs`, `/redoc`, `/openapi.json`) are enabled **only** when `PLACEPRO_SECURITY_MODE=development`.
- **API Inventory:** 50 method/path operations across 45 distinct paths (see `backend/DEPLOYMENT.md` for the full table), covering:
  - Health: `GET /health`
  - Auth & Session: `/api/auth/login`, `/api/auth/logout`, `/api/auth/session`, `/api/auth/session/renew`, `/api/auth/csrf`, `/api/auth/login-challenge`, `/api/auth/register` (disabled/503), `/api/auth/google/start`, `/api/auth/google/callback`
  - Owned Profiles & Resume: `/api/account/profiles`, `/api/profile/from-resume`, `/api/profile/verify`, `/api/profile/{id}`, `/api/profile/{id}/resume-preview`, `/api/resume/upload`, `/api/resume/analyze`
  - Predictions: `POST /api/predict`, `POST /api/profile/{id}/predict`, `POST /api/salary-predict`, `POST /api/experimental/v1/predict`
  - Readiness, Companies, Assessments, Analytics: `/api/profile/{id}/readiness`, `/api/profile/{id}/placement-summary`, `/api/companies`, `/api/companies/{id}`, `/api/profile/{id}/eligibility`, `/api/profile/{id}/recommendations`, `/api/profile/{id}/performance`, `/api/assessment/*`, `/api/profile/{id}/assessments`, `/api/profile/{id}/skills`
  - Goals, Notifications & Resume Builder: `/api/profile/{id}/goals*`, `/api/profile/{id}/notifications*`, `/api/profile/{id}/resume-builder*`

---

## 5. ML Model Architecture

Three runtime model artifacts are verified by `scripts/ci/verify_release.py` and loaded in `Dockerfile`:
1. **`models/placepro_final_model.pkl`** (`src/pipeline.py`, `MODEL_VERSION = "placepro-final-v1"`):
   - Production placement classifier (`FunctionTransformer(create_features)` → `ColumnTransformer` → Tuned Logistic Regression).
   - 16 raw input features; `salary_package_lpa` and `student_id` are dropped as leakage guards.
2. **`models/placepro_salary_model_v2.pkl`** (`backend/app/services/salary_prediction_service.py`):
   - Production salary package estimator (`POST /api/salary-predict`).
3. **`experimental/v1/placepro_v1_production_fields.pkl`** (`experimental/v1/feature_schema.py`, `MODEL_VERSION = "placepro-experimental-v1-16-inputs"`):
   - Validates all 16 production-form inputs (`INPUT_COLUMNS`), projects 11 semantically supported synthetic features (`SOURCE_COLUMNS`), and excludes `dsa_score`, `ml_knowledge`, `system_design`, `open_source_contributions`, and `extracurriculars` from inference.

---

## 6. Persistent Storage

- **File-based JSON stores** (with `storage_lock.py` and atomic replacement):
  - Profiles: `PLACEPRO_PROFILES_DIR` (default `data/profiles`, container `/var/lib/placepro/profiles`)
  - Assessments: `PLACEPRO_ASSESSMENTS_DIR` (default `data/assessments`, container `/var/lib/placepro/assessments`)
- **SQLite databases** (defaulting under `data/` locally, or `/var/lib/placepro/` in Docker):
  - Auth accounts & sessions (`PLACEPRO_AUTH_DB`)
  - Companies (`PLACEPRO_COMPANIES_DB`)
  - Goals & notifications (`PLACEPRO_GOALS_DB`)
  - Resume builder (`PLACEPRO_RESUME_BUILDER_DB`)
- Uploaded resume binaries are processed transiently and never persisted. `data/profiles/`, `data/assessments/`, and `.env` are gitignored and must never be committed or exposed.

---

## 7. Running Locally

Note: The app does **not** automatically load `.env`; set environment variables in your shell session (see `.env.example`).

### PowerShell Helper (`scripts/placepro.ps1`)
```powershell
.\scripts\placepro.ps1 -Command Check
.\scripts\placepro.ps1 -Command Backend
.\scripts\placepro.ps1 -Command Frontend
```

### Manual Backend (Development Mode)
```powershell
$env:PLACEPRO_SECURITY_MODE = "development"
$env:PLACEPRO_ALLOWED_ORIGINS = "http://127.0.0.1:5173"
python -m uvicorn backend.app.main:app --host 127.0.0.1 --port 8765 --reload
```
Optional dev student seeding (development mode only):
```powershell
python scripts/seed_dev_student.py --password
```

### Manual Frontend
```powershell
cd frontend
npm run dev
```

---

## 8. Running Tests & Verification

From the repository root:
```powershell
# Release baseline & source/model-hash check
python -B scripts/ci/verify_release.py --source

# Full backend pytest suite
python -B -m pytest backend/tests/ -q -p no:cacheprovider

# Frontend tests & lint
npm --prefix frontend test
npm --prefix frontend run lint
```
For production frontend build verification, set `NODE_ENV=production` and a non-loopback HTTPS `VITE_API_BASE_URL` before `npm --prefix frontend run build`.

---

## 9. Deployment Architecture & Environment Variables

- **Backend (Render / Docker):** `Dockerfile` builds on `python:3.14.6-slim-bookworm`, runs as non-root `10001:10001`, and starts `python -B -m backend.container_start`. `container_start.py` refuses startup unless `PLACEPRO_SECURITY_MODE=production`, `PLACEPRO_ALLOWED_ORIGINS` contains explicit HTTPS origins, `FORWARDED_ALLOW_IPS` contains explicit trusted proxy IPs/CIDRs (no wildcard), and dev student env vars are absent.
- **Frontend (Vercel):** `frontend/vercel.json` configures Vite build (`dist`), SPA rewrites, and `no-store` cache headers on `/api/*`.
- **CI (`.github/workflows/release-linux.yml`):** Three Ubuntu 24.04 jobs (`Backend Linux`, `Production Docker`, `Frontend Linux`) using `scripts/ci/verify_release.py`.

### Key Environment Variable Names (Never Store Values in Docs or Git)
- **Security & CORS:** `PLACEPRO_SECURITY_MODE`, `PLACEPRO_ALLOWED_ORIGINS`, `FORWARDED_ALLOW_IPS`, `PLACEPRO_SESSION_IDLE_SECONDS`, `PLACEPRO_SESSION_ABSOLUTE_SECONDS`
- **Storage:** `PLACEPRO_PROFILES_DIR`, `PLACEPRO_ASSESSMENTS_DIR`, `PLACEPRO_AUTH_DB`, `PLACEPRO_COMPANIES_DB`, `PLACEPRO_GOALS_DB`, `PLACEPRO_RESUME_BUILDER_DB`
- **Google OAuth (optional):** `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, `GOOGLE_REDIRECT_URI`, `PLACEPRO_APP_URL`
- **Dev Only (forbidden in production):** `PLACEPRO_DEV_STUDENT_EMAIL`, `PLACEPRO_DEV_STUDENT_PASSWORD`
- **Frontend:** `VITE_API_BASE_URL`

---

## 10. Important Files to Inspect Before Making Changes

- **Backend entrypoint & security:** `backend/app/main.py`, `backend/app/security.py`, `backend/app/services/security_config.py`, `backend/container_start.py`
- **Deployment & CI baseline:** `backend/DEPLOYMENT.md`, `Dockerfile`, `.github/workflows/release-linux.yml`, `scripts/ci/verify_release.py`
- **ML contracts:** `src/pipeline.py`, `backend/app/services/ml_feature_mapping.py`, `backend/app/services/salary_prediction_service.py`, `experimental/v1/feature_schema.py`
- **Frontend API & auth:** `frontend/src/services/apiTransport.js`, `frontend/src/services/api.js`, `frontend/src/services/auth.js`, `frontend/src/App.jsx`
- **Phase 29–31 docs:** `docs/phase-29-*.md`, `docs/phase-30-*.md`, `docs/phase-31/*.md`
