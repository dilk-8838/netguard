import re


def parse_cisco_config(config_text: str) -> dict:
    result = {
        "authentication": {
            "password_encryption": None,
            "enable_secret": None
        },
        "vendor": "Cisco",
        "hostname": None,
        "interfaces": [],
        "management": {
            "ssh": None,
            "telnet": None,
            "vty_authentication": None
        },
        "http_management": {
            "enabled": None
        },

        "logging": {
            "enabled": None
        }
    }

    lines = config_text.splitlines()

    current_interface = None
    in_vty = False

    for line in lines:
        stripped = line.strip()
        lower = stripped.lower()

        # -------------------------
        # Hostname
        # -------------------------
        hostname_match = re.match(
            r"^hostname\s+(\S+)",
            stripped,
            re.IGNORECASE
        )

        if hostname_match:
            result["hostname"] = hostname_match.group(1)

        # -------------------------
        # Interface
        # -------------------------
        interface_match = re.match(
            r"^interface\s+(.+)",
            stripped,
            re.IGNORECASE
        )

        if interface_match:
            current_interface = {
                "name": interface_match.group(1),
                "ip_address": None,
                "enabled": None,
                "cdp": None
        }

            result["interfaces"].append(current_interface)
            in_vty = False
            continue

        # -------------------------
        # VTY lines
        # -------------------------
        vty_match = re.match(
            r"^line vty\s+.+",
            stripped,
            re.IGNORECASE
        )

        if vty_match:
            current_interface = None
            in_vty = True
            continue

        # -------------------------
        # End of block
        # -------------------------
        if stripped == "!":
            current_interface = None
            in_vty = False
            continue

        # -------------------------
        # Interface settings
        # -------------------------
        if current_interface:

            ip_match = re.match(
                r"^ip address\s+(\S+)\s+(\S+)",
                stripped,
                re.IGNORECASE
            )

            if ip_match:
                current_interface["ip_address"] = ip_match.group(1)

            if lower == "no shutdown":
                current_interface["enabled"] = True

            elif lower == "shutdown":
                current_interface["enabled"] = False

            if lower == "cdp enable":
                current_interface["cdp"] = True

            elif lower == "no cdp enable":
                current_interface["cdp"] = False
        # -------------------------
        # VTY management access
        # -------------------------
        if in_vty:

            transport_match = re.match(
                r"^transport input\s+(.+)",
                stripped,
                re.IGNORECASE
            )

            if transport_match:
                protocols = transport_match.group(1).lower().split()

                result["management"]["ssh"] = (
                    "ssh" in protocols
                )

                result["management"]["telnet"] = (
                    "telnet" in protocols
                )

            if lower == "login":
                result["management"]["vty_authentication"] = True

            elif lower == "no login":
                result["management"]["vty_authentication"] = False

        # -------------------------
        # Logging
        # -------------------------
        if re.match(
            r"^logging\s+\S+",
            stripped,
            re.IGNORECASE
        ):
            result["logging"]["enabled"] = True

        if lower in {"no logging", "no logging on"}:
            result["logging"]["enabled"] = False

        # -------------------------
        # HTTP management
        # -------------------------
        if lower == "ip http server":
            result["http_management"]["enabled"] = True

        if lower == "no ip http server":
            result["http_management"]["enabled"] = False

        # -------------------------
        # Enable secret
        # -------------------------
        if lower.startswith("enable secret "):
            result["authentication"]["enable_secret"] = True

        if lower == "no enable secret":
            result["authentication"]["enable_secret"] = False
        # -------------------------
        # Password encryption
        # -------------------------
        if lower == "service password-encryption":
            result["authentication"]["password_encryption"] = True

        if lower == "no service password-encryption":
            result["authentication"]["password_encryption"] = False

    return result