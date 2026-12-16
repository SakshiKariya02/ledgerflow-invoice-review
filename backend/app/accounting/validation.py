
from app.accounting.catalog import GL_ACCOUNTS


def validate_gl_account(selected_code: str | None) -> dict:
    """Check whether the reviewer's selected GL account exists."""

    if not selected_code or not selected_code.strip():
        return {
            "check": "gl_account_selection",
            "status": "failed",
            "message": "A GL account must be selected.",
            "selected_account": None,
        }

    normalized_code = selected_code.strip()

    account = next(
        (
            item
            for item in GL_ACCOUNTS
            if item["code"] == normalized_code
        ),
        None,
    )

    if account is None:
        return {
            "check": "gl_account_selection",
            "status": "failed",
            "message": "The selected GL account does not exist in the catalogue.",
            "selected_account": None,
        }

    return {
        "check": "gl_account_selection",
        "status": "passed",
        "message": "The selected GL account is valid.",
        "selected_account": account,
    }
