import pytest
from fastapi import BackgroundTasks, HTTPException
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker

from app.core.database import Base
from app.core.redaction import redact_sensitive_text
from app.models.configuration import Configuration
from app.models.finding import Finding
from app.models.scan import Scan
from app.models.scan_batch import ScanBatch
from app.models.scan_batch_item import ScanBatchItem
from app.models.scan_configuration import ScanConfiguration
from app.models.user import User
from app.api.scan_batches import CreateBatchRequest, create_scan_batch, get_scan_batch


@pytest.fixture()
def db():
    engine = create_engine("sqlite:///:memory:")
    Base.metadata.create_all(bind=engine)
    Session = sessionmaker(bind=engine)
    session = Session()
    try:
        yield session
    finally:
        session.close()


def make_user(db, email: str) -> User:
    user = User(full_name=email.split("@")[0], email=email, password_hash="test")
    db.add(user)
    db.commit()
    db.refresh(user)
    return user


def make_config(db, user: User, name: str) -> Configuration:
    config = Configuration(
        user_id=user.id,
        filename=name,
        storage_path="encrypted-db://test",
        file_hash=(name.encode().hex() + "0" * 64)[:64],
        file_size=10,
        config_ciphertext="encrypted",
        detected_vendor="Cisco",
    )
    db.add(config)
    db.commit()
    db.refresh(config)
    return config


def test_batch_detail_is_owner_scoped(db):
    owner = make_user(db, "owner@example.com")
    other = make_user(db, "other@example.com")
    config = make_config(db, owner, "owner.cfg")

    batch = ScanBatch(user_id=owner.id, status="Queued", ai_mode="None", total_items=1)
    db.add(batch)
    db.commit()
    db.refresh(batch)
    db.add(ScanBatchItem(batch_id=batch.id, configuration_id=config.id, status="Queued"))
    db.commit()

    result = get_scan_batch(batch.id, current_user=owner, db=db)
    assert result["batch_id"] == batch.id

    with pytest.raises(HTTPException) as exc:
        get_scan_batch(batch.id, current_user=other, db=db)
    assert exc.value.status_code == 404


def test_batch_creation_rejects_configuration_owned_by_another_user(db):
    owner = make_user(db, "owner2@example.com")
    other = make_user(db, "other2@example.com")
    foreign_config = make_config(db, other, "foreign.cfg")

    with pytest.raises(HTTPException) as exc:
        create_scan_batch(
            CreateBatchRequest(configuration_ids=[foreign_config.id], ai_mode="None"),
            BackgroundTasks(),
            current_user=owner,
            db=db,
        )

    assert exc.value.status_code == 400
    assert "not owned" in str(exc.value.detail).lower()


@pytest.mark.parametrize(
    "source,secret",
    [
        ("enable secret 9 hunter2", "hunter2"),
        ("username admin secret Sup3rSecret", "Sup3rSecret"),
        ("snmp-server community public RO", "public"),
        ("api_key=abcdef123456", "abcdef123456"),
        (
            "-----BEGIN PRIVATE KEY-----\nSECRETKEYDATA\n-----END PRIVATE KEY-----",
            "SECRETKEYDATA",
        ),
    ],
)
def test_secret_redaction_removes_recognized_secret_material(source, secret):
    redacted = redact_sensitive_text(source)
    assert secret not in redacted
    assert "REDACTED" in redacted
