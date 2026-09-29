from app.scanner.compliance import run_compliance_checks
import os

from fastapi import HTTPException

from app.models.configuration import Configuration
from app.scanner.detector import detect_vendor
from app.scanner.parser import parse_cisco_config
from app.scanner.normalizer import normalize_cisco
from app.scanner.scoring import calculate_scores


def read_configuration(configuration: Configuration) -> str:
    # New uploads are persisted in the database so they survive Render's
    # ephemeral filesystem. Keep the file path as a compatibility fallback.
    if configuration.config_text:
        return configuration.config_text

    if not os.path.exists(configuration.storage_path):
        raise HTTPException(
            status_code=410,
            detail="This uploaded configuration is no longer available. Please upload the file again."
        )

    try:
        with open(
            configuration.storage_path,
            "r",
            encoding="utf-8",
            errors="ignore"
        ) as file:
            return file.read()

    except OSError:
        raise HTTPException(
            status_code=500,
            detail="Unable to read configuration file."
        )


def process_config_text(config_text: str) -> dict:
    vendor_result = detect_vendor(config_text)
    vendor = vendor_result["vendor"]

    if vendor == "Cisco":
        parsed_config = parse_cisco_config(config_text)
        normalized_config = normalize_cisco(parsed_config)

    elif vendor == "Unknown":
        raise HTTPException(
            status_code=400,
            detail="Unable to determine configuration vendor."
        )

    else:
        raise HTTPException(
            status_code=400,
            detail=f"Vendor '{vendor}' is not supported yet."
        )

    findings = run_compliance_checks(normalized_config)
    scores = calculate_scores(findings)

    return {
        "vendor_detection": vendor_result,
        "parsed": parsed_config,
        "normalized": normalized_config,
        "findings": findings,
        "scores": scores
    }


def process_configuration(configuration: Configuration) -> dict:
    config_text = read_configuration(configuration)

    return process_config_text(config_text)