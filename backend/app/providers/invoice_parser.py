
import re
from datetime import datetime


def find_value(pattern: str, text: str, flags=re.IGNORECASE) -> str | None:
    match = re.search(pattern, text, flags)
    return match.group(1).strip() if match else None


def parse_date(value: str | None) -> str | None:
    if not value:
        return None

    formats = [
        "%B %d, %Y",
        "%b %d, %Y",
        "%d %B %Y",
        "%d %b %Y",
        "%Y-%m-%d",
        "%d/%m/%Y",
        "%m/%d/%Y",
    ]

    for date_format in formats:
        try:
            return datetime.strptime(value.strip(), date_format).date().isoformat()
        except ValueError:
            continue

    return None


def parse_amount(value: str | None) -> float | None:
    if not value:
        return None

    cleaned = (
        value.replace(",", "")
        .replace("$", "")
        .replace("€", "")
        .replace("£", "")
        .replace("â‚¬", "")
        .replace("Â£", "")
        .strip()
    )

    try:
        return round(float(cleaned), 2)
    except ValueError:
        return None


def find_labeled_amount(label: str, text: str) -> str | None:
    pattern = (
        rf"^[ \t]*{label}[ \t]*:?[ \t]*"
        rf"(?:€|\$|£|â‚¬|Â£)?[ \t]*"
        rf"(?:\([^\)]*\)[ \t]*)?"
        rf"([\d,]+\.\d{{2}})"
    )

    match = re.search(pattern, text, flags=re.IGNORECASE | re.MULTILINE)

    if match:
        return match.group(1)

    # Support labels and amounts on separate lines.
    pattern = (
        rf"^[ \t]*{label}[ \t]*:?[ \t]*\r?\n"
        rf"[ \t]*(?:€|\$|£|â‚¬|Â£)?[ \t]*"
        rf"([\d,]+\.\d{{2}})"
    )

    return find_value(
        pattern,
        text,
        flags=re.IGNORECASE | re.MULTILINE,
    )


def parse_invoice_text(text: str, filename: str) -> dict:
    vendor_name = find_value(
        r"From:\s*\n\s*(.+)",
        text,
    )

    if not vendor_name:
        vendor_name = find_value(
            r"(?m)^([A-Za-z][A-Za-z0-9&.,' -]*B\.V\.)\s*$",
            text,
        )

    if not vendor_name:
        vendor_name = find_value(
            r"(?m)^([A-Za-z][A-Za-z0-9&.,' -]*B\.V\.)\s*$",
            text,
        )

    customer_name = find_value(
        r"To:\s*\n\s*(.+)",
        text,
    )

    if not customer_name:
        customer_name = find_value(
            r"Bill To\s*\n\s*(.+)",
            text,
        )

    supplier_vat_number = find_value(
        r"Supplier VAT\s*:?\s*(\S+)",
        text,
    )

    customer_vat_number = find_value(
        r"Customer VAT\s*:?\s*(\S+)",
        text,
    )

    invoice_number = find_value(
        r"Invoice Number\s*:?\s*([A-Z0-9-]+)",
        text,
    )

    if not invoice_number:
        invoice_number = find_value(
            r"Invoice number\s+([A-Z0-9-]+)",
            text,
        )

    if not invoice_number:
        invoice_number = find_value(
            r"(?m)^([A-Z0-9]+(?:-[A-Z0-9]+)+)$",
            text,
        )

    date_pattern = (
        r"([A-Za-z]+\s+\d{1,2},\s*\d{4}|"
        r"\d{1,2}\s+[A-Za-z]+\s+\d{4}|"
        r"\d{4}-\d{2}-\d{2}|"
        r"\d{1,2}/\d{1,2}/\d{4})"
    )

    invoice_date_raw = find_value(
        rf"Invoice Date\s*:?\s*{date_pattern}",
        text,
    )

    if not invoice_date_raw:
        invoice_date_raw = find_value(
            rf"Invoice date\s+{date_pattern}",
            text,
        )

    due_date_raw = find_value(
        rf"Due Date\s*:?\s*{date_pattern}",
        text,
    )

    if not due_date_raw:
        due_date_raw = find_value(
            rf"Due date\s+{date_pattern}",
            text,
        )

    subtotal_raw = find_labeled_amount(
        "(?:Sub\\s*Total|Subtotal)",
        text,
    )

    tax_raw = find_labeled_amount(
        "(?:Tax|VAT)(?:\\s*\\([^)]*\\))?",
        text,
    )

    total_raw = find_labeled_amount(
        "(?:Total Due|Total)",
        text,
    )

    subtotal = parse_amount(subtotal_raw)
    vat_amount = parse_amount(tax_raw)
    total_amount = parse_amount(total_raw)

    required_fields = [
        vendor_name,
        invoice_number,
        invoice_date_raw,
        subtotal,
        vat_amount,
        total_amount,
    ]

    if not all(value is not None for value in required_fields):
        missing = [
            name
            for name, value in zip(
                [
                    "vendor_name",
                    "invoice_number",
                    "invoice_date",
                    "subtotal",
                    "vat_amount",
                    "total_amount",
                ],
                required_fields,
            )
            if value is None
        ]

        raise ValueError(
            "Could not identify required invoice fields: "
            + ", ".join(missing)
        )

    vat_rate = (
        round((vat_amount / subtotal) * 100, 2)
        if subtotal
        else 0.0
    )

    if "$" in text:
        currency = "USD"
    elif "€" in text or "â‚¬" in text:
        currency = "EUR"
    elif "£" in text or "Â£" in text:
        currency = "GBP"
    else:
        currency = "UNKNOWN"

    return {
        "vendor_name": vendor_name,
        "supplier_vat_number": supplier_vat_number,
        "customer_name": customer_name,
        "customer_vat_number": customer_vat_number,
        "invoice_number": invoice_number,
        "invoice_date": parse_date(invoice_date_raw),
        "due_date": parse_date(due_date_raw),
        "currency": currency,
        "subtotal": subtotal,
        "vat_rate": vat_rate,
        "vat_amount": vat_amount,
        "total_amount": total_amount,
        "source": "pdf_text",
        "original_filename": filename,
    }
