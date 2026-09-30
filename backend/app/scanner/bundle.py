import re

MAX_DEVICES_PER_BUNDLE = 500

_EXPLICIT_SEPARATOR = re.compile(
    r"^\s*(?:={3,}|-{3,})\s*NETGUARD\s+DEVICE(?:\s*[:#].*)?\s*(?:={3,}|-{3,})?\s*$",
    re.IGNORECASE | re.MULTILINE,
)

_BOUNDARY_PATTERNS = [
    re.compile(r"^hostname\s+\S+", re.IGNORECASE),
    re.compile(r"^set\s+system\s+host-name\s+\S+", re.IGNORECASE),
    re.compile(r"^set\s+deviceconfig\s+system\s+hostname\s+\S+", re.IGNORECASE),
    re.compile(r"^config\s+system\s+global\s*$", re.IGNORECASE),
]


def split_configuration_bundle(config_text: str) -> list[str]:
    """Split one uploaded text file into device configurations.

    Reliable explicit delimiter:
        ===== NETGUARD DEVICE: branch-router-01 =====

    For common exported CLI formats, repeated device-hostname declarations are
    also treated as device boundaries. If no multi-device boundary is found,
    the original text is returned as one configuration.
    """
    explicit = [
        part.strip()
        for part in _EXPLICIT_SEPARATOR.split(config_text)
        if part.strip()
    ]
    if len(explicit) > 1:
        return explicit[:MAX_DEVICES_PER_BUNDLE + 1]

    lines = config_text.splitlines()
    starts: list[int] = []

    for index, raw in enumerate(lines):
        stripped = raw.strip()
        if any(pattern.match(stripped) for pattern in _BOUNDARY_PATTERNS):
            starts.append(index)

    if len(starts) <= 1:
        return [config_text.strip()]

    parts: list[str] = []
    prefix = "\n".join(lines[:starts[0]]).strip()

    for pos, start in enumerate(starts):
        end = starts[pos + 1] if pos + 1 < len(starts) else len(lines)
        section = "\n".join(lines[start:end]).strip()

        # Preserve any comments/header that precede the first device.
        if pos == 0 and prefix:
            section = prefix + "\n" + section

        if section:
            parts.append(section)

        if len(parts) > MAX_DEVICES_PER_BUNDLE:
            break

    return parts or [config_text.strip()]
