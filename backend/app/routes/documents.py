
from fastapi import APIRouter, Body, Depends, File, HTTPException, UploadFile
from sqlalchemy.orm import Session

from app.database.connection import get_db
from app.repositories.document_repository import (
    create_document,
    find_duplicate_invoice,
    get_all_documents,
    get_document,
    update_document_approval,
    update_document_decision,
    delete_document,
)
from app.services.storage import save_document, delete_document_file
from app.services.document_processor import process_document
from app.services.approval_policy import evaluate_approval_eligibility


router = APIRouter(prefix="/documents", tags=["Documents"])

ALLOWED_TYPES = {
    "application/pdf",
    "image/png",
    "image/jpeg",
}

MAX_FILE_SIZE = 4 * 1024 * 1024


@router.post("/upload")
async def upload_document(
    file: UploadFile = File(...),
    db: Session = Depends(get_db),
):
    if file.content_type not in ALLOWED_TYPES:
        raise HTTPException(
            status_code=400,
            detail="Only PDF, PNG and JPEG files are allowed.",
        )

    content = await file.read()

    if not content:
        raise HTTPException(
            status_code=400,
            detail="The uploaded file is empty.",
        )

    if len(content) > MAX_FILE_SIZE:
        raise HTTPException(
            status_code=400,
            detail="File size must not exceed 4 MB.",
        )

    original_filename = file.filename or "uploaded-document"

    stored_filename = save_document(
        original_filename,
        content,
    )

    processed_data = process_document(
        filename=original_filename,
        stored_filename=stored_filename,
    )

    extraction = processed_data["extraction"]
    validation = processed_data["validation"]

    # Check for an existing invoice using supplier VAT and invoice number.
    duplicate_document = find_duplicate_invoice(
        db=db,
        supplier_vat_number=extraction.get("supplier_vat_number") or "",
        invoice_number=extraction.get("invoice_number") or "",
    )

    # Flag potential duplicates without blocking the upload.
    if duplicate_document is not None:
        duplicate_warning = {
            "check": "duplicate_invoice",
            "status": "warning",
            "message": (
                "Potential duplicate invoice detected. "
                f"An existing invoice with the same supplier VAT number "
                f"and invoice number was found (Document ID: "
                f"{duplicate_document.id}). "
                "Finance review is recommended."
            ),
            "existing_document_id": duplicate_document.id,
        }

        validation["warnings"].append(duplicate_warning)

    document = create_document(
        db=db,
        filename=original_filename,
        stored_filename=stored_filename,
        document_type="invoice",
        extraction=extraction,
        validation=validation,
        approval=processed_data["approval"],
    )

    return {
        "document_id": document.id,
        "filename": document.filename,
        "stored_filename": document.stored_filename,
        "size": len(content),
        "document_type": document.document_type,
        "status": document.status,
        "decision": document.decision,
        "uploaded_at": document.uploaded_at,
        "extraction": document.extraction,
        "validation": document.validation,
        "approval": document.approval,
        "duplicate_detected": duplicate_document is not None,
        "duplicate_of_document_id": (
            duplicate_document.id
            if duplicate_document is not None
            else None
        ),
    }


@router.get("/")
def list_documents(
    db: Session = Depends(get_db),
):
    documents = get_all_documents(db)

    return [
        {
            "document_id": document.id,
            "filename": document.filename,
            "stored_filename": document.stored_filename,
            "document_type": document.document_type,
            "status": document.status,
            "decision": document.decision,
            "reviewed_by": document.reviewed_by,
            "reviewed_at": document.reviewed_at,
            "invoice_number": document.extraction.get("invoice_number"),
            "vendor_name": document.extraction.get("vendor_name"),
            "total_amount": document.extraction.get("total_amount"),
            "currency": document.extraction.get("currency"),
            "uploaded_at": document.uploaded_at,
        }
        for document in documents
    ]


@router.get("/{document_id}")
def retrieve_document(
    document_id: int,
    db: Session = Depends(get_db),
):
    document = get_document(db, document_id)

    if document is None:
        raise HTTPException(
            status_code=404,
            detail="Document not found.",
        )

    return {
        "document_id": document.id,
        "filename": document.filename,
        "stored_filename": document.stored_filename,
        "document_type": document.document_type,
        "status": document.status,
        "decision": document.decision,
        "reviewed_by": document.reviewed_by,
        "reviewed_at": document.reviewed_at,
        "rejection_reason": document.rejection_reason,
        "uploaded_at": document.uploaded_at,
        "extraction": document.extraction,
        "validation": document.validation,
        "approval": document.approval,
    }


@router.post("/{document_id}/gl-account")
def select_gl_account(
    document_id: int,
    selected_gl_account: str | None = Body(..., embed=True),
    db: Session = Depends(get_db),
):
    document = get_document(db, document_id)

    if document is None:
        raise HTTPException(
            status_code=404,
            detail="Document not found.",
        )

    if document.decision != "pending":
        raise HTTPException(
            status_code=400,
            detail="GL account cannot be changed after the invoice has been reviewed.",
        )

    approval = evaluate_approval_eligibility(
        validation=document.validation,
        selected_gl_account=selected_gl_account,
    )

    updated_document = update_document_approval(
        db=db,
        document_id=document_id,
        approval=approval,
    )

    return {
        "document_id": updated_document.id,
        "approval": updated_document.approval,
    }


@router.post("/{document_id}/approve")
def approve_document(
    document_id: int,
    reviewed_by: str = Body(..., embed=True),
    db: Session = Depends(get_db),
):
    document = get_document(db, document_id)

    if document is None:
        raise HTTPException(
            status_code=404,
            detail="Document not found.",
        )

    if document.decision != "pending":
        raise HTTPException(
            status_code=400,
            detail="This invoice has already been reviewed.",
        )

    if not reviewed_by.strip():
        raise HTTPException(
            status_code=400,
            detail="Reviewer name is required.",
        )

    if not document.approval.get("eligible", False):
        raise HTTPException(
            status_code=400,
            detail="This invoice is not eligible for approval.",
        )

    updated_document = update_document_decision(
        db=db,
        document_id=document_id,
        decision="approved",
        reviewed_by=reviewed_by.strip(),
    )

    return {
        "message": "Invoice approved successfully.",
        "document_id": updated_document.id,
        "decision": updated_document.decision,
        "reviewed_by": updated_document.reviewed_by,
        "reviewed_at": updated_document.reviewed_at,
    }


@router.post("/{document_id}/reject")
def reject_document(
    document_id: int,
    reviewed_by: str = Body(..., embed=True),
    rejection_reason: str = Body(...),
    db: Session = Depends(get_db),
):
    document = get_document(db, document_id)

    if document is None:
        raise HTTPException(
            status_code=404,
            detail="Document not found.",
        )

    if document.decision != "pending":
        raise HTTPException(
            status_code=400,
            detail="This invoice has already been reviewed.",
        )

    if not reviewed_by.strip():
        raise HTTPException(
            status_code=400,
            detail="Reviewer name is required.",
        )

    if not rejection_reason.strip():
        raise HTTPException(
            status_code=400,
            detail="A rejection reason is required.",
        )

    updated_document = update_document_decision(
        db=db,
        document_id=document_id,
        decision="rejected",
        reviewed_by=reviewed_by.strip(),
        rejection_reason=rejection_reason.strip(),
    )

    return {
        "message": "Invoice rejected successfully.",
        "document_id": updated_document.id,
        "decision": updated_document.decision,
        "reviewed_by": updated_document.reviewed_by,
        "reviewed_at": updated_document.reviewed_at,
        "rejection_reason": updated_document.rejection_reason,
    }


@router.delete("/{document_id}")
def remove_document(
    document_id: int,
    db: Session = Depends(get_db),
):
    document = get_document(db, document_id)

    if document is None:
        raise HTTPException(
            status_code=404,
            detail="Document not found.",
        )

    try:
        delete_document_file(document.stored_filename)
    except ValueError:
        raise HTTPException(
            status_code=400,
            detail="Invalid document storage path.",
        )

    delete_document(db, document_id)

    return {
        "message": "Document deleted successfully.",
        "document_id": document_id,
    }
