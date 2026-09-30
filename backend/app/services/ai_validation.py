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

URL_PATTERN = re.compile(r"(?i)https?://|www\.")
CVE_PATTERN = re.compile(r"(?i)\bCVE-\d{4}-\d{4,}\b")
FRAMEWORK_PATTERN = re.compile(r"(?i)\b(?:CIS|NIST|ISO\s*27001|PCI[- ]DSS|SOC\s*2)\b")
RULE_ID_PATTERN = re.compile(r"\b[A-Z]{2,12}-\d{3}\b")
CODE_FENCE_PATTERN = re.compile(r"\x60\x60\x60")


def _section_bodies(value: str) -> dict[str, str]:
    matches = list(SECTION_PATTERN.finditer(value))
    bodies: dict[str, str] = {}
    for index, match in enumerate(matches):
        start = match.end()
        end = matches[index + 1].start() if index + 1 < len(matches) else len(value)
        bodies[match.group(1).upper()] = value[start:end].strip()
    return bodies


def validate_ai_explanation(text: str, finding: dict | None = None) -> str:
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

    bodies = _section_bodies(value)
    if any(not bodies.get(section) for section in REQUIRED_SECTIONS):
        raise HTTPException(status_code=503, detail="AI explanation contained an empty required section.")

    if CODE_FENCE_PATTERN.search(value) or COMMAND_PATTERN.search(value):
        raise HTTPException(
            status_code=503,
            detail="AI explanation contained operational command content that NetGuard does not allow."
        )

    if URL_PATTERN.search(value) or CVE_PATTERN.search(value) or FRAMEWORK_PATTERN.search(value):
        raise HTTPException(
            status_code=503,
            detail="AI explanation introduced unsupported external security references."
        )

    if finding:
        allowed_rule = str(finding.get("rule_id") or "").upper()
        for candidate in RULE_ID_PATTERN.findall(value):
            if candidate.upper() != allowed_rule:
                raise HTTPException(
                    status_code=503,
                    detail="AI explanation introduced a rule identifier not present in the finding."
                )

        supplied_severity = str(finding.get("severity") or "").strip().lower()
        if supplied_severity:
            mentioned = {
                match.group(0).lower()
                for match in re.finditer(r"(?i)\b(?:low|medium|high|critical)\b", value)
            }
            if any(term != supplied_severity for term in mentioned):
                raise HTTPException(
                    status_code=503,
                    detail="AI explanation changed or introduced a conflicting severity."
                )

    return value
