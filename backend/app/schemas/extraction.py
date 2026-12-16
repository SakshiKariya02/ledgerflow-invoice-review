from pydantic import BaseModel


class ExtractedDocument(BaseModel):
    vendor_name: str
    supplier_vat_number: str | None = None
    customer_name: str | None = None
    customer_vat_number: str | None = None
    invoice_number: str
    invoice_date: str
    due_date: str | None = None
    currency: str
    subtotal: float
    vat_rate: float
    vat_amount: float
    total_amount: float
    source: str
    original_filename: str