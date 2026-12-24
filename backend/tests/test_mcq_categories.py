import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
if str(ROOT) not in sys.path:
    sys.path.insert(0, str(ROOT))

from backend.app.services.question_bank import (  # noqa: E402
    QUESTION_BANK,
    SUPPORTED_SKILLS,
    get_questions,
)

CORE_CATEGORIES = [
    "Coding Fundamentals",
    "Data Structures and Algorithms",
    "Machine Learning",
    "System Design",
    "Aptitude",
    "Communication",
]


def test_six_core_mcq_categories_exist_and_preserve_existing_skills():
    for category in CORE_CATEGORIES:
        assert category in SUPPORTED_SKILLS
        questions = get_questions(category)
        assert len(questions) >= 10
        for q in questions:
            assert q["question_type"] == "mcq"
            assert len(q["options"]) == 4
            assert q["correct_answer"] in q["options"]
            assert q["explanation"].strip()

    for legacy_skill in ("Python", "Java", "SQL", "React", "Git"):
        assert legacy_skill in SUPPORTED_SKILLS
        assert len(QUESTION_BANK[legacy_skill]) >= 1
