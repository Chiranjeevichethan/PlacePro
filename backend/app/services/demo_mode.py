"""Ephemeral synthetic demo workspace for Render Free / stateless demonstration."""
from datetime import datetime, timezone
import os
from pathlib import Path
import secrets
import sqlite3
import tempfile

DEMO_EMAIL = "demo-student@example.test"


def synthetic_demo_profile():
    """Return a complete synthetic student profile with no real student data."""
    return {
        "personal": {
            "name": "Synthetic Demo Student",
            "email": DEMO_EMAIL,
        },
        "education": {
            "degree": "B.Tech",
            "college": "Synthetic Demonstration College",
            "branch": "CSE",
            "cgpa": 8.2,
            "graduation_year": 2027,
        },
        "skills": {
            "programming_languages": ["Python", "Java", "JavaScript"],
            "databases": ["SQL", "PostgreSQL"],
            "web_technologies": ["React", "HTML", "CSS"],
        },
        "projects": [
            {
                "project_name": "Synthetic Campus Placement Portal",
                "technologies": ["Python", "FastAPI", "React"],
            }
        ],
        "internships": [
            {
                "company": "Synthetic Engineering Lab",
                "role": "Software Intern",
            }
        ],
        "certifications": [
            {
                "name": "Synthetic Python Foundations",
                "issuer": "Synthetic Learning Academy",
                "year": 2025,
            }
        ],
        "achievements": {"hackathons": ["Synthetic Campus Hackathon"]},
        "ml_inputs": {
            "college_tier": "Tier-2",
            "backlogs": 0,
            "coding_skills": 7,
            "dsa_score": 7,
            "aptitude_score": 75,
            "communication_skills": 7,
            "ml_knowledge": 6,
            "system_design": 5,
            "open_source_contributions": 1,
            "extracurriculars": 2,
        },
    }


def prepare_ephemeral_demo_environment():
    """Create an isolated temporary directory and bind all store paths to it."""
    root = Path(tempfile.mkdtemp(prefix="placepro-demo-")).resolve()
    profiles_dir = root / "profiles"
    assessments_dir = root / "assessments"
    profiles_dir.mkdir(exist_ok=True)
    assessments_dir.mkdir(exist_ok=True)

    paths = {
        "PLACEPRO_PROFILES_DIR": str(profiles_dir),
        "PLACEPRO_ASSESSMENTS_DIR": str(assessments_dir),
        "PLACEPRO_AUTH_DB": str(root / "accounts.sqlite3"),
        "PLACEPRO_COMPANIES_DB": str(root / "companies.db"),
        "PLACEPRO_GOALS_DB": str(root / "goals.sqlite3"),
        "PLACEPRO_RESUME_BUILDER_DB": str(root / "resume_builder.sqlite3"),
    }
    os.environ.update(paths)

    from . import assessment_service, company_store, profile_service

    profile_service.PROFILES_DIR = str(profiles_dir)
    assessment_service.ASSESSMENTS_DIR = str(assessments_dir)
    company_store.DB_PATH = str(root / "companies.db")
    company_store._initialized = False
    return root


def seed_ephemeral_demo_session(accounts, sessions, owned_profiles, owned_analytics):
    """Provision one synthetic active account, session, and verified profile."""
    ephemeral_password = secrets.token_urlsafe(32)
    accounts.register(DEMO_EMAIL, ephemeral_password)
    with sqlite3.connect(accounts.store.path) as connection:
        now = datetime.now(timezone.utc).isoformat()
        connection.execute(
            "UPDATE accounts SET status='ACTIVE', email_verified_at=?, updated_at=? WHERE email_normalized=?",
            (now, now, DEMO_EMAIL),
        )
    proof = accounts.verify_credentials(DEMO_EMAIL, ephemeral_password)
    challenge_secret, challenge_token = sessions.challenge()
    sessions.begin_login(challenge_secret, challenge_token)
    session_secret, identity = sessions.create(proof, challenge_secret, challenge_token)

    profile, _ = owned_profiles.create_confirmed(
        identity,
        synthetic_demo_profile(),
        request_id="demo-seed-profile",
    )
    profile_id = profile["profile_id"]
    owned_analytics.predict(
        identity,
        profile_id,
        request_id="demo-seed-prediction",
    )
    return session_secret, identity
