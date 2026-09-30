from app.models import configuration
from app.scanner.detector import detect_vendor
from app.scanner.bundle import MAX_DEVICES_PER_BUNDLE, split_configuration_bundle
import hashlib
import os
import re
import uuid

from app.core.config_crypto import encrypt_config_text

from fastapi import APIRouter, Depends, File, HTTPException, UploadFile
from sqlalchemy.orm import Session

from app.core.database import SessionLocal
from app.models.configuration import Configuration
from app.models.scan_configuration import ScanConfiguration
from app.models.scan_batch_item import ScanBatchItem
from app.models.user import User
from app.api.auth import get_current_user

ALLOWED_EXTENSIONS = {".txt", ".cfg", ".conf"}

MAX_FILE_SIZE = 5 * 1024 * 1024  # 5 MB
MAX_BULK_FILES = 500
MAX_BULK_TOTAL_SIZE = 100 * 1024 * 1024  # 100 MB

SAFE_FILENAME_PATTERN = re.compile(
    r"^[A-Za-z0-9][A-Za-z0-9._()\- ]{0,254}$"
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
        raise HTTPException(status_code=400, detail="No file selected.")

    original_filename = os.path.basename(file.filename)
    extension = os.path.splitext(original_filename)[1].lower()

    if not SAFE_FILENAME_PATTERN.fullmatch(original_filename):
        raise HTTPException(status_code=400, detail="Filename contains invalid characters.")

    if extension not in ALLOWED_EXTENSIONS:
        raise HTTPException(status_code=400, detail="Unsupported configuration file type.")

    file_content = await file.read()

    if len(file_content) > MAX_BULK_TOTAL_SIZE:
        raise HTTPException(
            status_code=413,
            detail="A single bundle file cannot exceed the 100 MB batch limit."
        )

    if not file_content:
        raise HTTPException(status_code=400, detail="The uploaded file is empty.")

    config_text = file_content.decode("utf-8", errors="ignore")
    device_configs = split_configuration_bundle(config_text)

    if len(device_configs) == 1 and len(file_content) > MAX_FILE_SIZE:
        raise HTTPException(
            status_code=413,
            detail="A single device configuration cannot exceed 5 MB. Larger files must contain a detectable multi-device bundle."
        )

    if len(device_configs) > MAX_DEVICES_PER_BUNDLE:
        raise HTTPException(
            status_code=400,
            detail=f"A single bundle can contain at most {MAX_DEVICES_PER_BUNDLE} device configurations."
        )

    results = []
    stem = os.path.splitext(original_filename)[0]

    for index, device_text in enumerate(device_configs, start=1):
        encoded = device_text.encode("utf-8")

        if len(encoded) > MAX_FILE_SIZE:
            raise HTTPException(
                status_code=413,
                detail=f"Device configuration #{index} exceeds the 5 MB per-device limit."
            )

        file_hash = hashlib.sha256(encoded).hexdigest()
        detected_vendor = detect_vendor(device_text)["vendor"]
        encrypted_config = encrypt_config_text(device_text)

        existing_configuration = (
            db.query(Configuration)
            .filter(
                Configuration.user_id == current_user.id,
                Configuration.file_hash == file_hash
            )
            .order_by(Configuration.created_at.desc())
            .first()
        )

        generated_name = (
            original_filename
            if len(device_configs) == 1
            else f"{stem}__device_{index:03d}{extension}"
        )
        storage_path = f"encrypted-db://{uuid.uuid4().hex}"

        if existing_configuration:
            configuration = existing_configuration
            if (
                configuration.storage_path
                and not configuration.storage_path.startswith("encrypted-db://")
                and os.path.exists(configuration.storage_path)
            ):
                try:
                    os.remove(configuration.storage_path)
                except OSError:
                    pass

            configuration.filename = generated_name
            configuration.storage_path = storage_path
            configuration.file_size = len(encoded)
            configuration.config_ciphertext = encrypted_config
            configuration.config_text = None
            configuration.detected_vendor = detected_vendor
        else:
            configuration = Configuration(
                user_id=current_user.id,
                filename=generated_name,
                storage_path=storage_path,
                file_hash=file_hash,
                file_size=len(encoded),
                config_text=None,
                config_ciphertext=encrypted_config,
                detected_vendor=detected_vendor,
            )
            db.add(configuration)

        db.flush()

        results.append({
            "configuration_id": configuration.id,
            "filename": configuration.filename,
            "file_size": configuration.file_size,
            "file_hash": configuration.file_hash,
            "detected_vendor": configuration.detected_vendor,
            "selected_vendor": configuration.selected_vendor,
            "created_at": configuration.created_at,
        })

    db.commit()

    first = results[0]

    return {
        "message": (
            "Configuration uploaded successfully."
            if len(results) == 1
            else f"Bundle detected and split into {len(results)} device configurations."
        ),
        "bundle_detected": len(results) > 1,
        "bundle_size": len(results),
        "configuration_ids": [item["configuration_id"] for item in results],
        "configurations": results,
        **first,
    }


@router.post("/bulk-upload")
async def bulk_upload_configurations(
    files: list[UploadFile] = File(...),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    if not files:
        raise HTTPException(status_code=400, detail="No files selected.")

    if len(files) > MAX_BULK_FILES:
        raise HTTPException(
            status_code=400,
            detail=f"A bulk upload can contain at most {MAX_BULK_FILES} files."
        )

    prepared = []
    total_size = 0

    for file in files:
        if not file.filename:
            raise HTTPException(status_code=400, detail="One or more files have no filename.")

        original_filename = os.path.basename(file.filename)
        extension = os.path.splitext(original_filename)[1].lower()

        if not SAFE_FILENAME_PATTERN.fullmatch(original_filename):
            raise HTTPException(
                status_code=400,
                detail=f"Invalid filename: {original_filename}"
            )

        if extension not in ALLOWED_EXTENSIONS:
            raise HTTPException(
                status_code=400,
                detail=f"Unsupported file type: {original_filename}"
            )

        file_content = await file.read()

        if not file_content:
            raise HTTPException(
                status_code=400,
                detail=f"Uploaded file is empty: {original_filename}"
            )

        if len(file_content) > MAX_FILE_SIZE:
            raise HTTPException(
                status_code=413,
                detail=f"File exceeds the 5 MB limit: {original_filename}"
            )

        total_size += len(file_content)
        if total_size > MAX_BULK_TOTAL_SIZE:
            raise HTTPException(
                status_code=413,
                detail="Bulk upload exceeds the 100 MB total limit."
            )

        config_text = file_content.decode("utf-8", errors="ignore")
        file_hash = hashlib.sha256(file_content).hexdigest()
        vendor_result = detect_vendor(config_text)

        prepared.append({
            "filename": original_filename,
            "extension": extension,
            "file_size": len(file_content),
            "file_hash": file_hash,
            "config_text": config_text,
            "detected_vendor": vendor_result["vendor"],
        })

    results = []

    for item in prepared:
        existing = (
            db.query(Configuration)
            .filter(
                Configuration.user_id == current_user.id,
                Configuration.file_hash == item["file_hash"]
            )
            .order_by(Configuration.created_at.desc())
            .first()
        )

        encrypted_config = encrypt_config_text(item["config_text"])
        storage_path = f"encrypted-db://{uuid.uuid4().hex}"

        if existing:
            configuration = existing
            if (
                configuration.storage_path
                and not configuration.storage_path.startswith("encrypted-db://")
                and os.path.exists(configuration.storage_path)
            ):
                try:
                    os.remove(configuration.storage_path)
                except OSError:
                    pass

            configuration.filename = item["filename"]
            configuration.storage_path = storage_path
            configuration.file_size = item["file_size"]
            configuration.config_text = None
            configuration.config_ciphertext = encrypted_config
            configuration.detected_vendor = item["detected_vendor"]
        else:
            configuration = Configuration(
                user_id=current_user.id,
                filename=item["filename"],
                storage_path=storage_path,
                file_hash=item["file_hash"],
                file_size=item["file_size"],
                config_text=None,
                config_ciphertext=encrypted_config,
                detected_vendor=item["detected_vendor"],
            )
            db.add(configuration)

        db.flush()

        results.append({
            "configuration_id": configuration.id,
            "filename": configuration.filename,
            "file_size": configuration.file_size,
            "file_hash": configuration.file_hash,
            "detected_vendor": configuration.detected_vendor,
        })

    db.commit()

    return {
        "uploaded": len(results),
        "total_bytes": total_size,
        "configurations": results,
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
            bool(configuration.config_ciphertext)
            or bool(configuration.config_text)
            or (
                configuration.storage_path
                and not configuration.storage_path.startswith("encrypted-db://")
                and os.path.exists(configuration.storage_path)
            )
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
        raise HTTPException(status_code=404, detail="Configuration not found.")

    linked_scan = (
        db.query(ScanConfiguration)
        .filter(ScanConfiguration.configuration_id == configuration.id)
        .first()
    )
    linked_batch = (
        db.query(ScanBatchItem)
        .filter(ScanBatchItem.configuration_id == configuration.id)
        .first()
    )

    if (
        configuration.storage_path
        and not configuration.storage_path.startswith(("encrypted-db://", "deleted://"))
        and os.path.exists(configuration.storage_path)
    ):
        try:
            os.remove(configuration.storage_path)
        except OSError:
            pass

    if linked_scan or linked_batch:
        # Preserve referential integrity for historical scan/batch records,
        # but remove the reusable uploaded configuration contents.
        configuration.config_text = None
        configuration.config_ciphertext = None
        configuration.storage_path = f"deleted://{uuid.uuid4().hex}"
        db.commit()

        return {
            "message": "Configuration content deleted. Historical scan metadata was retained.",
            "content_deleted": True,
            "metadata_retained": True,
        }

    db.delete(configuration)
    db.commit()

    return {
        "message": "Configuration deleted successfully.",
        "content_deleted": True,
        "metadata_retained": False,
    }
