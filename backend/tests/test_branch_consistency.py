import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
if str(ROOT) not in sys.path:
    sys.path.insert(0, str(ROOT))

from backend.app.services.ml_feature_mapping import (  # noqa: E402
    _map_branch,
    check_profile_completion,
)


def test_ise_and_information_science_map_consistently_with_prediction_and_completeness():
    for branch_value in (
        "ISE",
        "Information Science",
        "Information Science and Engineering",
        "Information Science & Engineering",
    ):
        assert _map_branch(branch_value) == "CSE"
        completion = check_profile_completion({"education": {"branch": branch_value}})
        assert "branch" not in completion["missing_fields"]


def test_missing_or_unknown_branch_stays_missing_without_substitution():
    for missing_value in (None, "", "   ", "Unknown Engineering Branch"):
        assert _map_branch(missing_value) is None
        completion = check_profile_completion({"education": {"branch": missing_value}})
        assert "branch" in completion["missing_fields"]
