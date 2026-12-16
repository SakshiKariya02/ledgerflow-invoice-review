
from pathlib import Path

from pypdf import PdfReader

from app.services.storage import STORAGE_DIR


def extract_pdf_text(filename: str) -> str:
    """Extract readable text from a stored PDF invoice."""

    file_path = (STORAGE_DIR / filename).resolve()
    uploads_directory = STORAGE_DIR.resolve()

    if file_path.parent != uploads_directory:
        raise ValueError("Invalid document storage path.")

    if not file_path.exists() or not file_path.is_file():
        raise FileNotFoundError(f"PDF not found: {filename}")

    if file_path.suffix.lower() != ".pdf":
        raise ValueError("Only PDF files are supported.")

    reader = PdfReader(str(file_path))

    if reader.is_encrypted:
        raise ValueError("Encrypted PDFs are not supported.")

    pages = []

    for page in reader.pages:
        text = page.extract_text() or ""
        if text.strip():
            pages.append(text)

    extracted_text = "\n".join(pages)

    if not extracted_text.strip():
        raise ValueError(
            "No readable text found. This PDF may be scanned and require OCR."
        )

    return extracted_text
