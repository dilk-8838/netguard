from datetime import datetime, timezone
from uuid import NAMESPACE_URL, uuid5

from fastapi import APIRouter, Depends

from app.api.auth import get_current_user
from app.models.user import User
from app.scanner.rules import RULES
from app.scanner.standards import CIS_MAPPING_STATUS, NIST_PUBLICATION, STANDARD_MAPPINGS


router = APIRouter(prefix="/api/standards", tags=["Standards"])


def _stable_uuid(value: str) -> str:
    return str(uuid5(NAMESPACE_URL, f"netguard:{value}"))


@router.get("/mappings")
def get_mappings(current_user: User = Depends(get_current_user)):
    return {
        "scope": "Traceability mappings for NetGuard rules.",
        "rules": [
            {
                "rule_id": rule_id,
                "title": rule["title"],
                "severity": rule["severity"],
                "category": rule["category"],
                "framework": rule["framework"],
                "control": rule["control"],
                "nist_controls": STANDARD_MAPPINGS.get(rule_id, {}).get("nist_controls", []),
                "mapping_type": STANDARD_MAPPINGS.get(rule_id, {}).get("mapping_type"),
                "mapping_basis": STANDARD_MAPPINGS.get(rule_id, {}).get("basis"),
            }
            for rule_id, rule in RULES.items()
        ],
    }


@router.get("/oscal/catalog")
def export_oscal_catalog(current_user: User = Depends(get_current_user)):
    controls = []

    for rule_id, rule in RULES.items():
        nist_controls = STANDARD_MAPPINGS.get(rule_id, {}).get("nist_controls", [])
        props = [
            {
                "name": "netguard-rule-id",
                "value": rule_id,
            },
            {
                "name": "severity",
                "value": rule["severity"],
            },
        ]

        for control_id in nist_controls:
            props.append({
                "name": "nist-sp-800-53-rev5-control",
                "value": control_id,
            })

        controls.append({
            "id": rule_id.lower(),
            "title": rule["title"],
            "props": props,
            "parts": [
                {
                    "id": f"{rule_id.lower()}-statement",
                    "name": "statement",
                    "prose": rule["description"],
                },
                {
                    "id": f"{rule_id.lower()}-guidance",
                    "name": "guidance",
                    "prose": rule["remediation"],
                },
            ],
        })

    return {
        "catalog": {
            "uuid": _stable_uuid("catalog"),
            "metadata": {
                "title": "NetGuard Deterministic Rule Catalog",
                "last-modified": datetime.now(timezone.utc).isoformat(),
                "version": "1.0.0",
                "oscal-version": "1.1.2",
                "remarks": "Machine-readable NetGuard rule catalog for traceability.",
            },
            "groups": [
                {
                    "id": "netguard-rules",
                    "title": "NetGuard Security Rules",
                    "controls": controls,
                }
            ],
        }
    }
