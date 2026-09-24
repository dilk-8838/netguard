RULES = {
    "LOG-002": {
        "title": "System logging not configured",
        "description": "No system logging configuration was detected. Without configured system logging, the device does not have the configured log records available for monitoring and investigation.",
        "severity": "Medium",
        "category": "Logging",
        "framework": "CIS",
        "control": "System Logging",
        "remediation": "Configure centralized system logging to support security monitoring and incident investigation."
    },

    "INT-002": {
        "title": "Interface has no IP address",
        "description": "An active network interface does not have an IP address configured.",
        "severity": "Low",
        "category": "Interfaces",
        "framework": "CIS",
        "control": "Network Interface Configuration",
        "remediation": "Configure an IP address if the interface requires Layer 3 connectivity."
    },

    "AUTH-003": {
        "title": "Enable secret not configured",
        "description": "No Cisco enable secret configuration was detected. The enable secret is used to protect privileged EXEC access.",
        "severity": "High",
        "category": "Authentication",
        "framework": "CIS",
        "control": "Privileged Access Protection",
        "remediation": "Configure a strong enable secret to protect privileged EXEC access."
    },
    "AUTH-002": {
        "title": "VTY authentication disabled",
        "description": "Authentication is explicitly disabled on the VTY lines used for remote management.",
        "severity": "High",
        "category": "Authentication",
        "framework": "CIS",
        "control": "Remote Management Authentication",
        "remediation": "Enable authentication on the VTY lines before allowing remote management access."
    },
    "AUTH-001": {
        "title": "Password encryption disabled",
        "description": "Cisco password encryption is explicitly disabled. Passwords stored in the device configuration may therefore remain in an unencrypted form.",
        "severity": "Medium",
        "category": "Authentication",
        "framework": "CIS",
        "control": "Password Protection",
        "remediation": "Enable password encryption using the 'service password-encryption' command."
    },
    "TELNET-001": {
        "title": "Telnet management access enabled",
        "description": "Telnet is enabled for remote management access. Telnet does not provide encrypted management communication.",
        "severity": "High",
        "category": "Management Access",
        "framework": "CIS",
        "control": "Secure Management Access",
        "remediation": "Disable Telnet and use SSH for secure remote management."
    },

    "SSH-001": {
        "title": "SSH management access disabled",
        "description": "SSH is explicitly disabled for remote management access. SSH provides encrypted remote management communication when used for administration.",
        "severity": "Medium",
        "category": "Management Access",
        "framework": "CIS",
        "control": "Secure Management Access",
        "remediation": "Enable SSH for secure remote management access."
    },

    "LOG-001": {
        "title": "System logging disabled",
        "description": "System logging is explicitly disabled. Without system logging, the device will not generate the configured system log records used for monitoring and investigation.",
        "severity": "Medium",
        "category": "Logging",
        "framework": "CIS",
        "control": "System Logging",
        "remediation": "Enable system logging for security monitoring and incident investigation."
    },

    "INT-001": {
        "title": "Interface administratively disabled",
        "description": "A network interface is administratively disabled.",
        "severity": "Low",
        "category": "Interfaces",
        "framework": "CIS",
        "control": "Network Interface Configuration",
        "remediation": "Enable the interface if it is required for normal network operation."
    },

    "CDP-001": {
        "title": "CDP enabled on interface",
        "description": "Cisco Discovery Protocol is enabled on a network interface. CDP can provide information about connected network devices and their configuration to neighboring devices.",
        "severity": "Medium",
        "category": "Network Discovery",
        "framework": "CIS",
        "control": "Network Discovery Protocols",
        "remediation": "Disable CDP on interfaces where network device discovery is not required."
    },

    "HTTP-001": {
        "title": "HTTP management access enabled",
        "description": "The Cisco device has HTTP management enabled.",
        "severity": "High",
        "category": "Management Access",
        "framework": "CIS",
        "control": "Secure Management Access",
        "remediation": "Disable HTTP management and use HTTPS or SSH for secure device administration."
    },
}