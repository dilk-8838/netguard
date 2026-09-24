from app.services.nvidia_ai_service import (
    generate_nvidia_finding_explanation
)


test_finding = {
    "rule_id": "AUTH-003",
    "title": "Enable Secret Not Configured",
    "description": "The Cisco device does not have an enable secret configured.",
    "severity": "High",
    "evidence": "No enable secret configuration was detected.",
    "remediation": "Configure an enable secret if required."
}


result = generate_nvidia_finding_explanation(test_finding)

print(result["ai_explanation"])