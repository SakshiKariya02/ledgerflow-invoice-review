from datetime import datetime
from pydantic import BaseModel


class UploadResponse(BaseModel):
    document_id: int
    filename: str
    document_type: str
    status: str
    uploaded_at: datetime