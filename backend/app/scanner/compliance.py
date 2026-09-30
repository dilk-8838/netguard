from app.scanner.rules import RULES


def create_finding(
    rule_id: str,
    evidence: str | None = None,
    description_override: str | None = None,
    remediation_override: str | None = None
) -> dict:

    rule = RULES[rule_id]

    return {
        "rule_id": rule_id,
        "title": rule["title"],
        "description": (
            description_override
            if description_override
            else rule["description"]
        ),
        "severity": rule["severity"],
        "category": rule["category"],
        "framework": rule["framework"],
        "control": rule["control"],
        "evidence": evidence,
        "remediation": (
            remediation_override
            if remediation_override
            else rule["remediation"]
        )
    }


def check_telnet(normalized_config: dict) -> dict | None:
    management = normalized_config.get("management", {})

    if management.get("telnet") is True:
        return create_finding(
            "TELNET-001",
            evidence=(normalized_config.get("evidence", {}).get("telnet") or normalized_config.get("evidence", {}).get("management") or "Telnet management access is enabled.")
        )

    return None


def check_ssh_disabled(normalized_config: dict) -> dict | None:
    management = normalized_config.get("management", {})

    ssh = management.get("ssh")
    telnet = management.get("telnet")

    if ssh is False and telnet is False:
        return create_finding(
            "SSH-001",
            evidence=(normalized_config.get("evidence", {}).get("ssh") or normalized_config.get("evidence", {}).get("management") or "Secure SSH management access is explicitly disabled.")
        )

    return None


def check_logging_disabled(normalized_config: dict) -> dict | None:
    logging = normalized_config.get("logging", {})

    if logging.get("enabled") is False:
        return create_finding(
            "LOG-001",
            evidence=(normalized_config.get("evidence", {}).get("logging") or "System logging is explicitly disabled.")
        )

    return None


def check_interfaces(normalized_config: dict) -> list:
    findings = []

    for interface in normalized_config.get("interfaces", []):

        if interface.get("enabled") is False:
            findings.append(
                create_finding(
                    "INT-001",
                    evidence=(
                        f"interface {interface.get('name')} "
                        "followed by shutdown."
                    ),
                    description_override=(
                        f"Interface {interface.get('name')} "
                        "is administratively disabled."
                    )
                )
            )

    return findings

def check_interface_ip(normalized_config: dict) -> list:
    findings = []

    for interface in normalized_config.get("interfaces", []):

        if (
            interface.get("enabled") is True
            and interface.get("ip_address") is None
        ):
            findings.append(
                create_finding(
                    "INT-002",
                    evidence=(
                        f"interface {interface.get('name')} "
                        "has no IP address."
                    ),
                    description_override=(
                        f"Active interface {interface.get('name')} "
                        "does not have an IP address configured."
                    )
                )
            )

    return findings

def check_http_management(normalized_config: dict) -> dict | None:
    http_management = normalized_config.get("http_management", {})

    if http_management.get("enabled") is True:
        return create_finding(
            "HTTP-001",
            evidence=(normalized_config.get("evidence", {}).get("http") or normalized_config.get("evidence", {}).get("management") or "HTTP management access is enabled.")
        )

    return None

def check_cdp(normalized_config: dict) -> list:
    findings = []

    for interface in normalized_config.get("interfaces", []):

        if interface.get("cdp") is True:
            findings.append(
                create_finding(
                    "CDP-001",
                    evidence=(
                        f"interface {interface.get('name')} "
                        "with cdp enable."
                    ),
                    description_override=(
                        f"CDP is enabled on interface "
                        f"{interface.get('name')}."
                    )
                )
            )

    return findings

def check_password_encryption(normalized_config: dict) -> dict | None:
    authentication = normalized_config.get(
        "authentication",
        {}
        )

    if authentication.get("password_encryption") is False:
        return create_finding(
            "AUTH-001",
            evidence="no service password-encryption"
            )

    return None

def check_enable_secret(normalized_config: dict) -> dict | None:
    authentication = normalized_config.get(
        "authentication",
        {}
    )

    if authentication.get("enable_secret") is None:
        return create_finding(
            "AUTH-003",
            evidence="No enable secret configuration detected."
        )

    if authentication.get("enable_secret") is False:
        return create_finding(
            "AUTH-003",
            evidence="no enable secret"
        )

    return None

def check_logging_configuration(normalized_config: dict) -> dict | None:
    logging = normalized_config.get(
        "logging",
        {}
    )

    if logging.get("enabled") is None:
        return create_finding(
            "LOG-002",
            evidence="No logging configuration detected."
        )

    return None

def check_vty_authentication(normalized_config: dict) -> dict | None:
    management = normalized_config.get(
        "management",
        {}
    )

    if management.get("vty_authentication") is False:
        return create_finding(
            "AUTH-002",
            evidence="no login"
        )

    return None

COMPLIANCE_RULES = [
    check_telnet,
    check_ssh_disabled,
    check_logging_disabled,
    check_http_management,
    check_password_encryption,
    check_vty_authentication,
    check_enable_secret,
    check_logging_configuration
]


def run_compliance_checks(normalized_config: dict) -> list:
    findings = []
    vendor = normalized_config.get("vendor")

    for rule in [
        check_telnet,
        check_ssh_disabled,
        check_logging_disabled,
        check_http_management,
    ]:
        finding = rule(normalized_config)
        if finding:
            findings.append(finding)

    if vendor == "Cisco":
        for rule in [
            check_password_encryption,
            check_vty_authentication,
            check_enable_secret,
            check_logging_configuration,
        ]:
            finding = rule(normalized_config)
            if finding:
                findings.append(finding)

        findings.extend(check_cdp(normalized_config))
        findings.extend(check_interface_ip(normalized_config))

    findings.extend(check_interfaces(normalized_config))

    return findings
