import re
from fastapi import HTTPException

REQUIRED_SECTIONS = (
    "WHAT IS WRONG",
    "WHY IT MATTERS",
    "HOW TO FIX",
    "VERIFICATION",
)

SECTION_PATTERN = re.compile(
    r"(?im)^\s*(?:\*\*|__)?(WHAT IS WRONG|WHY IT MATTERS|HOW TO FIX|VERIFICATION)(?:\*\*|__)?\s*:\s*$"
)

COMMAND_PATTERN = re.compile(
    r"(?im)^\s*(?:"
    r"configure\s+terminal|conf\s+t|"
    r"interface\s+\S+|router\s+\S+|show\s+\S+|"
    r"set\s+(?:system|interfaces|deviceconfig|network|shared|rulebase)\s+\S+|"
    r"delete\s+(?:system|interfaces|deviceconfig|network|shared|rulebase)\s+\S+|"
    r"config\s+(?:system|firewall|log)\s+\S+"
    r")"
)


def validate_ai_explanation(text: str) -> str:
    value = (text or "").strip()

    if not value:
        raise HTTPException(status_code=503, detail="AI service returned an empty explanation.")

    if len(value) > 16000:
        raise HTTPException(status_code=503, detail="AI explanation exceeded the allowed response size.")

    headings = [match.group(1).upper() for match in SECTION_PATTERN.finditer(value)]

    if headings != list(REQUIRED_SECTIONS):
        raise HTTPException(
            status_code=503,
            detail="AI explanation did not follow the required NetGuard response structure."
        )

    # AI explanations may describe the approved remediation, but they are not
    # allowed to synthesize operational CLI command lines. Commands belong to
    # deterministic runbooks.
    if COMMAND_PATTERN.search(value):
        raise HTTPException(
            status_code=503,
            detail="AI explanation contained command-like content that NetGuard does not allow."
        )

    return value
