def normalize_cisco(parsed_config: dict) -> dict:
    management = parsed_config.get("management", {})
    logging = parsed_config.get("logging", {})

    return {
        "vendor": parsed_config.get("vendor"),
        "hostname": parsed_config.get("hostname"),
        "interfaces": [
        {
            "name": interface.get("name"),
            "ip_address": interface.get("ip_address"),
            "enabled": interface.get("enabled"),
            "cdp": interface.get("cdp")
        }
            for interface in parsed_config.get("interfaces", [])
        ],

        "management": {
            "ssh": management.get("ssh"),
            "telnet": management.get("telnet"),
            "vty_authentication": management.get("vty_authentication")
        },

        "authentication": {
            "password_authentication": None,
            "password_encryption": (
                parsed_config
                .get("authentication", {})
                .get("password_encryption")
            ),
            "enable_secret": (
                parsed_config
                .get("authentication", {})
                .get("enable_secret")
            )
        },
    

        "http_management": {
            "enabled": parsed_config.get("http_management", {}).get("enabled")
        },

        "logging": {
            "enabled": logging.get("enabled")
        }
    }