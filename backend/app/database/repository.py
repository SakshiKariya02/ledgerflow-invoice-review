
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.database.connection import SessionLocal
from app.models.document import Document


def create_document(
    filename: str,
    stored_filename: str,
    document_type: str,
    status: str,
    extraction: dict,
    validation: dict,
    approval: dict,
) -> Document:
    with SessionLocal() as session:
        document = Document(
            filename=filename,
            stored_filename=stored_filename,
            document_type=document_type,
            status=status,
            extraction=extraction,
            validation=validation,
            approval=approval,
        )
        session.add(document)
        session.commit()
        session.refresh(document)
        return document


def get_all_documents() -> list[Document]:
    with SessionLocal() as session:
        statement = select(Document).order_by(Document.uploaded_at.desc())
        return list(session.scalars(statement).all())


def get_document(document_id: int) -> Document | None:
    with SessionLocal() as session:
        return session.get(Document, document_id)


def update_document_approval(
    document_id: int,
    approval: dict,
) -> Document | None:
    with SessionLocal() as session:
        document = session.get(Document, document_id)

        if document is None:
            return None

        document.approval = approval
        session.commit()
        session.refresh(document)
        return document


def delete_document(document_id: int) -> Document | None:
    with SessionLocal() as session:
        document = session.get(Document, document_id)

        if document is None:
            return None

        session.delete(document)
        session.commit()
        return document
