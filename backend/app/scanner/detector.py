import re


def detect_vendor(config_text: str) -> dict:
    text = config_text.lower()

    scores = {
        "Cisco": 0,
        "Fortinet": 0,
        "Juniper": 0
    }

    # Cisco indicators
    if re.search(r"^hostname\s+\S+", text, re.MULTILINE):
        scores["Cisco"] += 2

    if "interface gigabitethernet" in text:
        scores["Cisco"] += 3

    if "ip route" in text:
        scores["Cisco"] += 1

    if "line vty" in text:
        scores["Cisco"] += 3

    if "enable secret" in text:
        scores["Cisco"] += 2

    # Fortinet indicators
    if "config system global" in text:
        scores["Fortinet"] += 4

    if "config system interface" in text:
        scores["Fortinet"] += 4

    if "config firewall policy" in text:
        scores["Fortinet"] += 4

    if "set hostname" in text:
        scores["Fortinet"] += 1

    # Juniper indicators
    if "set system host-name" in text:
        scores["Juniper"] += 4

    if "set interfaces" in text:
        scores["Juniper"] += 3

    if "set security" in text:
        scores["Juniper"] += 2

    if "set routing-options" in text:
        scores["Juniper"] += 3

    vendor = max(scores, key=scores.get)
    highest_score = scores[vendor]

    if highest_score == 0:
        return {
            "vendor": "Unknown",
            "confidence": 0.0
        }

    total_score = sum(scores.values())
    confidence = highest_score / total_score

    return {
        "vendor": vendor,
        "confidence": round(confidence, 2)
    }