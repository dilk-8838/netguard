import re


def _base(vendor: str) -> dict:
    return {
        "vendor": vendor,
        "hostname": None,
        "interfaces": [],
        "management": {"ssh": None, "telnet": None, "vty_authentication": None},
        "authentication": {"password_encryption": None, "enable_secret": None},
        "http_management": {"enabled": None},
        "logging": {"enabled": None},
        "evidence": {},
    }


def parse_fortinet_config(config_text: str) -> dict:
    result = _base("Fortinet")
    in_global = False
    in_interfaces = False
    in_syslog = False
    current = None

    for raw in config_text.splitlines():
        line = raw.strip()
        lower = line.lower()

        if lower == "config system global":
            in_global = True
            continue
        if lower == "config system interface":
            in_interfaces = True
            current = None
            continue
        if lower.startswith("config log syslogd"):
            in_syslog = True
            continue
        if lower == "end":
            in_global = in_interfaces = in_syslog = False
            current = None
            continue

        if in_global and lower.startswith("set hostname "):
            result["hostname"] = line.split(None, 2)[2].strip('"')

        if in_interfaces and lower.startswith("edit "):
            current = {
                "name": line.split(None, 1)[1].strip('"'),
                "ip_address": None,
                "enabled": None,
                "cdp": None,
            }
            result["interfaces"].append(current)
            continue

        if in_interfaces and current:
            if lower.startswith("set ip "):
                parts = line.split()
                if len(parts) >= 3:
                    current["ip_address"] = parts[2]
                    result["evidence"][f"interface:{current['name']}:ip"] = line
            elif lower == "set status down":
                current["enabled"] = False
                result["evidence"][f"interface:{current['name']}:state"] = line
            elif lower == "set status up":
                current["enabled"] = True
                result["evidence"][f"interface:{current['name']}:state"] = line
            elif lower.startswith("set allowaccess "):
                protocols = set(lower.split()[2:])

                for key, protocol in (("ssh", "ssh"), ("telnet", "telnet")):
                    previous = result["management"].get(key)
                    enabled_here = protocol in protocols
                    result["management"][key] = (
                        enabled_here if previous is None else (previous or enabled_here)
                    )

                previous_http = result["http_management"].get("enabled")
                http_here = "http" in protocols
                result["http_management"]["enabled"] = (
                    http_here if previous_http is None else (previous_http or http_here)
                )
                result["evidence"]["management"] = line

        if in_syslog and lower == "set status enable":
            result["logging"]["enabled"] = True
            result["evidence"]["logging"] = line
        elif in_syslog and lower == "set status disable":
            result["logging"]["enabled"] = False
            result["evidence"]["logging"] = line

    return result


def parse_juniper_config(config_text: str) -> dict:
    result = _base("Juniper")
    interfaces = {}

    for raw in config_text.splitlines():
        line = raw.strip()
        lower = line.lower()

        match = re.match(r"^set\s+system\s+host-name\s+(\S+)", line, re.I)
        if match:
            result["hostname"] = match.group(1)

        match = re.match(r"^set\s+interfaces\s+(\S+)", line, re.I)
        if match:
            name = match.group(1)
            current = interfaces.setdefault(
                name,
                {
                    "name": name,
                    "ip_address": None,
                    "enabled": None,
                    "cdp": None,
                },
            )

            if re.search(r"\bdisable\b", lower):
                current["enabled"] = False
                result["evidence"][f"interface:{name}:state"] = line
            elif re.search(r"\benable\b", lower):
                current["enabled"] = True
                result["evidence"][f"interface:{name}:state"] = line

            ip_match = re.search(r"\bfamily\s+inet\s+address\s+([^\s/]+)", line, re.I)
            if ip_match:
                current["ip_address"] = ip_match.group(1)
                result["evidence"][f"interface:{name}:ip"] = line

        if re.match(r"^set\s+system\s+services\s+ssh\b", line, re.I):
            result["management"]["ssh"] = True
            result["evidence"]["ssh"] = line
        elif re.match(r"^delete\s+system\s+services\s+ssh\b", line, re.I):
            result["management"]["ssh"] = False
            result["evidence"]["ssh"] = line

        if re.match(r"^set\s+system\s+services\s+telnet\b", line, re.I):
            result["management"]["telnet"] = True
            result["evidence"]["telnet"] = line
        elif re.match(r"^delete\s+system\s+services\s+telnet\b", line, re.I):
            result["management"]["telnet"] = False
            result["evidence"]["telnet"] = line

        if re.match(r"^set\s+system\s+services\s+web-management\s+http\b", line, re.I):
            result["http_management"]["enabled"] = True
            result["evidence"]["http"] = line
        elif re.match(r"^delete\s+system\s+services\s+web-management\s+http\b", line, re.I):
            result["http_management"]["enabled"] = False
            result["evidence"]["http"] = line

        if re.match(r"^set\s+system\s+syslog\b", line, re.I):
            result["logging"]["enabled"] = True
            result["evidence"]["logging"] = line

    result["interfaces"] = list(interfaces.values())
    return result


def parse_palo_alto_config(config_text: str) -> dict:
    result = _base("Palo Alto")
    interfaces = {}

    for raw in config_text.splitlines():
        line = raw.strip()
        lower = line.lower()

        match = re.match(r"^set\s+deviceconfig\s+system\s+hostname\s+(\S+)", line, re.I)
        if match:
            result["hostname"] = match.group(1)

        match = re.match(r"^set\s+network\s+interface\s+ethernet\s+(\S+)", line, re.I)
        if match:
            name = match.group(1)
            current = interfaces.setdefault(
                name,
                {
                    "name": name,
                    "ip_address": None,
                    "enabled": None,
                    "cdp": None,
                },
            )

            if re.search(r"\bdisable\s+yes\b", lower):
                current["enabled"] = False
                result["evidence"][f"interface:{name}:state"] = line
            elif re.search(r"\bdisable\s+no\b", lower):
                current["enabled"] = True
                result["evidence"][f"interface:{name}:state"] = line

            ip_match = re.search(r"\blayer3\s+ip\s+([^\s/]+)", line, re.I)
            if ip_match:
                current["ip_address"] = ip_match.group(1)
                result["evidence"][f"interface:{name}:ip"] = line

        if "service disable-ssh yes" in lower:
            result["management"]["ssh"] = False
            result["evidence"]["ssh"] = line
        elif "service disable-ssh no" in lower:
            result["management"]["ssh"] = True
            result["evidence"]["ssh"] = line

        if "service disable-telnet yes" in lower:
            result["management"]["telnet"] = False
            result["evidence"]["telnet"] = line
        elif "service disable-telnet no" in lower:
            result["management"]["telnet"] = True
            result["evidence"]["telnet"] = line

        if "service disable-http yes" in lower:
            result["http_management"]["enabled"] = False
            result["evidence"]["http"] = line
        elif "service disable-http no" in lower:
            result["http_management"]["enabled"] = True
            result["evidence"]["http"] = line

        if lower.startswith("set ") and "log-settings" in lower:
            result["logging"]["enabled"] = True
            result["evidence"]["logging"] = line

    result["interfaces"] = list(interfaces.values())
    return result


def normalize_generic(parsed_config: dict) -> dict:
    return {
        "vendor": parsed_config.get("vendor"),
        "hostname": parsed_config.get("hostname"),
        "interfaces": parsed_config.get("interfaces", []),
        "management": parsed_config.get("management", {}),
        "authentication": parsed_config.get("authentication", {}),
        "http_management": parsed_config.get("http_management", {}),
        "logging": parsed_config.get("logging", {}),
        "evidence": parsed_config.get("evidence", {}),
    }
