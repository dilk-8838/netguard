from sqlalchemy import ForeignKey, Integer, String
from sqlalchemy.orm import Mapped, mapped_column

from app.core.database import Base


class ScanConfiguration(Base):
    __tablename__ = "scan_configurations"

    id: Mapped[int] = mapped_column(
        Integer,
        primary_key=True,
        index=True
    )

    scan_id: Mapped[int] = mapped_column(
        ForeignKey("scans.id"),
        nullable=False,
        index=True
    )

    configuration_id: Mapped[int] = mapped_column(
        ForeignKey("configurations.id"),
        nullable=False,
        index=True
    )

    device_name: Mapped[str | None] = mapped_column(
        String(255),
        nullable=True
    )

    vendor: Mapped[str | None] = mapped_column(
        String(100),
        nullable=True
    )

    device_role: Mapped[str | None] = mapped_column(
        String(100),
        nullable=True
    )