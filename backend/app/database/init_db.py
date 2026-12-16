

from sqlalchemy import inspect, text

from app.database.connection import Base, engine
from app.models.document import Document


def initialize_database() -> None:
    Base.metadata.create_all(bind=engine)

    inspector = inspect(engine)
    existing_columns = {
        column["name"]
        for column in inspector.get_columns("documents")
    }

    migrations = {
        "decision": (
            "ALTER TABLE documents "
            "ADD COLUMN decision VARCHAR(30) "
            "NOT NULL DEFAULT 'pending'"
        ),
        "reviewed_by": (
            "ALTER TABLE documents "
            "ADD COLUMN reviewed_by VARCHAR(100)"
        ),
        "reviewed_at": (
            "ALTER TABLE documents "
            "ADD COLUMN reviewed_at DATETIME"
        ),
        "rejection_reason": (
            "ALTER TABLE documents "
            "ADD COLUMN rejection_reason VARCHAR(1000)"
        ),
    }

    with engine.begin() as connection:
        for column_name, migration_sql in migrations.items():
            if column_name not in existing_columns:
                connection.execute(text(migration_sql))

