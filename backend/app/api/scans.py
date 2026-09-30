from datetime import datetime
import hashlib
import json

from pydantic import BaseModel
from app.scanner.rules import RULES
from fastapi import APIRouter, Depends, HTTPException, Response
from sqlalchemy import case, func
from sqlalchemy.orm import Session

from app.core.database import SessionLocal
from app.models.user import User
from app.models.configuration import Configuration
from app.models.scan import Scan
from app.models.scan_configuration import ScanConfiguration
from app.models.finding import Finding
from app.models.scan_batch import ScanBatch
from app.api.auth import get_current_user
from app.services.scan_service import process_configuration
from app.scanner.applicability import control_applicability
from app.services.report_pdf import build_scan_report_pdf


router = APIRouter(
    prefix="/api/scans",
    tags=["Scans"]
)

class PolicyEvaluationRequest(BaseModel):
    policy_name: str
    rule_ids: list[str]


class LocalAIResultRequest(BaseModel):
    content: str

ALLOWED_AI_MODES = {
    "None",
    "Local Llama",
    "NVIDIA NIM"
}

AI_EXPLANATION_CACHE = {}

AI_CACHE_VERSION = "v1"


def build_ai_cache_fingerprint(
    finding_data: dict,
    selected_mode: str
) -> str:
    payload = {
        "mode": selected_mode,
        "version": AI_CACHE_VERSION,
        "finding": finding_data
    }

    serialized = json.dumps(
        payload,
        sort_keys=True,
        ensure_ascii=False,
        default=str
    )

    return hashlib.sha256(
        serialized.encode("utf-8")
    ).hexdigest()

def get_db():
    db = SessionLocal()

    try:
        yield db
    finally:
        db.close()


# CREATE SCAN
@router.post("")
def create_scan(
    configuration_id: int,
    ai_mode: str = "Local Llama",
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    if ai_mode not in ALLOWED_AI_MODES:
        raise HTTPException(
            status_code=400,
            detail="Invalid AI mode. Use 'None', 'Local Llama', or 'NVIDIA NIM'."
    )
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

    scan = Scan(
    user_id=current_user.id,
    status="Running",
    ai_mode=ai_mode,
    started_at=datetime.utcnow()
)

    db.add(scan)
    db.commit()
    db.refresh(scan)

    scan_configuration = ScanConfiguration(
        scan_id=scan.id,
        configuration_id=configuration.id,
        vendor=configuration.detected_vendor
    )

    db.add(scan_configuration)
    db.commit()

    try:
        processing_result = process_configuration(configuration)

        findings = processing_result["findings"]
        scores = processing_result["scores"]
        normalized = processing_result["normalized"]

        # Preserve device identity for historical comparisons
        scan_configuration.device_name = normalized.get("hostname")
        scan_configuration.vendor = normalized.get("vendor") or configuration.detected_vendor

        for finding_data in findings:
            finding = Finding(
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
                status="Open"
            )

            db.add(finding)

        scan.status = "Completed"
        scan.risk_score = scores["risk_score"]
        scan.compliance_score = scores["compliance_score"]
        scan.total_findings = scores["total_findings"]
        scan.high_findings = scores["high_findings"]
        scan.medium_findings = scores["medium_findings"]
        scan.low_findings = scores["low_findings"]
        scan.completed_at = datetime.utcnow()

        db.commit()

        return {
            "message": "Scan completed successfully.",
            "scan_id": scan.id,
            "scan_number": scan.user_scan_number,
            "configuration_id": configuration.id,
            "vendor": configuration.detected_vendor,
            "status": scan.status,
            "risk_score": scan.risk_score,
            "compliance_score": scan.compliance_score,
            "total_findings": scan.total_findings,
            "high_findings": scan.high_findings,
            "medium_findings": scan.medium_findings,
            "low_findings": scan.low_findings
        }

    except HTTPException:
        scan.status = "Failed"
        scan.error_message = "Configuration processing failed."
        db.commit()
        raise

    except Exception:
        scan.status = "Failed"
        scan.error_message = "Unexpected error while processing scan."
        db.commit()

        raise HTTPException(
            status_code=500,
            detail="Unable to process scan."
        )


# GET ALL SCANS
@router.get("")
def get_scans(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    scans = (
    db.query(Scan, ScanConfiguration, Configuration)
    .outerjoin(
        ScanConfiguration,
        Scan.id == ScanConfiguration.scan_id
    )
    .outerjoin(
        Configuration,
        ScanConfiguration.configuration_id == Configuration.id
    )
    .filter(
        Scan.user_id == current_user.id
    )
    .order_by(Scan.id.desc())
    .all()
)

    return [
    {
        "scan_id": scan.id,
        "scan_number": scan.user_scan_number,
        "status": scan.status,
        "ai_mode": scan.ai_mode,
        "risk_score": scan.risk_score,
        "compliance_score": scan.compliance_score,
        "total_findings": scan.total_findings,
        "high_findings": scan.high_findings,
        "medium_findings": scan.medium_findings,
        "low_findings": scan.low_findings,
        "started_at": scan.started_at,
        "completed_at": scan.completed_at,
        "configuration": (
            {
                "configuration_id": configuration.id,
                "vendor": scan_configuration.vendor,
                "device_name": scan_configuration.device_name,
                "device_role": scan_configuration.device_role
            }
            if scan_configuration and configuration
            else None
        )
    }
    for scan, scan_configuration, configuration in scans
]


# GET SCAN FINDINGS
@router.get("/{scan_id}/findings")
def get_scan_findings(
    scan_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    scan = (
        db.query(Scan)
        .filter(
            Scan.id == scan_id,
            Scan.user_id == current_user.id
        )
        .first()
    )

    if not scan:
        raise HTTPException(
            status_code=404,
            detail="Scan not found."
        )

    findings = (
        db.query(Finding)
        .filter(Finding.scan_id == scan.id)
        .order_by(Finding.id.asc())
        .all()
    )

    return {
        "scan_id": scan.id,
        "total_findings": len(findings),
        "findings": [
            {
                "finding_id": finding.id,
                "rule_id": finding.rule_id,
                "title": finding.title,
                "description": finding.description,
                "severity": finding.severity,
                "category": finding.category,
                "framework": finding.framework,
                "control": finding.control,
                "evidence": finding.evidence,
                "remediation": finding.remediation,
                "status": finding.status,
                "created_at": finding.created_at
            }
            for finding in findings
        ]
    }

# GET DASHBOARD SUMMARY
@router.get("/dashboard")
def get_dashboard_summary(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    summary = (
        db.query(
            func.count(Scan.id).label("total_scans"),
            func.coalesce(func.sum(Scan.total_findings), 0).label("total_findings"),
            func.coalesce(func.sum(Scan.high_findings), 0).label("high_findings"),
            func.avg(Scan.risk_score).label("average_security_score"),
            func.avg(Scan.compliance_score).label("average_compliance_score"),
        )
        .filter(Scan.user_id == current_user.id)
        .one()
    )

    latest_scan = (
        db.query(Scan)
        .filter(
            Scan.user_id == current_user.id,
            Scan.status == "Completed"
        )
        .order_by(Scan.id.desc())
        .first()
    )

    batch_summary = (
        db.query(
            func.count(ScanBatch.id).label("total_batches"),
            func.coalesce(
                func.sum(
                    case(
                        (ScanBatch.status.in_(["Queued", "Running"]), 1),
                        else_=0,
                    )
                ),
                0,
            ).label("active_batches"),
            func.coalesce(func.sum(ScanBatch.total_items), 0).label("batch_devices"),
        )
        .filter(ScanBatch.user_id == current_user.id)
        .one()
    )

    latest_batch = (
        db.query(ScanBatch)
        .filter(ScanBatch.user_id == current_user.id)
        .order_by(ScanBatch.id.desc())
        .first()
    )

    latest_scan_config = None
    if latest_scan:
        latest_scan_config = (
            db.query(ScanConfiguration)
            .filter(ScanConfiguration.scan_id == latest_scan.id)
            .first()
        )

    return {
        "total_scans": summary.total_scans,
        "total_findings": summary.total_findings,
        "high_findings": summary.high_findings,
        "average_security_score": (
            round(float(summary.average_security_score), 1)
            if summary.average_security_score is not None
            else None
        ),
        "average_compliance_score": (
            round(float(summary.average_compliance_score), 1)
            if summary.average_compliance_score is not None
            else None
        ),
        "enterprise": {
            "total_batches": batch_summary.total_batches,
            "active_batches": batch_summary.active_batches,
            "total_devices_queued": batch_summary.batch_devices,
            "latest_batch": (
                {
                    "batch_id": latest_batch.id,
                    "status": latest_batch.status,
                    "ai_mode": latest_batch.ai_mode,
                    "total_items": latest_batch.total_items,
                    "completed_items": latest_batch.completed_items,
                    "failed_items": latest_batch.failed_items,
                    "created_at": latest_batch.created_at,
                    "started_at": latest_batch.started_at,
                    "completed_at": latest_batch.completed_at,
                }
                if latest_batch
                else None
            ),
        },
        "latest_scan": (
            {
                "scan_id": latest_scan.id,
                "scan_number": latest_scan.user_scan_number,
                "status": latest_scan.status,
                "risk_score": latest_scan.risk_score,
                "compliance_score": latest_scan.compliance_score,
                "total_findings": latest_scan.total_findings,
                "high_findings": latest_scan.high_findings,
                "medium_findings": latest_scan.medium_findings,
                "low_findings": latest_scan.low_findings,
                "completed_at": latest_scan.completed_at,
                "vendor": latest_scan_config.vendor if latest_scan_config else None,
                "device_name": latest_scan_config.device_name if latest_scan_config else None,
            }
            if latest_scan
            else None
        )
    }

@router.post("/{scan_id}/policy-evaluation")
def evaluate_policy(
    scan_id: int,
    request: PolicyEvaluationRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    scan = (
        db.query(Scan)
        .filter(
            Scan.id == scan_id,
            Scan.user_id == current_user.id
        )
        .first()
    )

    if not scan:
        raise HTTPException(status_code=404, detail="Scan not found.")

    rule_ids = list(dict.fromkeys(request.rule_ids))
    if not rule_ids:
        raise HTTPException(status_code=400, detail="Policy must contain at least one control.")

    invalid_rules = [rule_id for rule_id in rule_ids if rule_id not in RULES]
    if invalid_rules:
        raise HTTPException(
            status_code=400,
            detail="Unknown policy controls: " + ", ".join(invalid_rules)
        )

    findings = db.query(Finding).filter(Finding.scan_id == scan.id).all()
    findings_by_rule = {}
    for finding in findings:
        findings_by_rule.setdefault(finding.rule_id, []).append(finding)

    scan_configuration = (
        db.query(ScanConfiguration)
        .filter(ScanConfiguration.scan_id == scan.id)
        .first()
    )

    normalized = None
    normalization_error = None

    if scan_configuration:
        configuration = (
            db.query(Configuration)
            .filter(
                Configuration.id == scan_configuration.configuration_id,
                Configuration.user_id == current_user.id,
            )
            .first()
        )
        if configuration:
            try:
                normalized = process_configuration(configuration)["normalized"]
            except HTTPException as exc:
                normalization_error = str(exc.detail)
            except Exception:
                normalization_error = "Configuration could not be re-evaluated for policy applicability."

    results = []
    passed = 0
    failed = 0
    unknown = 0
    not_applicable = 0

    for rule_id in rule_ids:
        rule = RULES[rule_id]
        matching_findings = findings_by_rule.get(rule_id, [])

        if matching_findings:
            status = "Fail"
            reason = "The deterministic scan produced one or more findings for this control."
            failed += 1
        else:
            applicability, reason = control_applicability(rule_id, normalized)

            if applicability == "Assessable":
                status = "Pass"
                passed += 1
            elif applicability == "Not Applicable":
                status = "Not Applicable"
                not_applicable += 1
            else:
                status = "Unknown"
                unknown += 1
                if normalization_error:
                    reason = normalization_error

        results.append({
            "rule_id": rule_id,
            "title": rule["title"],
            "severity": rule["severity"],
            "category": rule["category"],
            "framework": rule["framework"],
            "control": rule["control"],
            "status": status,
            "occurrences": len(matching_findings),
            "reason": reason,
        })

    assessed = passed + failed
    compliance_score = round((passed / assessed) * 100, 2) if assessed else None

    return {
        "policy_name": request.policy_name,
        "scan_id": scan.id,
        "scan_number": scan.user_scan_number,
        "total_controls": len(rule_ids),
        "assessed_controls": assessed,
        "passed_controls": passed,
        "failed_controls": failed,
        "unknown_controls": unknown,
        "not_applicable_controls": not_applicable,
        "compliance_score": compliance_score,
        "score_basis": "Pass / (Pass + Fail). Unknown and Not Applicable controls are excluded.",
        "results": results
    }

# GET SINGLE SCAN
@router.get("/{scan_id}")
def get_scan(
    scan_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    scan = (
        db.query(Scan)
        .filter(
            Scan.id == scan_id,
            Scan.user_id == current_user.id
        )
        .first()
    )

    if not scan:
        raise HTTPException(
            status_code=404,
            detail="Scan not found."
        )

    scan_configuration = (
    db.query(ScanConfiguration)
    .join(
        Configuration,
        ScanConfiguration.configuration_id == Configuration.id
    )
    .filter(
        ScanConfiguration.scan_id == scan.id,
        Configuration.user_id == current_user.id
    )
    .first()
)

    return {
        "scan_id": scan.id,
        "scan_number": scan.user_scan_number,
        "status": scan.status,
        "ai_mode": scan.ai_mode,
        "risk_score": scan.risk_score,
        "compliance_score": scan.compliance_score,
        "total_findings": scan.total_findings,
        "high_findings": scan.high_findings,
        "medium_findings": scan.medium_findings,
        "low_findings": scan.low_findings,
        "started_at": scan.started_at,
        "completed_at": scan.completed_at,
        "configuration": (
            {
                "configuration_id": scan_configuration.configuration_id,
                "vendor": scan_configuration.vendor,
                "device_name": scan_configuration.device_name,
                "device_role": scan_configuration.device_role
            }
            if scan_configuration
            else None
        ),
        "error_message": scan.error_message
    }

# GET SCAN REPORT
@router.get("/{scan_id}/report")
def get_scan_report(
    scan_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    scan = (
        db.query(Scan)
        .filter(
            Scan.id == scan_id,
            Scan.user_id == current_user.id
        )
        .first()
    )

    if not scan:
        raise HTTPException(
            status_code=404,
            detail="Scan not found."
        )

    scan_configuration = (
    db.query(ScanConfiguration)
    .join(
        Configuration,
        ScanConfiguration.configuration_id == Configuration.id
    )
    .filter(
        ScanConfiguration.scan_id == scan.id,
        Configuration.user_id == current_user.id
    )
    .first()
)

    severity_order = {
        "High": 1,
        "Medium": 2,
        "Low": 3
    }

    findings = (
        db.query(Finding)
        .filter(Finding.scan_id == scan.id)
        .all()
    )

    findings.sort(
        key=lambda finding: (
            severity_order.get(finding.severity, 99),
            finding.id
        )
    )

    severity_summary = {
        "High": 0,
        "Medium": 0,
        "Low": 0
    }

    category_summary = {}

    for finding in findings:

        severity = finding.severity

        if severity in severity_summary:
            severity_summary[severity] += 1

        category = finding.category

        if category not in category_summary:
            category_summary[category] = 0

        category_summary[category] += 1

    return {
        "report": {
            "scan_id": scan.id,
            "scan_number": scan.user_scan_number,
            "status": scan.status,
            "ai_mode": scan.ai_mode,
            "generated_at": datetime.utcnow(),
        },

        "configuration": (
    {
        "configuration_id": scan_configuration.configuration_id,
        "filename": (
            db.query(Configuration.filename)
            .filter(
                Configuration.id == scan_configuration.configuration_id,
                Configuration.user_id == current_user.id
            )
            .scalar()
        ),
        "file_hash": (
            db.query(Configuration.file_hash)
            .filter(
                Configuration.id == scan_configuration.configuration_id,
                Configuration.user_id == current_user.id
            )
            .scalar()
        ),
        "file_size": (
            db.query(Configuration.file_size)
            .filter(
                Configuration.id == scan_configuration.configuration_id,
                Configuration.user_id == current_user.id
            )
            .scalar()
        ),
        "vendor": scan_configuration.vendor,
        "device_name": scan_configuration.device_name,
        "device_role": scan_configuration.device_role
    }
    if scan_configuration
    else None
),

        "scores": {
            "risk_score": scan.risk_score,
            "compliance_score": scan.compliance_score
        },

        "summary": {
            "total_findings": scan.total_findings,
            "high_findings": scan.high_findings,
            "medium_findings": scan.medium_findings,
            "low_findings": scan.low_findings
        },

        "severity_summary": severity_summary,

        "category_summary": category_summary,

        "findings": [
            {
                "finding_id": finding.id,
                "rule_id": finding.rule_id,
                "title": finding.title,
                "description": finding.description,
                "severity": finding.severity,
                "category": finding.category,
                "framework": finding.framework,
                "control": finding.control,
                "evidence": finding.evidence,
                "remediation": finding.remediation,
                "status": finding.status
            }
            for finding in findings
        ]
    }

@router.get("/{scan_id}/report.pdf")
def get_scan_report_pdf(
    scan_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    report = get_scan_report(
        scan_id=scan_id,
        current_user=current_user,
        db=db
    )
    pdf_bytes = build_scan_report_pdf(report)

    scan_number = report["report"].get("scan_number") or scan_id
    filename = f"netguard-scan-{scan_number}-report.pdf"

    return Response(
        content=pdf_bytes,
        media_type="application/pdf",
        headers={
            "Content-Disposition": f'attachment; filename="{filename}"',
            "Cache-Control": "no-store"
        }
    )


@router.post("/{scan_id}/findings/{finding_id}/ai/local-result")
def save_local_ai_result(
    scan_id: int,
    finding_id: int,
    request: LocalAIResultRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    scan = (
        db.query(Scan)
        .filter(
            Scan.id == scan_id,
            Scan.user_id == current_user.id,
        )
        .first()
    )
    if not scan:
        raise HTTPException(status_code=404, detail="Scan not found.")

    if scan.ai_mode != "Local Llama":
        raise HTTPException(
            status_code=400,
            detail="This scan is not configured for Local Llama."
        )

    finding = (
        db.query(Finding)
        .filter(
            Finding.id == finding_id,
            Finding.scan_id == scan.id,
        )
        .first()
    )
    if not finding:
        raise HTTPException(status_code=404, detail="Finding not found.")

    finding_data = {
        "rule_id": finding.rule_id,
        "title": finding.title,
        "description": finding.description,
        "severity": finding.severity,
        "evidence": finding.evidence,
        "remediation": finding.remediation,
    }

    from app.services.local_ai_service import format_local_ai_explanation

    explanation = format_local_ai_explanation(
        request.content,
        finding_data,
    )

    cache_fingerprint = build_ai_cache_fingerprint(
        finding_data,
        "Local Llama",
    )
    finding.ai_analysis_cache = json.dumps(
        explanation,
        ensure_ascii=False,
    )
    finding.ai_cache_mode = "Local Llama"
    finding.ai_cache_version = AI_CACHE_VERSION
    finding.ai_cache_fingerprint = cache_fingerprint
    finding.ai_cached_at = datetime.utcnow()
    db.commit()

    cache_key = (finding.id, cache_fingerprint)
    AI_EXPLANATION_CACHE[cache_key] = explanation

    return {
        "scan_id": scan.id,
        "scan_number": scan.user_scan_number,
        "finding_id": finding.id,
        "rule_id": finding.rule_id,
        "ai_mode": "Local Llama",
        "cached": False,
        "cache_source": "client-local-ollama",
        "analysis": explanation,
    }


# UPDATE FINDING STATUS
@router.patch("/{scan_id}/findings/{finding_id}")
def update_finding_status(
    scan_id: int,
    finding_id: int,
    status: str,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    scan = (
        db.query(Scan)
        .filter(
            Scan.id == scan_id,
            Scan.user_id == current_user.id
        )
        .first()
    )

    if not scan:
        raise HTTPException(
            status_code=404,
            detail="Scan not found."
        )

    finding = (
        db.query(Finding)
        .filter(
            Finding.id == finding_id,
            Finding.scan_id == scan.id
        )
        .first()
    )

    if not finding:
        raise HTTPException(
            status_code=404,
            detail="Finding not found."
        )

    allowed_statuses = {
        "Open",
        "In Progress",
        "Resolved"
    }

    if status not in allowed_statuses:
        raise HTTPException(
            status_code=400,
            detail="Invalid finding status."
        )

    finding.status = status

    db.commit()
    db.refresh(finding)

    return {
        "message": "Finding status updated successfully.",
        "finding_id": finding.id,
        "scan_id": scan.id,
        "status": finding.status
    }


@router.get("/{scan_id}/findings/{finding_id}/ai")
def get_finding_ai_analysis(
    scan_id: int,
    finding_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    scan = (
        db.query(Scan)
        .filter(
            Scan.id == scan_id,
            Scan.user_id == current_user.id
        )
        .first()
    )

    if not scan:
        raise HTTPException(
            status_code=404,
            detail="Scan not found."
        )

    finding = (
        db.query(Finding)
        .filter(
            Finding.id == finding_id,
            Finding.scan_id == scan.id
        )
        .first()
    )

    if not finding:
        raise HTTPException(
            status_code=404,
            detail="Finding not found."
        )

    selected_mode = scan.ai_mode

    if selected_mode == "None":
        raise HTTPException(
            status_code=400,
            detail="AI explanations are disabled for this scan."
        )

    finding_data = {
        "rule_id": finding.rule_id,
        "title": finding.title,
        "description": finding.description,
        "severity": finding.severity,
        "evidence": finding.evidence,
        "remediation": finding.remediation
    }

    cache_fingerprint = build_ai_cache_fingerprint(
        finding_data,
        selected_mode
    )

    cache_key = (
        finding.id,
        cache_fingerprint
    )

    # Layer 1: in-memory cache
    cached_explanation = AI_EXPLANATION_CACHE.get(cache_key)

    if cached_explanation is not None:
        return {
            "scan_id": scan.id,
            "scan_number": scan.user_scan_number,
            "finding_id": finding.id,
            "rule_id": finding.rule_id,
            "ai_mode": selected_mode,
            "cached": True,
            "cache_source": "memory",
            "analysis": cached_explanation
        }

    # Layer 2: persistent PostgreSQL cache
    persistent_cache_valid = (
        finding.ai_analysis_cache is not None
        and finding.ai_cache_mode == selected_mode
        and finding.ai_cache_version == AI_CACHE_VERSION
        and finding.ai_cache_fingerprint == cache_fingerprint
    )

    if persistent_cache_valid:
        try:
            persistent_explanation = json.loads(
                finding.ai_analysis_cache
            )
        except (TypeError, ValueError):
            persistent_explanation = None

        if isinstance(persistent_explanation, dict):
            AI_EXPLANATION_CACHE[cache_key] = persistent_explanation

            return {
                "scan_id": scan.id,
                "scan_number": scan.user_scan_number,
                "finding_id": finding.id,
                "rule_id": finding.rule_id,
                "ai_mode": selected_mode,
                "cached": True,
                "cache_source": "database",
                "analysis": persistent_explanation
            }

    # Layer 3: generate with AI provider
    if selected_mode == "NVIDIA NIM":
        from app.services.nvidia_ai_service import (
            generate_nvidia_finding_explanation
        )

        explanation = generate_nvidia_finding_explanation(
            finding_data
        )

    elif selected_mode == "Local Llama":
        from app.services.local_ai_service import (
            build_local_ai_request,
            generate_local_finding_explanation,
        )

        try:
            explanation = generate_local_finding_explanation(finding_data)
        except HTTPException as exc:
            if exc.status_code != 503:
                raise

            local_request = build_local_ai_request(finding_data)
            return {
                "scan_id": scan.id,
                "scan_number": scan.user_scan_number,
                "finding_id": finding.id,
                "rule_id": finding.rule_id,
                "ai_mode": selected_mode,
                "cached": False,
                "requires_local_ollama": True,
                "local_ollama": {
                    "model": local_request["model"],
                    "system_prompt": local_request["system_prompt"],
                    "user_prompt": local_request["user_prompt"],
                },
            }

    else:
        raise HTTPException(
            status_code=500,
            detail="Invalid AI mode stored for this scan."
        )

    # Save persistently in PostgreSQL
    finding.ai_analysis_cache = json.dumps(
        explanation,
        ensure_ascii=False
    )
    finding.ai_cache_mode = selected_mode
    finding.ai_cache_version = AI_CACHE_VERSION
    finding.ai_cache_fingerprint = cache_fingerprint
    finding.ai_cached_at = datetime.utcnow()

    try:
        db.commit()
    except Exception:
        db.rollback()

    # Also populate the fast in-memory cache
    AI_EXPLANATION_CACHE[cache_key] = explanation

    return {
        "scan_id": scan.id,
        "scan_number": scan.user_scan_number,
        "finding_id": finding.id,
        "rule_id": finding.rule_id,
        "ai_mode": selected_mode,
        "cached": False,
        "cache_source": "ai",
        "analysis": explanation
    }

# NETGUARD AI - FINDING EXPLANATION
@router.get("/{scan_id}/ai")
def get_ai_analysis(
    scan_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    scan = (
        db.query(Scan)
        .filter(
            Scan.id == scan_id,
            Scan.user_id == current_user.id
        )
        .first()
    )

    if not scan:
        raise HTTPException(
            status_code=404,
            detail="Scan not found."
        )

    findings = (
        db.query(Finding)
        .filter(Finding.scan_id == scan.id)
        .all()
    )

    selected_mode = scan.ai_mode

    if selected_mode == "None":
        raise HTTPException(
            status_code=400,
            detail="AI explanations are disabled for this scan."
        )

    if selected_mode == "NVIDIA NIM":
        from app.services.nvidia_ai_service import (
            generate_nvidia_finding_explanation
        )

    elif selected_mode == "Local Llama":
        from app.services.local_ai_service import (
            generate_local_finding_explanation
        )

    else:
        raise HTTPException(
            status_code=500,
            detail="Invalid AI mode stored for this scan."
        )

    analysis = []

    for finding in findings:
        finding_data = {
            "rule_id": finding.rule_id,
            "title": finding.title,
            "description": finding.description,
            "severity": finding.severity,
            "evidence": finding.evidence,
            "remediation": finding.remediation
        }

        if selected_mode == "NVIDIA NIM":
            explanation = generate_nvidia_finding_explanation(
                finding_data
            )

        else:
            explanation = generate_local_finding_explanation(
                finding_data
            )

        analysis.append({
            "finding_id": finding.id,
            "rule_id": finding.rule_id,
            "analysis": explanation
        })

    return {
        "scan_id": scan.id,
        "scan_number": scan.user_scan_number,
        "status": scan.status,
        "ai_mode": selected_mode,
        "total_findings": len(findings),
        "analysis": analysis
    }