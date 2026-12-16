from typing import Any


def extract_document(filename: str) -> dict[str, Any]:
    return {
        "vendor_name": "Northstar Office Supplies B.V.",
        "supplier_vat_number": "NL100000009B01",
        "customer_name": "Northstar Facilities B.V.",
        "customer_vat_number": "NL00449544B01",
        "invoice_number": "INV-2026-001",
        "invoice_date": "2026-12-01",
        "due_date": "2026-12-31",
        "currency": "EUR",
        "subtotal": 1000.00,
        "vat_rate": 21.0,
        "vat_amount": 210.00,
        "total_amount": 1210.00,
        "source": "mock",
        "original_filename": filename,
    }