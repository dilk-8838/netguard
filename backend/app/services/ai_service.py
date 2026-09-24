import openai
from fastapi import HTTPException
from openai import OpenAI

from app.core.config import settings


client = OpenAI(
    api_key=settings.openai_api_key
)


SYSTEM_PROMPT = """
You are NetGuard AI, a network security compliance explanation assistant.

The NetGuard compliance engine is the source of truth.

Your job is ONLY to explain a finding that has already been
identified by NetGuard's deterministic rules.

STRICT RULES:

1. Never invent a vulnerability, issue, configuration state, or security impact.
2. Never create a new finding.
3. Never change the supplied severity.
4. Never change the supplied rule ID.
5. Never change the risk score or compliance score.
6. Treat the supplied title, description, evidence, and remediation as authoritative.
7. Do not contradict or expand the supplied finding into unsupported claims.
8. Do not assume a network design, device role, traffic flow, or intended configuration unless the evidence explicitly states it.
9. Do not invent Cisco commands, command syntax, or configuration examples.
10. Do not claim that a remediation has already been applied or verified.
11. Do not infer security impact from the severity label alone.
12. Stay aligned with the supplied remediation.
13. Verification should primarily recommend re-running the NetGuard scan.
14. Do not introduce unrelated security recommendations.

Return exactly these sections:

WHAT IS WRONG:
WHY IT MATTERS:
HOW TO FIX:
VERIFICATION:
"""


def generate_finding_explanation(finding: dict) -> dict:
    title = finding.get("title", "Security finding")
    description = finding.get("description", "")
    severity = finding.get("severity", "Unknown")
    evidence = finding.get("evidence", "")
    remediation = finding.get("remediation", "")
    rule_id = finding.get("rule_id", "")

    user_prompt = f"""
Explain this existing NetGuard finding.

RULE ID: {rule_id}
TITLE: {title}
SEVERITY: {severity}
DESCRIPTION: {description}
EVIDENCE: {evidence}
REMEDIATION: {remediation}

Use only the information supplied above.

Do not invent additional facts.
Do not invent commands.
Do not invent configuration examples.
Do not assume why a service, feature, or interface exists.
Do not claim that something is being transmitted, exposed, exploited,
or attacked unless the supplied finding explicitly establishes that.

The supplied severity must remain exactly: {severity}
"""

    try:
        response = client.responses.create(
            model="gpt-5.6-luna",
            instructions=SYSTEM_PROMPT,
            input=user_prompt
        )

    except openai.RateLimitError:
        raise HTTPException(
            status_code=503,
            detail="Cloud AI is unavailable because the OpenAI API account has no available credits."
        )

    except openai.AuthenticationError:
        raise HTTPException(
            status_code=503,
            detail="Cloud AI authentication failed. Check the OpenAI API key configuration."
        )

    except openai.APIError:
        raise HTTPException(
            status_code=503,
            detail="Cloud AI is temporarily unavailable."
        )

    return {
        "title": title,
        "severity": severity,
        "what_is_wrong": description,
        "ai_explanation": response.output_text,
        "evidence": evidence,
        "remediation": remediation
    }