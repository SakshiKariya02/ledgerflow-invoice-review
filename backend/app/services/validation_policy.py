BLOCKING_CHECKS = {
    "vendor_name",
    "supplier_vat_number",
    "customer_name",
    "customer_vat_number",
    "invoice_number",
    "invoice_date",
    "currency",
    "positive_total",
    "due_date_order",
    "vat_calculation",
    "total_reconciliation",
    "duplicate_invoice",
}

WARNING_CHECKS = {
    "purchase_order_number",
    "extraction_confidence",
}


def classify_validation_results(checks: list[dict]) -> dict:
    errors = []
    warnings = []

    for check in checks:
        check_name = check.get("check")
        status = check.get("status")

        if status == "failed":
            if check_name in BLOCKING_CHECKS:
                errors.append(check)
            elif check_name in WARNING_CHECKS:
                warnings.append(check)

    if errors:
        overall_status = "failed"
    elif warnings:
        overall_status = "warning"
    else:
        overall_status = "passed"

    return {
        "overall_status": overall_status,
        "can_proceed": len(errors) == 0,
        "errors": errors,
        "warnings": warnings,
    }