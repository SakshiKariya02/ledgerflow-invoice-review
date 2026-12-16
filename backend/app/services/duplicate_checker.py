def create_invoice_key(
    supplier_vat_number: str,
    invoice_number: str,
) -> tuple[str, str]:
    normalized_supplier_vat = (
        supplier_vat_number.strip().upper().replace(" ", "")
        if supplier_vat_number
        else ""
    )

    normalized_invoice_number = (
        invoice_number.strip().upper()
        if invoice_number
        else ""
    )

    return normalized_supplier_vat, normalized_invoice_number


def check_duplicate_invoice(
    supplier_vat_number: str,
    invoice_number: str,
    existing_invoices: list[dict],
) -> dict:

    current_key = create_invoice_key(
        supplier_vat_number,
        invoice_number,
    )

    is_duplicate = any(
        create_invoice_key(
            invoice.get("supplier_vat_number", ""),
            invoice.get("invoice_number", ""),
        ) == current_key
        for invoice in existing_invoices
    )

    return {
        "check": "duplicate_invoice",
        "status": "failed" if is_duplicate else "passed",
        "is_duplicate": is_duplicate,
    }