
from app.accounting.validation import validate_gl_account


def evaluate_approval_eligibility(
    validation: dict,
    selected_gl_account: str | None,
) -> dict:
    """Determine whether a document is eligible for approval."""

    gl_result = validate_gl_account(selected_gl_account)

    validation_passed = validation.get("can_proceed", False)

    eligible = validation_passed and gl_result["status"] == "passed"

    reasons = []

    if not validation_passed:
        reasons.append(
            "The document has unresolved blocking validation errors."
        )

    if gl_result["status"] == "failed":
        reasons.append(gl_result["message"])

    return {
        "eligible": eligible,
        "status": "eligible" if eligible else "not_eligible",
        "gl_account": gl_result,
        "reasons": reasons,
    }
