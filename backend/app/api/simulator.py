import difflib

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, Field
from sqlalchemy.orm import Session

from app.core.database import SessionLocal
from app.models.user import User
from app.models.configuration import Configuration
from app.api.auth import get_current_user
from app.services.scan_service import (
    read_configuration,
    process_config_text
)


router = APIRouter(
    prefix="/api/simulator",
    tags=["Configuration Simulator"]
)


class SimulationRequest(BaseModel):
    simulated_config: str = Field(
        min_length=1,
        max_length=5_000_000
    )

def build_configuration_diff(
    original_config: str,
    simulated_config: str
) -> dict:
    original_lines = original_config.splitlines()
    simulated_lines = simulated_config.splitlines()

    unified_diff = list(
        difflib.unified_diff(
            original_lines,
            simulated_lines,
            fromfile="original",
            tofile="simulated",
            lineterm=""
        )
    )

    removed_lines = [
        line[1:]
        for line in unified_diff
        if line.startswith("-") and not line.startswith("---")
    ]

    added_lines = [
        line[1:]
        for line in unified_diff
        if line.startswith("+") and not line.startswith("+++")
    ]

    return {
        "changed": original_lines != simulated_lines,
        "added_lines": added_lines,
        "removed_lines": removed_lines,
        "unified_diff": unified_diff
    }

def get_db():
    db = SessionLocal()

    try:
        yield db
    finally:
        db.close()


@router.post("/{configuration_id}")
def simulate_configuration(
    configuration_id: int,
    request: SimulationRequest,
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

    original_config = read_configuration(configuration)

    baseline_result = process_config_text(
        original_config
    )

    simulated_result = process_config_text(
        request.simulated_config
    )
    configuration_diff = build_configuration_diff(
        original_config,
        request.simulated_config
)

    baseline_findings = baseline_result["findings"]
    simulated_findings = simulated_result["findings"]

    baseline_rules = {
        finding["rule_id"]: finding
        for finding in baseline_findings
    }

    simulated_rules = {
        finding["rule_id"]: finding
        for finding in simulated_findings
    }

    resolved_findings = [
        {
            "rule_id": rule_id,
            "title": finding["title"],
            "severity": finding["severity"]
        }
        for rule_id, finding in baseline_rules.items()
        if rule_id not in simulated_rules
    ]

    new_findings = [
        {
            "rule_id": rule_id,
            "title": finding["title"],
            "severity": finding["severity"]
        }
        for rule_id, finding in simulated_rules.items()
        if rule_id not in baseline_rules
    ]

    unchanged_findings = [
        {
            "rule_id": rule_id,
            "title": finding["title"],
            "severity": finding["severity"]
        }
        for rule_id, finding in simulated_rules.items()
        if rule_id in baseline_rules
    ]

    baseline_scores = baseline_result["scores"]
    simulated_scores = simulated_result["scores"]

    return {
        "configuration_id": configuration.id,
        "configuration_diff": configuration_diff,
        "vendor": simulated_result["vendor_detection"]["vendor"],
        "vendor_confidence": simulated_result["vendor_detection"]["confidence"],

        "baseline": {
            "risk_score": baseline_scores["risk_score"],
            "compliance_score": baseline_scores["compliance_score"],
            "total_findings": baseline_scores["total_findings"],
            "high_findings": baseline_scores["high_findings"],
            "medium_findings": baseline_scores["medium_findings"],
            "low_findings": baseline_scores["low_findings"]
        },

        "simulated": {
            "risk_score": simulated_scores["risk_score"],
            "compliance_score": simulated_scores["compliance_score"],
            "total_findings": simulated_scores["total_findings"],
            "high_findings": simulated_scores["high_findings"],
            "medium_findings": simulated_scores["medium_findings"],
            "low_findings": simulated_scores["low_findings"]
        },

        "score_changes": {
            "risk_score": (
                simulated_scores["risk_score"]
                - baseline_scores["risk_score"]
            ),
            "compliance_score": (
                simulated_scores["compliance_score"]
                - baseline_scores["compliance_score"]
            ),
            "total_findings": (
                simulated_scores["total_findings"]
                - baseline_scores["total_findings"]
            )
        },

        "findings": {
            "resolved": resolved_findings,
            "new": new_findings,
            "unchanged": unchanged_findings
        },

        "simulated_findings": simulated_findings
    }