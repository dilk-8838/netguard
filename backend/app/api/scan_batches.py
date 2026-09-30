import logging
from datetime import datetime

from fastapi import APIRouter, BackgroundTasks, Depends, HTTPException, Response
from pydantic import BaseModel
from sqlalchemy.orm import Session

from app.api.auth import get_current_user
from app.core.database import SessionLocal
from app.models.configuration import Configuration
from app.models.finding import Finding
from app.models.scan import Scan
from app.models.scan_batch import ScanBatch
from app.models.scan_batch_item import ScanBatchItem
from app.models.scan_configuration import ScanConfiguration
from app.models.user import User
from app.services.scan_service import process_configuration
from app.services.report_pdf import build_batch_report_pdf


logger = logging.getLogger("netguard.scan_batches")

router = APIRouter(prefix="/api/scan-batches", tags=["Scan Batches"])

ALLOWED_AI_MODES = {"None", "Local Llama", "Llama 3.2", "NVIDIA NIM"}
MAX_BATCH_ITEMS = 500


class CreateBatchRequest(BaseModel):
    configuration_ids: list[int]
    ai_mode: str = "None"


def get_db():
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()


def _process_batch(batch_id: int, user_id: int):
    db = SessionLocal()
    try:
        batch = db.query(ScanBatch).filter(
            ScanBatch.id == batch_id,
            ScanBatch.user_id == user_id,
        ).first()
        if not batch:
            return

        batch.status = "Running"
        if batch.started_at is None:
            batch.started_at = datetime.utcnow()

        items = (
            db.query(ScanBatchItem)
            .filter(ScanBatchItem.batch_id == batch.id)
            .order_by(ScanBatchItem.id.asc())
            .all()
        )

        batch.completed_items = sum(1 for item in items if item.status == "Completed")
        batch.failed_items = sum(1 for item in items if item.status == "Failed")
        db.commit()

        for item in items:
            if item.status in {"Completed", "Failed"}:
                continue

            logger.info("Batch %s processing configuration %s", batch.id, item.configuration_id)
            item.status = "Running"
            db.commit()

            configuration = (
                db.query(Configuration)
                .filter(
                    Configuration.id == item.configuration_id,
                    Configuration.user_id == user_id,
                )
                .first()
            )

            if not configuration:
                item.status = "Failed"
                item.error_message = "Configuration not found or not owned by this user."
                batch.failed_items += 1
                db.commit()
                continue

            scan = Scan(
                user_id=user_id,
                status="Running",
                ai_mode=batch.ai_mode,
                started_at=datetime.utcnow(),
            )
            db.add(scan)
            db.commit()
            db.refresh(scan)

            scan_configuration = ScanConfiguration(
                scan_id=scan.id,
                configuration_id=configuration.id,
                vendor=configuration.detected_vendor,
            )
            db.add(scan_configuration)
            db.commit()

            try:
                processing_result = process_configuration(configuration)
                findings = processing_result["findings"]
                scores = processing_result["scores"]
                normalized = processing_result["normalized"]

                scan_configuration.device_name = normalized.get("hostname")
                scan_configuration.vendor = normalized.get("vendor") or configuration.detected_vendor

                for finding_data in findings:
                    db.add(Finding(
                        scan_id=scan.id,
                        rule_id=finding_data["rule_id"],
                        title=finding_data["title"],
                        description=finding_data["description"],
                        severity=finding_data["severity"],
                        category=finding_data["category"],
                        framework=finding_data.get("framework"),
                        control=finding_data.get("control"),
                        evidence=finding_data.get("evidence"),
                        remediation=finding_data.get("remediation"),
                        status="Open",
                    ))

                scan.status = "Completed"
                scan.risk_score = scores["risk_score"]
                scan.compliance_score = scores["compliance_score"]
                scan.total_findings = scores["total_findings"]
                scan.high_findings = scores["high_findings"]
                scan.medium_findings = scores["medium_findings"]
                scan.low_findings = scores["low_findings"]
                scan.completed_at = datetime.utcnow()

                item.scan_id = scan.id
                item.status = "Completed"
                logger.info("Batch %s completed configuration %s as scan %s", batch.id, item.configuration_id, scan.id)

                batch = db.query(ScanBatch).filter(ScanBatch.id == batch_id).first()
                if batch:
                    current_items = (
                        db.query(ScanBatchItem)
                        .filter(ScanBatchItem.batch_id == batch.id)
                        .all()
                    )
                    batch.completed_items = sum(1 for row in current_items if row.status == "Completed")
                    batch.failed_items = sum(1 for row in current_items if row.status == "Failed")

                db.commit()

            except Exception as exc:
                db.rollback()
                scan = db.query(Scan).filter(Scan.id == scan.id).first()
                item = db.query(ScanBatchItem).filter(ScanBatchItem.id == item.id).first()
                batch = db.query(ScanBatch).filter(ScanBatch.id == batch_id).first()

                if scan:
                    scan.status = "Failed"
                    scan.error_message = "Configuration processing failed."
                    scan.completed_at = datetime.utcnow()

                if item:
                    item.scan_id = scan.id if scan else None
                    item.status = "Failed"
                    item.error_message = str(exc)[:500]
                    logger.exception("Batch %s failed configuration %s", batch_id, item.configuration_id)

                if batch:
                    current_items = (
                        db.query(ScanBatchItem)
                        .filter(ScanBatchItem.batch_id == batch.id)
                        .all()
                    )
                    batch.completed_items = sum(1 for row in current_items if row.status == "Completed")
                    batch.failed_items = sum(1 for row in current_items if row.status == "Failed")

                db.commit()

        batch = db.query(ScanBatch).filter(ScanBatch.id == batch_id).first()
        if batch:
            final_items = (
                db.query(ScanBatchItem)
                .filter(ScanBatchItem.batch_id == batch.id)
                .all()
            )
            batch.completed_items = sum(1 for item in final_items if item.status == "Completed")
            batch.failed_items = sum(1 for item in final_items if item.status == "Failed")
            batch.completed_at = datetime.utcnow()

            if batch.failed_items == 0 and batch.completed_items == batch.total_items:
                batch.status = "Completed"
            elif batch.completed_items == 0:
                batch.status = "Failed"
            else:
                batch.status = "Partial"
            db.commit()

    finally:
        db.close()


def recover_incomplete_batches():
    """Resume queued/running batches after an API process restart.

    Completed and failed items are never reprocessed. An item that was marked
    Running when the process stopped is reset to Queued; its interrupted Scan
    record is marked Failed so the audit trail remains explicit.
    """
    db = SessionLocal()
    pending = []
    try:
        batches = (
            db.query(ScanBatch)
            .filter(ScanBatch.status.in_(["Queued", "Running"]))
            .order_by(ScanBatch.id.asc())
            .all()
        )

        for batch in batches:
            items = (
                db.query(ScanBatchItem)
                .filter(ScanBatchItem.batch_id == batch.id)
                .all()
            )

            for item in items:
                if item.status == "Running":
                    if item.scan_id:
                        interrupted_scan = (
                            db.query(Scan)
                            .filter(
                                Scan.id == item.scan_id,
                                Scan.user_id == batch.user_id,
                            )
                            .first()
                        )
                        if interrupted_scan and interrupted_scan.status == "Running":
                            interrupted_scan.status = "Failed"
                            interrupted_scan.error_message = "Interrupted by backend restart; item was safely re-queued."
                            interrupted_scan.completed_at = datetime.utcnow()

                    item.scan_id = None
                    item.status = "Queued"
                    item.error_message = None

            batch.completed_items = sum(1 for item in items if item.status == "Completed")
            batch.failed_items = sum(1 for item in items if item.status == "Failed")
            batch.status = "Queued"
            batch.completed_at = None
            pending.append((batch.id, batch.user_id))

        db.commit()
    finally:
        db.close()

    for batch_id, user_id in pending:
        _process_batch(batch_id, user_id)


@router.post("")
def create_scan_batch(
    request: CreateBatchRequest,
    background_tasks: BackgroundTasks,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    ids = list(dict.fromkeys(request.configuration_ids))

    if not ids:
        raise HTTPException(status_code=400, detail="At least one configuration is required.")

    if len(ids) > MAX_BATCH_ITEMS:
        raise HTTPException(status_code=400, detail=f"A batch can contain at most {MAX_BATCH_ITEMS} configurations.")

    if request.ai_mode not in ALLOWED_AI_MODES:
        raise HTTPException(status_code=400, detail="Invalid AI mode.")

    if request.ai_mode in {"Local Llama", "Llama 3.2"}:
        from app.services.cloudflare_llama_service import ensure_cloudflare_llama_available
        ensure_cloudflare_llama_available()

    owned_count = (
        db.query(Configuration)
        .filter(
            Configuration.user_id == current_user.id,
            Configuration.id.in_(ids),
        )
        .count()
    )

    if owned_count != len(ids):
        raise HTTPException(status_code=400, detail="One or more configurations are missing or not owned by this user.")

    batch = ScanBatch(
        user_id=current_user.id,
        status="Queued",
        ai_mode=request.ai_mode,
        total_items=len(ids),
    )
    db.add(batch)
    db.commit()
    db.refresh(batch)

    for configuration_id in ids:
        db.add(ScanBatchItem(
            batch_id=batch.id,
            configuration_id=configuration_id,
            status="Queued",
        ))
    db.commit()

    background_tasks.add_task(_process_batch, batch.id, current_user.id)

    return {
        "batch_id": batch.id,
        "status": batch.status,
        "total_items": batch.total_items,
        "ai_mode": batch.ai_mode,
    }


@router.get("")
def list_scan_batches(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    batches = (
        db.query(ScanBatch)
        .filter(ScanBatch.user_id == current_user.id)
        .order_by(ScanBatch.id.desc())
        .limit(50)
        .all()
    )

    return [
        {
            "batch_id": batch.id,
            "status": batch.status,
            "ai_mode": batch.ai_mode,
            "total_items": batch.total_items,
            "completed_items": batch.completed_items,
            "failed_items": batch.failed_items,
            "created_at": batch.created_at,
            "started_at": batch.started_at,
            "completed_at": batch.completed_at,
        }
        for batch in batches
    ]


@router.post("/{batch_id}/resume")
def resume_scan_batch(
    batch_id: int,
    background_tasks: BackgroundTasks,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    batch = (
        db.query(ScanBatch)
        .filter(
            ScanBatch.id == batch_id,
            ScanBatch.user_id == current_user.id,
        )
        .first()
    )

    if not batch:
        raise HTTPException(status_code=404, detail="Scan batch not found.")

    items = (
        db.query(ScanBatchItem)
        .filter(ScanBatchItem.batch_id == batch.id)
        .all()
    )

    for item in items:
        if item.status == "Running":
            if item.scan_id:
                interrupted_scan = (
                    db.query(Scan)
                    .filter(
                        Scan.id == item.scan_id,
                        Scan.user_id == current_user.id,
                    )
                    .first()
                )
                if interrupted_scan and interrupted_scan.status == "Running":
                    interrupted_scan.status = "Failed"
                    interrupted_scan.error_message = "Batch item was manually resumed after interruption."
                    interrupted_scan.completed_at = datetime.utcnow()
            item.scan_id = None
            item.status = "Queued"
            item.error_message = None

    batch.completed_items = sum(1 for item in items if item.status == "Completed")
    batch.failed_items = sum(1 for item in items if item.status == "Failed")

    unfinished = [item for item in items if item.status not in {"Completed", "Failed"}]
    if not unfinished:
        if batch.failed_items == 0 and batch.completed_items == batch.total_items:
            batch.status = "Completed"
        elif batch.completed_items == 0:
            batch.status = "Failed"
        else:
            batch.status = "Partial"
        batch.completed_at = batch.completed_at or datetime.utcnow()
        db.commit()
        return {
            "batch_id": batch.id,
            "status": batch.status,
            "message": "Batch is already finished.",
        }

    batch.status = "Queued"
    batch.completed_at = None
    db.commit()

    background_tasks.add_task(_process_batch, batch.id, current_user.id)

    return {
        "batch_id": batch.id,
        "status": batch.status,
        "message": "Batch processing resumed.",
    }


@router.get("/{batch_id}")
def get_scan_batch(
    batch_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    batch = (
        db.query(ScanBatch)
        .filter(
            ScanBatch.id == batch_id,
            ScanBatch.user_id == current_user.id,
        )
        .first()
    )

    if not batch:
        raise HTTPException(status_code=404, detail="Scan batch not found.")

    items = (
        db.query(ScanBatchItem)
        .filter(ScanBatchItem.batch_id == batch.id)
        .order_by(ScanBatchItem.id.asc())
        .all()
    )

    enriched_items = []
    for item in items:
        configuration = (
            db.query(Configuration)
            .filter(
                Configuration.id == item.configuration_id,
                Configuration.user_id == current_user.id,
            )
            .first()
        )

        scan = None
        scan_configuration = None
        if item.scan_id:
            scan = (
                db.query(Scan)
                .filter(
                    Scan.id == item.scan_id,
                    Scan.user_id == current_user.id,
                )
                .first()
            )
            scan_configuration = (
                db.query(ScanConfiguration)
                .filter(ScanConfiguration.scan_id == item.scan_id)
                .first()
            )

        enriched_items.append({
            "configuration_id": item.configuration_id,
            "scan_id": item.scan_id,
            "status": item.status,
            "error_message": item.error_message,
            "filename": configuration.filename if configuration else None,
            "vendor": (
                scan_configuration.vendor
                if scan_configuration and scan_configuration.vendor
                else configuration.detected_vendor if configuration else None
            ),
            "device_name": scan_configuration.device_name if scan_configuration else None,
            "security_score": scan.risk_score if scan else None,
            "compliance_score": scan.compliance_score if scan else None,
            "total_findings": scan.total_findings if scan else None,
            "high_findings": scan.high_findings if scan else None,
            "medium_findings": scan.medium_findings if scan else None,
            "low_findings": scan.low_findings if scan else None,
        })

    completed_scores = [
        item["security_score"]
        for item in enriched_items
        if item["security_score"] is not None
    ]

    return {
        "batch_id": batch.id,
        "status": batch.status,
        "ai_mode": batch.ai_mode,
        "total_items": batch.total_items,
        "completed_items": batch.completed_items,
        "failed_items": batch.failed_items,
        "created_at": batch.created_at,
        "started_at": batch.started_at,
        "completed_at": batch.completed_at,
        "average_security_score": (
            round(sum(completed_scores) / len(completed_scores), 1)
            if completed_scores
            else None
        ),
        "items": enriched_items,
    }


@router.get("/{batch_id}/report.pdf")
def get_scan_batch_report_pdf(
    batch_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    batch = (
        db.query(ScanBatch)
        .filter(
            ScanBatch.id == batch_id,
            ScanBatch.user_id == current_user.id,
        )
        .first()
    )

    if not batch:
        raise HTTPException(status_code=404, detail="Scan batch not found.")

    items = (
        db.query(ScanBatchItem)
        .filter(ScanBatchItem.batch_id == batch.id)
        .order_by(ScanBatchItem.id.asc())
        .all()
    )

    devices = []
    for item in items:
        configuration = (
            db.query(Configuration)
            .filter(
                Configuration.id == item.configuration_id,
                Configuration.user_id == current_user.id,
            )
            .first()
        )

        scan = None
        scan_configuration = None
        if item.scan_id:
            scan = (
                db.query(Scan)
                .filter(
                    Scan.id == item.scan_id,
                    Scan.user_id == current_user.id,
                )
                .first()
            )
            scan_configuration = (
                db.query(ScanConfiguration)
                .filter(ScanConfiguration.scan_id == item.scan_id)
                .first()
            )

        devices.append({
            "configuration_id": item.configuration_id,
            "scan_id": item.scan_id,
            "filename": configuration.filename if configuration else None,
            "device_name": scan_configuration.device_name if scan_configuration else None,
            "vendor": (
                scan_configuration.vendor
                if scan_configuration and scan_configuration.vendor
                else configuration.detected_vendor if configuration else None
            ),
            "status": item.status,
            "security_score": scan.risk_score if scan else None,
            "compliance_score": scan.compliance_score if scan else None,
            "total_findings": scan.total_findings if scan else None,
            "high_findings": scan.high_findings if scan else None,
            "medium_findings": scan.medium_findings if scan else None,
            "low_findings": scan.low_findings if scan else None,
            "error_message": item.error_message,
        })

    payload = {
        "batch": {
            "batch_id": batch.id,
            "status": batch.status,
            "ai_mode": batch.ai_mode,
            "total_items": batch.total_items,
            "completed_items": batch.completed_items,
            "failed_items": batch.failed_items,
            "created_at": batch.created_at,
            "started_at": batch.started_at,
            "completed_at": batch.completed_at,
        },
        "devices": devices,
    }

    pdf_bytes = build_batch_report_pdf(payload)
    return Response(
        content=pdf_bytes,
        media_type="application/pdf",
        headers={
            "Content-Disposition": f'attachment; filename="netguard-batch-{batch.id}-report.pdf"',
            "Cache-Control": "no-store",
        },
    )
