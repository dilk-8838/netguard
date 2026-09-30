from __future__ import annotations

CISCO_ONLY_RULES = {
    "AUTH-001",
    "AUTH-002",
    "AUTH-003",
    "LOG-002",
    "CDP-001",
    "INT-002",
}


def control_applicability(rule_id: str, normalized: dict | None) -> tuple[str, str]:
    """Return (status, reason) where status is Assessable, Unknown, or Not Applicable."""
    if not normalized:
        return "Unknown", "Normalized configuration data is unavailable for this scan."

    vendor = normalized.get("vendor")

    if rule_id in CISCO_ONLY_RULES and vendor != "Cisco":
        return "Not Applicable", f"{rule_id} currently uses Cisco-specific configuration semantics."

    management = normalized.get("management", {})
    authentication = normalized.get("authentication", {})
    logging = normalized.get("logging", {})
    http_management = normalized.get("http_management", {})
    interfaces = normalized.get("interfaces", []) or []

    if rule_id == "TELNET-001":
        return (
            ("Assessable", "Telnet state was explicitly determined.")
            if isinstance(management.get("telnet"), bool)
            else ("Unknown", "The parser could not determine Telnet state from this configuration.")
        )

    if rule_id == "SSH-001":
        return (
            ("Assessable", "SSH state was explicitly determined.")
            if isinstance(management.get("ssh"), bool)
            else ("Unknown", "The parser could not determine SSH state from this configuration.")
        )

    if rule_id == "LOG-001":
        return (
            ("Assessable", "Logging state was explicitly determined.")
            if isinstance(logging.get("enabled"), bool)
            else ("Unknown", "The parser could not determine whether logging is enabled or disabled.")
        )

    if rule_id == "HTTP-001":
        return (
            ("Assessable", "HTTP management state was explicitly determined.")
            if isinstance(http_management.get("enabled"), bool)
            else ("Unknown", "The parser could not determine HTTP management state.")
        )

    if rule_id == "INT-001":
        if not interfaces:
            return "Unknown", "No interfaces were parsed from the configuration."
        states = [interface.get("enabled") for interface in interfaces]
        if all(isinstance(state, bool) for state in states):
            return "Assessable", "Administrative state was determined for all parsed interfaces."
        return "Unknown", "Administrative state could not be determined for every parsed interface."

    if rule_id == "AUTH-001":
        return (
            ("Assessable", "Password-encryption state was explicitly determined.")
            if isinstance(authentication.get("password_encryption"), bool)
            else ("Unknown", "Password-encryption state was not explicit in the Cisco configuration.")
        )

    if rule_id == "AUTH-002":
        return (
            ("Assessable", "VTY authentication state was explicitly determined.")
            if isinstance(management.get("vty_authentication"), bool)
            else ("Unknown", "VTY authentication state could not be determined.")
        )

    if rule_id == "AUTH-003":
        # On Cisco, absence of an enable secret is itself the deterministic condition checked.
        return "Assessable", "Cisco enable-secret presence can be evaluated from the configuration."

    if rule_id == "LOG-002":
        # On Cisco, absence of a logging configuration is the deterministic condition checked.
        return "Assessable", "Cisco logging configuration presence can be evaluated from the configuration."

    if rule_id == "CDP-001":
        if not interfaces:
            return "Unknown", "No interfaces were parsed from the configuration."
        states = [interface.get("cdp") for interface in interfaces]
        if all(isinstance(state, bool) for state in states):
            return "Assessable", "CDP state was determined for all parsed interfaces."
        return "Unknown", "CDP state was not explicit for every parsed interface."

    if rule_id == "INT-002":
        if not interfaces:
            return "Unknown", "No interfaces were parsed from the configuration."
        states = [interface.get("enabled") for interface in interfaces]
        if all(isinstance(state, bool) for state in states):
            return "Assessable", "Interface administrative state and IP presence can be evaluated."
        return "Unknown", "Interface administrative state was not explicit for every parsed interface."

    return "Unknown", "NetGuard does not yet expose applicability metadata for this control."
