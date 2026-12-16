
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.models.document import Document


def create_document(
    db: Session,
    filename: str,
    stored_filename: str,
    document_type: str,
    extraction: dict,
    validation: dict,
    approval: dict,
) -> Document:
    document = Document(
        filename=filename,
        stored_filename=stored_filename,
        document_type=document_type,
        status="processed",
        extraction=extraction,
        validation=validation,
        approval=approval,
    )

    db.add(document)
    db.commit()
    db.refresh(document)

    return document


def get_document(
    db: Session,
    document_id: int,
) -> Document | None:
    return db.get(Document, document_id)


def get_all_documents(db: Session) -> list[Document]:
    statement = select(Document).order_by(
        Document.uploaded_at.desc()
    )
    return list(db.scalars(statement).all())

def find_duplicate_invoice(
    db: Session,
    supplier_vat_number: str,
    invoice_number: str,
) -> Document | None:
    documents = get_all_documents(db)

    normalized_vat = supplier_vat_number.strip().upper()
    normalized_invoice = invoice_number.strip().upper()

    for document in documents:
        extraction = document.extraction or {}

        existing_vat = (
            extraction.get("supplier_vat_number") or ""
        ).strip().upper()

        existing_invoice = (
            extraction.get("invoice_number") or ""
        ).strip().upper()

        if (
            existing_vat == normalized_vat
            and existing_invoice == normalized_invoice
        ):
            return document

    return None


def update_document_approval(
    db: Session,
    document_id: int,
    approval: dict,
) -> Document | None:
    document = db.get(Document, document_id)

    if document is None:
        return None

    document.approval = approval
    db.commit()
    db.refresh(document)

    return document


def delete_document(
    db: Session,
    document_id: int,
) -> Document | None:
    document = db.get(Document, document_id)

    if document is None:
        return None

    db.delete(document)
    db.commit()

    return document

def update_document_decision(
    db: Session,
    document_id: int,
    decision: str,
    reviewed_by: str,
    rejection_reason: str | None = None,
) -> Document | None:
    from datetime import datetime, timezone

    document = db.get(Document, document_id)

    if document is None:
        return None

    document.decision = decision
    document.reviewed_by = reviewed_by
    document.reviewed_at = datetime.now(timezone.utc)
    document.rejection_reason = rejection_reason

    db.commit()
    db.refresh(document)

    return document
