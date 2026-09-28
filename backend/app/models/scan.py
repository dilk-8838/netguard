from datetime import datetime

from sqlalchemy import DateTime, ForeignKey, Integer, String
from sqlalchemy.orm import Mapped, mapped_column

from app.core.database import Base


class Scan(Base):
    __tablename__ = "scans"

    id: Mapped[int] = mapped_column(
        Integer,
        primary_key=True,
        index=True
    )

    user_id: Mapped[int] = mapped_column(
        ForeignKey("users.id"),
        nullable=False,
        index=True
    )

    user_scan_number: Mapped[int] = mapped_column(
        Integer,
        nullable=False
    )

    status: Mapped[str] = mapped_column(
        String(30),
        default="Pending"
    )

    ai_mode: Mapped[str] = mapped_column(
        String(30),
        default="None"
    )

    risk_score: Mapped[int | None] = mapped_column(
        Integer,
        nullable=True
    )

    compliance_score: Mapped[int | None] = mapped_column(
        Integer,
        nullable=True
    )

    total_findings: Mapped[int] = mapped_column(
        Integer,
        default=0
    )

    high_findings: Mapped[int] = mapped_column(
        Integer,
        default=0
    )

    medium_findings: Mapped[int] = mapped_column(
        Integer,
        default=0
    )

    low_findings: Mapped[int] = mapped_column(
        Integer,
        default=0
    )

    started_at: Mapped[datetime | None] = mapped_column(
        DateTime,
        nullable=True
    )

    completed_at: Mapped[datetime | None] = mapped_column(
        DateTime,
        nullable=True
    )

    error_message: Mapped[str | None] = mapped_column(
        String(500),
        nullable=True
    )