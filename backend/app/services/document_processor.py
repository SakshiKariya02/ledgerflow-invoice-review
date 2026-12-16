
from pathlib import Path

from app.providers.mock_extractor import extract_document
from app.providers.pdf_extractor import extract_pdf_text
from app.providers.invoice_parser import parse_invoice_text
from app.schemas.extraction import ExtractedDocument
from app.services.financial_validator import validate_invoice_financials
from app.services.invoice_validator import validate_invoice_details
from app.services.validation_policy import classify_validation_results
from app.services.approval_policy import evaluate_approval_eligibility


def process_document(
    filename: str,
    stored_filename: str | None = None,
    selected_gl_account: str | None = None,
) -> dict:
    # Use actual PDF text extraction for PDF documents.
    if Path(filename).suffix.lower() == ".pdf":
        if not stored_filename:
            raise ValueError("Stored PDF filename is required.")

        extracted_text = extract_pdf_text(stored_filename)

        extracted_data = parse_invoice_text(
            text=extracted_text,
            filename=filename,
        )

    else:
        # Temporary fallback for image uploads until OCR is implemented.
        extracted_data = extract_document(filename)

    invoice = ExtractedDocument(**extracted_data)

    financial_validation = validate_invoice_financials(
        subtotal=invoice.subtotal,
        vat_rate=invoice.vat_rate,
        vat_amount=invoice.vat_amount,
        total_amount=invoice.total_amount,
    )

    invoice_validation = validate_invoice_details(
        vendor_name=invoice.vendor_name,
        supplier_vat_number=invoice.supplier_vat_number or "",
        customer_name=invoice.customer_name or "",
        customer_vat_number=invoice.customer_vat_number or "",
        invoice_number=invoice.invoice_number,
        invoice_date=invoice.invoice_date,
        currency=invoice.currency,
        total_amount=invoice.total_amount,
        due_date=invoice.due_date,
    )

    all_checks = (
        financial_validation["checks"]
        + invoice_validation["checks"]
    )

    classification = classify_validation_results(all_checks)

    validation_result = {
        "overall_status": classification["overall_status"],
        "can_proceed": classification["can_proceed"],
        "errors": classification["errors"],
        "warnings": classification["warnings"],
        "financial": financial_validation,
        "invoice_details": invoice_validation,
    }

    approval = evaluate_approval_eligibility(
        validation=validation_result,
        selected_gl_account=selected_gl_account,
    )

    return {
        "extraction": invoice.model_dump(),
        "validation": validation_result,
        "approval": approval,
    }
