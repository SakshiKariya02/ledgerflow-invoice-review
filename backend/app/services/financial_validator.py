from decimal import Decimal


def validate_totals(
    subtotal: float,
    vat_amount: float,
    total_amount: float,
) -> dict:
    expected_total = Decimal(str(subtotal)) + Decimal(str(vat_amount))
    actual_total = Decimal(str(total_amount))

    difference = abs(expected_total - actual_total)
    passed = difference <= Decimal("0.01")

    return {
        "check": "total_reconciliation",
        "expected_total": float(expected_total),
        "actual_total": float(actual_total),
        "difference": float(difference),
        "status": "passed" if passed else "failed",
    }
def validate_vat(
    subtotal: float,
    vat_rate: float,
    vat_amount: float,
) -> dict:
    expected_vat = (
        Decimal(str(subtotal)) * Decimal(str(vat_rate)) / Decimal("100")
    ).quantize(Decimal("0.01"))

    actual_vat = Decimal(str(vat_amount))
    difference = abs(expected_vat - actual_vat)
    passed = difference <= Decimal("0.01")

    return {
        "check": "vat_calculation",
        "expected_vat": float(expected_vat),
        "actual_vat": float(actual_vat),
        "difference": float(difference),
        "status": "passed" if passed else "failed",
    }

def validate_invoice_financials(
    subtotal: float,
    vat_rate: float,
    vat_amount: float,
    total_amount: float,
) -> dict:
    checks = [
        validate_vat(subtotal, vat_rate, vat_amount),
        validate_totals(subtotal, vat_amount, total_amount),
    ]

    overall_status = (
        "passed"
        if all(check["status"] == "passed" for check in checks)
        else "failed"
    )

    return {
        "overall_status": overall_status,
        "checks": checks,
    }