from app.scanner.compliance import run_compliance_checks
import os

from fastapi import HTTPException

from app.models.configuration import Configuration
from app.core.config_crypto import decrypt_config_text
from app.scanner.detector import detect_vendor
from app.scanner.vendor_adapters import get_vendor_adapter
from app.scanner.scoring import calculate_scores


def read_configuration(configuration: Configuration) -> str:
    # New uploads are encrypted at rest in PostgreSQL. Plaintext DB/file
    # paths remain read-only compatibility fallbacks for historical rows.
    if configuration.config_ciphertext:
        try:
            return decrypt_config_text(configuration.config_ciphertext)
        except RuntimeError as exc:
            raise HTTPException(
                status_code=500,
                detail="Stored configuration could not be decrypted."
            ) from exc

    if configuration.config_text:
        return configuration.config_text

    if (
        not configuration.storage_path
        or configuration.storage_path.startswith("encrypted-db://")
        or not os.path.exists(configuration.storage_path)
    ):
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

    if vendor == "Unknown":
        raise HTTPException(
            status_code=400,
            detail="Unable to determine configuration vendor."
        )

    adapter = get_vendor_adapter(vendor)

    if adapter is None:
        raise HTTPException(
            status_code=400,
            detail=f"Vendor '{vendor}' is detected but does not have an audit adapter yet."
        )

    parsed_config = adapter.parse(config_text)
    normalized_config = adapter.normalize(parsed_config)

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