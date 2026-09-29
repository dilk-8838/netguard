from app.models import configuration
from app.scanner.detector import detect_vendor
import hashlib
import os
import re
import uuid

from fastapi import APIRouter, Depends, File, HTTPException, UploadFile
from sqlalchemy.orm import Session

from app.core.database import SessionLocal
from app.models.configuration import Configuration
from app.models.scan_configuration import ScanConfiguration
from app.models.user import User
from app.api.auth import get_current_user

ALLOWED_EXTENSIONS = {".txt", ".cfg", ".conf"}

MAX_FILE_SIZE = 5 * 1024 * 1024  # 5 MB

SAFE_FILENAME_PATTERN = re.compile(
    r"^[A-Za-z0-9._-]+$"
)

router = APIRouter(
    prefix="/api/configurations",
    tags=["Configurations"]
)


UPLOAD_DIR = "storage/configurations"

def get_db():
    db = SessionLocal()

    try:
        yield db
    finally:
        db.close()


@router.post("/upload")
async def upload_configuration(
    file: UploadFile = File(...),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    if not file.filename:
        raise HTTPException(
            status_code=400,
            detail="No file selected."
        )

    original_filename = os.path.basename(file.filename)
    extension = os.path.splitext(original_filename)[1].lower()
    if not SAFE_FILENAME_PATTERN.fullmatch(original_filename):
        raise HTTPException(
            status_code=400,
            detail="Filename contains invalid characters."
        )

    if extension not in ALLOWED_EXTENSIONS:
        raise HTTPException(
            status_code=400,
            detail="Unsupported configuration file type."
        )

    file_content = await file.read()

    if len(file_content) > MAX_FILE_SIZE:
        raise HTTPException(
            status_code=413,
            detail="File size exceeds the 5 MB limit."
        )

    if not file_content:
        raise HTTPException(
            status_code=400,
            detail="The uploaded file is empty."
        )

    file_hash = hashlib.sha256(file_content).hexdigest()
    config_text = file_content.decode("utf-8", errors="ignore")

    vendor_result = detect_vendor(config_text)

    detected_vendor = vendor_result["vendor"]
    os.makedirs(UPLOAD_DIR, exist_ok=True)

    existing_configuration = (
        db.query(Configuration)
        .filter(
            Configuration.user_id == current_user.id,
            Configuration.file_hash == file_hash
        )
        .order_by(Configuration.created_at.desc())
        .first()
    )

    stored_filename = f"{uuid.uuid4().hex}{extension}"
    storage_path = os.path.join(
        UPLOAD_DIR,
        stored_filename
    )

    absolute_upload_dir = os.path.abspath(UPLOAD_DIR)
    absolute_storage_path = os.path.abspath(storage_path)

    if not absolute_storage_path.startswith(
        absolute_upload_dir + os.sep
    ):
        raise HTTPException(
            status_code=400,
            detail="Invalid storage path."
        )

    with open(storage_path, "wb") as stored_file:
        stored_file.write(file_content)

    if existing_configuration:
        configuration = existing_configuration
        configuration.filename = original_filename
        configuration.storage_path = storage_path
        configuration.file_size = len(file_content)
        configuration.config_text = config_text
        configuration.detected_vendor = detected_vendor
    else:
        configuration = Configuration(
            user_id=current_user.id,
            filename=original_filename,
            storage_path=storage_path,
            file_hash=file_hash,
            file_size=len(file_content),
            config_text=config_text,
            detected_vendor=detected_vendor
        )
        db.add(configuration)

    db.commit()
    db.refresh(configuration)

    return {
    "message": "Configuration uploaded successfully.",
    "configuration_id": configuration.id,
    "filename": configuration.filename,
    "file_size": configuration.file_size,
    "file_hash": configuration.file_hash,
    "detected_vendor": configuration.detected_vendor,
    "selected_vendor": configuration.selected_vendor,
    "created_at": configuration.created_at
}

@router.get("")
def get_configurations(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    configurations = (
        db.query(Configuration)
        .filter(Configuration.user_id == current_user.id)
        .order_by(Configuration.created_at.desc())
        .all()
    )

    # Old rows may point to files lost from an ephemeral application
    # filesystem. Keep them for scan history, but do not offer them as
    # reusable configurations unless their content is still available.
    available_configurations = []
    seen_hashes = set()

    for configuration in configurations:
        content_available = (
            bool(configuration.config_text)
            or os.path.exists(configuration.storage_path)
        )

        if not content_available:
            continue

        if configuration.file_hash in seen_hashes:
            continue

        seen_hashes.add(configuration.file_hash)
        available_configurations.append(configuration)

    return [
        {
            "id": configuration.id,
            "filename": configuration.filename,
            "file_size": configuration.file_size,
            "detected_vendor": configuration.detected_vendor,
            "selected_vendor": configuration.selected_vendor,
            "created_at": configuration.created_at
        }
        for configuration in available_configurations
    ]

@router.get("/{configuration_id}")
def get_configuration(
    configuration_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    configuration = (
        db.query(Configuration)
        .filter(
            Configuration.id == configuration_id,
            Configuration.user_id == current_user.id
        )
        .first()
    )

    if not configuration:
        raise HTTPException(
            status_code=404,
            detail="Configuration not found."
        )

    return {
        "id": configuration.id,
        "filename": configuration.filename,
        "file_size": configuration.file_size,
        "file_hash": configuration.file_hash,
        "detected_vendor": configuration.detected_vendor,
        "selected_vendor": configuration.selected_vendor,
        "created_at": configuration.created_at
    }


@router.delete("/{configuration_id}")
def delete_configuration(
    configuration_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    configuration = (
        db.query(Configuration)
        .filter(
            Configuration.id == configuration_id,
            Configuration.user_id == current_user.id
        )
        .first()
    )

    if not configuration:
        raise HTTPException(
            status_code=404,
            detail="Configuration not found."
        )

    existing_scan = (
        db.query(ScanConfiguration)
        .filter(
            ScanConfiguration.configuration_id == configuration.id
        )
        .first()
    )

    if existing_scan:
        raise HTTPException(
            status_code=409,
            detail="Configuration cannot be deleted because it is linked to an existing scan."
        )

    if os.path.exists(configuration.storage_path):
        os.remove(configuration.storage_path)

    db.delete(configuration)
    db.commit()

    return {
        "message": "Configuration deleted successfully."
    }