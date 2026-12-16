

from pathlib import Path
from uuid import uuid4


STORAGE_DIR = Path(__file__).resolve().parents[2] / "storage" / "uploads"


def save_document(filename: str, content: bytes) -> str:
    STORAGE_DIR.mkdir(parents=True, exist_ok=True)

    extension = Path(filename).suffix.lower()
    stored_filename = f"{uuid4().hex}{extension}"

    destination = STORAGE_DIR / stored_filename
    destination.write_bytes(content)

    return stored_filename


def delete_document_file(stored_filename: str) -> bool:
    """
    Delete a stored document safely.

    Only files directly inside the uploads directory
    can be deleted.
    """

    uploads_directory = STORAGE_DIR.resolve()
    file_path = (uploads_directory / stored_filename).resolve()

    if file_path.parent != uploads_directory:
        raise ValueError("Invalid document storage path.")

    if not file_path.exists():
        return False

    if not file_path.is_file():
        raise ValueError("The requested document is not a file.")

    file_path.unlink()

    return True

