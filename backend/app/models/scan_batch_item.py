from sqlalchemy import ForeignKey, Integer, String
from sqlalchemy.orm import Mapped, mapped_column

from app.core.database import Base


class ScanBatchItem(Base):
    __tablename__ = "scan_batch_items"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    batch_id: Mapped[int] = mapped_column(ForeignKey("scan_batches.id"), nullable=False, index=True)
    configuration_id: Mapped[int] = mapped_column(ForeignKey("configurations.id"), nullable=False, index=True)
    scan_id: Mapped[int | None] = mapped_column(ForeignKey("scans.id"), nullable=True, index=True)
    status: Mapped[str] = mapped_column(String(30), default="Queued", nullable=False)
    error_message: Mapped[str | None] = mapped_column(String(500), nullable=True)
