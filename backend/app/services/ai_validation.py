import re
from fastapi import HTTPException

REQUIRED_SECTIONS = (
    "WHAT IS WRONG:",
    "WHY IT MATTERS:",
    "HOW TO FIX:",
    "VERIFICATION:",
)

COMMAND_PATTERN = re.compile(
    r"(?im)^\s*(?:configure terminal|conf t|show\s+\S+|interface\s+\S+|router\s+\S+|set\s+\S+|delete\s+\S+|no\s+\S+)"
)


def validate_ai_explanation(text: str) -> str:
    value = (text or "").strip()

    if not value:
        raise HTTPException(status_code=503, detail="AI service returned an empty explanation.")

    if len(value) > 16000:
        raise HTTPException(status_code=503, detail="AI explanation exceeded the allowed response size.")

    positions = []
    for section in REQUIRED_SECTIONS:
        count = value.count(section)
        if count != 1:
            raise HTTPException(
                status_code=503,
                detail="AI explanation did not follow the required NetGuard response structure."
            )
        positions.append(value.index(section))

    if positions != sorted(positions):
        raise HTTPException(
            status_code=503,
            detail="AI explanation returned sections in an invalid order."
        )

    # Explanation models are not allowed to invent operational CLI commands.
    # Approved commands live in deterministic remediation runbooks instead.
    if COMMAND_PATTERN.search(value):
        raise HTTPException(
            status_code=503,
            detail="AI explanation contained command-like content that NetGuard does not allow."
        )

    return value
