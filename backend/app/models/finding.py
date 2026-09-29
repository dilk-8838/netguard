from datetime import datetime

from sqlalchemy import DateTime, ForeignKey, Integer, String, Text
from sqlalchemy.orm import Mapped, mapped_column

from app.core.database import Base


class Finding(Base):
    __tablename__ = "findings"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)

    scan_id: Mapped[int] = mapped_column(
        ForeignKey("scans.id"),
        nullable=False,
        index=True
    )

    rule_id: Mapped[str] = mapped_column(
        String(100),
        nullable=False,
        index=True
    )

    title: Mapped[str] = mapped_column(
        String(255),
        nullable=False
    )

    description: Mapped[str] = mapped_column(
        Text,
        nullable=False
    )

    severity: Mapped[str] = mapped_column(
        String(30),
        nullable=False
    )

    category: Mapped[str] = mapped_column(
        String(100),
        nullable=False
    )
    framework: Mapped[str | None] = mapped_column(
    String(100),
    nullable=True
    )

    control: Mapped[str | None] = mapped_column(
        String(255),
        nullable=True
    )

    evidence: Mapped[str | None] = mapped_column(
        Text,
        nullable=True
    )

    remediation: Mapped[str | None] = mapped_column(
        Text,
        nullable=True
    )

    ai_analysis_cache: Mapped[str | None] = mapped_column(
        Text,
        nullable=True
    )

    ai_cache_mode: Mapped[str | None] = mapped_column(
        String(30),
        nullable=True
    )

    ai_cache_version: Mapped[str | None] = mapped_column(
        String(20),
        nullable=True
    )

    ai_cache_fingerprint: Mapped[str | None] = mapped_column(
        String(64),
        nullable=True
    )

    ai_cached_at: Mapped[datetime | None] = mapped_column(
        DateTime,
        nullable=True
    )

    status: Mapped[str] = mapped_column(
        String(30),
        default="Open",
        nullable=False
    )

    created_at: Mapped[datetime] = mapped_column(
        DateTime,
        default=datetime.utcnow
    )