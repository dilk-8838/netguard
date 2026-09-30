NIST_PUBLICATION = "NIST SP 800-53 Rev. 5"

STANDARD_MAPPINGS = {
    "LOG-001": {
        "nist_controls": ["AU-2", "AU-12"],
        "basis": "Logging availability and audit record generation.",
        "mapping_type": "engineering-traceability",
    },
    "LOG-002": {
        "nist_controls": ["AU-2", "AU-12"],
        "basis": "Configured audit/logging capability and audit record generation.",
        "mapping_type": "engineering-traceability",
    },
    "INT-001": {
        "nist_controls": ["CM-6", "CM-7"],
        "basis": "Configuration settings and least-functionality review.",
        "mapping_type": "engineering-traceability",
    },
    "INT-002": {
        "nist_controls": ["CM-6"],
        "basis": "Configuration settings for network interfaces.",
        "mapping_type": "engineering-traceability",
    },
    "AUTH-001": {
        "nist_controls": ["IA-5"],
        "basis": "Authenticator management and protection of stored authentication material.",
        "mapping_type": "engineering-traceability",
    },
    "AUTH-002": {
        "nist_controls": ["IA-2", "AC-17"],
        "basis": "Identification/authentication for remote administrative access.",
        "mapping_type": "engineering-traceability",
    },
    "AUTH-003": {
        "nist_controls": ["IA-5", "AC-6"],
        "basis": "Privileged authenticator management and least-privilege protection.",
        "mapping_type": "engineering-traceability",
    },
    "TELNET-001": {
        "nist_controls": ["AC-17", "SC-8"],
        "basis": "Remote access and protection of management communications.",
        "mapping_type": "engineering-traceability",
    },
    "SSH-001": {
        "nist_controls": ["AC-17", "SC-8"],
        "basis": "Remote access and protected management communications.",
        "mapping_type": "engineering-traceability",
    },
    "HTTP-001": {
        "nist_controls": ["AC-17", "SC-8"],
        "basis": "Remote access and protection of management communications.",
        "mapping_type": "engineering-traceability",
    },
    "CDP-001": {
        "nist_controls": ["CM-7"],
        "basis": "Least functionality for discovery services and protocols.",
        "mapping_type": "engineering-traceability",
    },
}

# NetGuard currently describes its deterministic rules as CIS-aligned guidance.
# Exact CIS benchmark/profile/version mappings are intentionally not claimed
# until each rule is tied to a documented benchmark recommendation.
CIS_MAPPING_STATUS = "guidance-aligned; exact benchmark/version mapping pending verification"
