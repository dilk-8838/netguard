import re

REDACTION_PATTERNS = [
    re.compile(
        r"(?im)^(\s*enable\s+secret(?:\s+\d+)?\s+)(\S+)"
    ),
    re.compile(
        r"(?im)^(\s*username\s+\S+\s+(?:password|secret)(?:\s+\d+)?\s+)(\S+)"
    ),
    re.compile(
        r"(?im)^(\s*snmp-server\s+community\s+)(\S+)"
    ),
    re.compile(
        r"(?im)^(\s*set\s+.+?\s+(?:password|secret|community|pre-shared-key)\s+)(\S+)"
    ),
    re.compile(
        r"(?im)^(\s*(?:api[_ -]?key|token|password|secret)\s*[=:]\s*)(\S+)"
    ),
]

PEM_PATTERN = re.compile(
    r"-----BEGIN [^-]+-----.*?-----END [^-]+-----",
    re.DOTALL,
)


def redact_sensitive_text(value: str | None) -> str:
    text = value or ""
    text = PEM_PATTERN.sub("[REDACTED PRIVATE KEY]", text)

    for pattern in REDACTION_PATTERNS:
        text = pattern.sub(lambda match: match.group(1) + "[REDACTED]", text)

    return text
