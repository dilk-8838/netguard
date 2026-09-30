from io import BytesIO
from reportlab.lib.pagesizes import A4
from reportlab.lib.styles import getSampleStyleSheet, ParagraphStyle
from reportlab.lib.enums import TA_LEFT
from reportlab.platypus import SimpleDocTemplate, Paragraph, Spacer, Table, TableStyle
from reportlab.lib import colors
from xml.sax.saxutils import escape


def build_scan_report_pdf(report: dict) -> bytes:
    buffer = BytesIO()
    doc = SimpleDocTemplate(buffer, pagesize=A4, rightMargin=36, leftMargin=36, topMargin=36, bottomMargin=36)
    styles = getSampleStyleSheet()
    styles.add(ParagraphStyle(name="Small", parent=styles["BodyText"], fontSize=8, leading=10))
    styles.add(ParagraphStyle(name="Meta", parent=styles["BodyText"], fontSize=9, leading=12))
    story = []

    meta = report["report"]
    config = report.get("configuration") or {}
    scores = report["scores"]
    summary = report["summary"]

    story.append(Paragraph("NetGuard Security & Compliance Report", styles["Title"]))
    story.append(Paragraph("Deterministic findings. AI is explanation-only.", styles["Meta"]))
    story.append(Spacer(1, 12))

    overview = [
        ["Scan", f"#{meta.get('scan_number')}"],
        ["Device", str(config.get("device_name") or "Unavailable")],
        ["Vendor", str(config.get("vendor") or "Unavailable")],
        ["Configuration", str(config.get("filename") or "Unavailable")],
        ["Security Score", f"{scores.get('risk_score')} / 100 (higher is safer)"],
        ["Compliance Heuristic", f"{scores.get('compliance_score')} / 100"],
        ["Total Findings", str(summary.get("total_findings"))],
    ]
    table = Table(overview, colWidths=[120, 380])
    table.setStyle(TableStyle([
        ("BACKGROUND", (0, 0), (0, -1), colors.HexColor("#eef2f4")),
        ("GRID", (0, 0), (-1, -1), 0.4, colors.HexColor("#c8d0d5")),
        ("VALIGN", (0, 0), (-1, -1), "TOP"),
        ("FONTNAME", (0, 0), (0, -1), "Helvetica-Bold"),
        ("FONTSIZE", (0, 0), (-1, -1), 9),
        ("BOTTOMPADDING", (0, 0), (-1, -1), 6),
        ("TOPPADDING", (0, 0), (-1, -1), 6),
    ]))
    story.append(table)
    story.append(Spacer(1, 16))

    story.append(Paragraph("Findings", styles["Heading2"]))

    findings = report.get("findings") or []
    if not findings:
        story.append(Paragraph("No findings were returned for this scan.", styles["BodyText"]))
    else:
        for index, finding in enumerate(findings, start=1):
            title = escape(f"{index}. [{finding.get('severity')}] {finding.get('title')} — {finding.get('rule_id')}")
            story.append(Paragraph(title, styles["Heading3"]))
            story.append(Paragraph(f"<b>Status:</b> {escape(str(finding.get('status') or '—'))}", styles["Small"]))
            story.append(Paragraph(f"<b>Framework:</b> {escape(str(finding.get('framework') or '—'))} | <b>Control:</b> {escape(str(finding.get('control') or '—'))}", styles["Small"]))
            story.append(Paragraph(f"<b>Description:</b> {escape(str(finding.get('description') or '—'))}", styles["Small"]))
            story.append(Paragraph(f"<b>Evidence:</b> {escape(str(finding.get('evidence') or '—'))}", styles["Small"]))
            story.append(Paragraph(f"<b>Remediation:</b> {escape(str(finding.get('remediation') or '—'))}", styles["Small"]))
            story.append(Spacer(1, 10))

    story.append(Spacer(1, 12))
    story.append(Paragraph(
        "Scope note: this report reflects the deterministic controls implemented by the current NetGuard rule library. It does not by itself constitute external certification.",
        styles["Small"],
    ))

    doc.build(story)
    return buffer.getvalue()
