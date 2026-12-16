from datetime import date
from stdnum.nl import btw

from app.services.customer_policy import (
    EXPECTED_CUSTOMER_NAME,
    EXPECTED_CUSTOMER_VAT_NUMBER,
)


def validate_dutch_vat(vat_number: str) -> str:
    if not vat_number or not vat_number.strip():
        return "failed"

    try:
        return "passed" if btw.is_valid(vat_number.strip()) else "failed"
    except (ValueError, TypeError):
        return "failed"


def validate_invoice_details(
    vendor_name: str,
    supplier_vat_number: str,
    customer_name: str,
    customer_vat_number: str,
    invoice_number: str,
    invoice_date: str,
    currency: str,
    total_amount: float,
    due_date: str | None = None,
) -> dict:

    checks = []

    checks.append({
        "check": "vendor_name",
        "status": "passed" if vendor_name and vendor_name.strip() else "failed",
    })

    checks.append({
        "check": "supplier_vat_number",
        "status": validate_dutch_vat(supplier_vat_number),
    })

    normalized_customer_name = (
        " ".join(customer_name.strip().casefold().split())
        if customer_name
        else ""
    )

    expected_customer_name = (
        " ".join(EXPECTED_CUSTOMER_NAME.strip().casefold().split())
    )

    checks.append({
        "check": "customer_name",
        "status": (
            "passed"
            if normalized_customer_name == expected_customer_name
            else "failed"
        ),
    })

    normalized_customer_vat = (
        customer_vat_number.strip().upper().replace(" ", "")
        if customer_vat_number
        else ""
    )

    expected_customer_vat = (
        EXPECTED_CUSTOMER_VAT_NUMBER.strip().upper().replace(" ", "")
    )

    checks.append({
        "check": "customer_vat_number",
        "status": (
            "passed"
            if (
                validate_dutch_vat(customer_vat_number) == "passed"
                and normalized_customer_vat == expected_customer_vat
            )
            else "failed"
        ),
    })

    checks.append({
        "check": "invoice_number",
        "status": "passed" if invoice_number and invoice_number.strip() else "failed",
    })

    try:
        parsed_invoice_date = date.fromisoformat(invoice_date)
        date_status = "passed"
    except (ValueError, TypeError):
        parsed_invoice_date = None
        date_status = "failed"

    checks.append({
        "check": "invoice_date",
        "status": date_status,
    })

    date_order_status = "passed"

    if due_date:
        try:
            parsed_due_date = date.fromisoformat(due_date)

            if (
                parsed_invoice_date is None
                or parsed_due_date < parsed_invoice_date
            ):
                date_order_status = "failed"

        except (ValueError, TypeError):
            date_order_status = "failed"

    checks.append({
        "check": "due_date_order",
        "status": date_order_status,
    })

    checks.append({
        "check": "currency",
        "status": "passed" if currency and currency.strip() else "failed",
    })

    checks.append({
        "check": "positive_total",
        "status": "passed" if total_amount > 0 else "failed",
    })

    overall_status = (
        "passed"
        if all(check["status"] == "passed" for check in checks)
        else "failed"
    )

    return {
        "overall_status": overall_status,
        "checks": checks,
    }