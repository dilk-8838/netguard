SEVERITY_POINTS = {
    "High": 10,
    "Medium": 5,
    "Low": 2
}


def calculate_scores(findings: list) -> dict:
    total_points = 0

    high = 0
    medium = 0
    low = 0

    for finding in findings:
        severity = finding.get("severity")

        if severity == "High":
            high += 1
        elif severity == "Medium":
            medium += 1
        elif severity == "Low":
            low += 1

        total_points += SEVERITY_POINTS.get(severity, 0)

    # Initial deterministic scoring model.
    # Every 10 risk points reduce the score by 10.
    risk_score = max(0, 100 - total_points)

    compliance_score = risk_score

    return {
        "risk_score": risk_score,
        "compliance_score": compliance_score,
        "total_findings": len(findings),
        "high_findings": high,
        "medium_findings": medium,
        "low_findings": low
    }