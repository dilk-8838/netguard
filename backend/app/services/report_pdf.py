from io import BytesIO
import hashlib
import json

from reportlab.lib import colors
from reportlab.lib.enums import TA_CENTER
from reportlab.lib.pagesizes import A4
from reportlab.lib.styles import ParagraphStyle, getSampleStyleSheet
from reportlab.platypus import PageBreak, Paragraph, SimpleDocTemplate, Spacer, Table, TableStyle
from xml.sax.saxutils import escape

from app.scanner.standards import STANDARD_MAPPINGS


def _report_digest(report: dict) -> str:
    serialized = json.dumps(report, sort_keys=True, ensure_ascii=False, default=str).encode("utf-8")
    return hashlib.sha256(serialized).hexdigest()


def _header_footer(canvas, doc):
    canvas.saveState()
    canvas.setFont("Helvetica", 7)
    canvas.setFillColor(colors.HexColor("#66737d"))
    canvas.drawString(36, 18, "NetGuard · Deterministic Security Audit Evidence")
    canvas.drawRightString(A4[0] - 36, 18, f"Page {doc.page}")
    canvas.restoreState()


def build_scan_report_pdf(report: dict) -> bytes:
    buffer = BytesIO()
    doc = SimpleDocTemplate(
        buffer,
        pagesize=A4,
        rightMargin=36,
        leftMargin=36,
        topMargin=40,
        bottomMargin=32,
        title="NetGuard Security Audit Evidence Report",
        author="NetGuard / $entinels",
    )

    styles = getSampleStyleSheet()
    styles.add(ParagraphStyle(name="Small", parent=styles["BodyText"], fontSize=8, leading=10))
    styles.add(ParagraphStyle(name="Meta", parent=styles["BodyText"], fontSize=9, leading=12))
    styles.add(ParagraphStyle(name="CenterMeta", parent=styles["BodyText"], fontSize=8, leading=10, alignment=TA_CENTER))
    styles.add(ParagraphStyle(name="FindingTitle", parent=styles["Heading3"], fontSize=10.5, leading=13, spaceAfter=4))

    story = []

    meta = report["report"]
    config = report.get("configuration") or {}
    scores = report["scores"]
    summary = report["summary"]
    findings = report.get("findings") or []
    digest = _report_digest(report)

    story.append(Paragraph("NetGuard Security Audit Evidence Report", styles["Title"]))
    story.append(Paragraph(
        "Deterministic configuration findings with evidence, scoring, standards traceability and remediation guidance.",
        styles["CenterMeta"],
    ))
    story.append(Spacer(1, 12))

    overview = [
        ["Report Integrity", f"SHA-256 {digest}"],
        ["Scan", f"#{meta.get('scan_number')}"],
        ["Generated", str(meta.get("generated_at") or "Unavailable")],
        ["Device", str(config.get("device_name") or "Unavailable")],
        ["Vendor", str(config.get("vendor") or "Unavailable")],
        ["Configuration", str(config.get("filename") or "Unavailable")],
        ["Security Score", f"{scores.get('risk_score')} / 100 (higher is safer)"],
        ["Compliance Heuristic", f"{scores.get('compliance_score')} / 100"],
        ["Total Findings", str(summary.get("total_findings"))],
        ["Severity", f"High {summary.get('high_findings', 0)} · Medium {summary.get('medium_findings', 0)} · Low {summary.get('low_findings', 0)}"],
    ]
    table = Table(overview, colWidths=[110, 390], repeatRows=0)
    table.setStyle(TableStyle([
        ("BACKGROUND", (0, 0), (0, -1), colors.HexColor("#eef2f4")),
        ("GRID", (0, 0), (-1, -1), 0.4, colors.HexColor("#c8d0d5")),
        ("VALIGN", (0, 0), (-1, -1), "TOP"),
        ("FONTNAME", (0, 0), (0, -1), "Helvetica-Bold"),
        ("FONTSIZE", (0, 0), (-1, -1), 8.5),
        ("BOTTOMPADDING", (0, 0), (-1, -1), 6),
        ("TOPPADDING", (0, 0), (-1, -1), 6),
    ]))
    story.append(table)
    story.append(Spacer(1, 14))

    story.append(Paragraph("Assessment Scope", styles["Heading2"]))
    story.append(Paragraph(
        "This report covers only deterministic controls implemented by the current NetGuard rule library and information present in the supplied configuration. "
        "A finding workflow status such as Resolved does not change the score; a new scan is required to verify configuration remediation.",
        styles["Meta"],
    ))
    story.append(Spacer(1, 12))

    story.append(Paragraph("Findings", styles["Heading2"]))

    if not findings:
        story.append(Paragraph("No deterministic findings were returned for this scan.", styles["BodyText"]))
    else:
        for index, finding in enumerate(findings, start=1):
            rule_id = str(finding.get("rule_id") or "")
            mapping = STANDARD_MAPPINGS.get(rule_id, {})
            nist_controls = mapping.get("nist_controls", [])
            nist_text = ", ".join(nist_controls) if nist_controls else "Not mapped"

            title = escape(f"{index}. [{finding.get('severity')}] {finding.get('title')} — {rule_id}")
            story.append(Paragraph(title, styles["FindingTitle"]))
            details = [
                ["Status", str(finding.get("status") or "—")],
                ["Category", str(finding.get("category") or "—")],
                ["Framework / Control", f"{finding.get('framework') or '—'} / {finding.get('control') or '—'}"],
                ["NIST SP 800-53 Rev. 5 Traceability", nist_text],
            ]
            dt = Table(details, colWidths=[150, 350])
            dt.setStyle(TableStyle([
                ("BACKGROUND", (0, 0), (0, -1), colors.HexColor("#f5f6f7")),
                ("GRID", (0, 0), (-1, -1), 0.25, colors.HexColor("#d9dee2")),
                ("VALIGN", (0, 0), (-1, -1), "TOP"),
                ("FONTNAME", (0, 0), (0, -1), "Helvetica-Bold"),
                ("FONTSIZE", (0, 0), (-1, -1), 7.8),
                ("TOPPADDING", (0, 0), (-1, -1), 4),
                ("BOTTOMPADDING", (0, 0), (-1, -1), 4),
            ]))
            story.append(dt)
            story.append(Spacer(1, 4))
            story.append(Paragraph(f"<b>Description:</b> {escape(str(finding.get('description') or '—'))}", styles["Small"]))
            story.append(Paragraph(f"<b>Evidence:</b> {escape(str(finding.get('evidence') or '—'))}", styles["Small"]))
            story.append(Paragraph(f"<b>Remediation:</b> {escape(str(finding.get('remediation') or '—'))}", styles["Small"]))
            story.append(Spacer(1, 10))

    story.append(PageBreak())
    story.append(Paragraph("Report Interpretation & Assurance Notes", styles["Heading2"]))
    notes = [
        "NetGuard's deterministic engine is the source of truth for findings and scoring.",
        "AI explanations, when enabled, are generated only after deterministic findings exist and are not used to create or score findings.",
        "Configuration content is stored encrypted at rest for persistent re-analysis; full configuration text is not sent to hosted AI for finding explanation.",
        "NIST control identifiers in this report are engineering traceability mappings and do not constitute NIST certification.",
        "CIS references in the rule library represent security-guidance alignment and do not constitute CIS certification.",
        "Manual workflow status changes do not prove that a device configuration has changed; re-scan the revised configuration for verification.",
    ]
    for note in notes:
        story.append(Paragraph("• " + escape(note), styles["Meta"]))
        story.append(Spacer(1, 4))

    story.append(Spacer(1, 14))
    story.append(Paragraph(f"<b>Report SHA-256:</b> {digest}", styles["Small"]))

    doc.build(story, onFirstPage=_header_footer, onLaterPages=_header_footer)
    return buffer.getvalue()


def build_batch_report_pdf(batch_report: dict) -> bytes:
    buffer = BytesIO()
    doc = SimpleDocTemplate(
        buffer,
        pagesize=A4,
        rightMargin=30,
        leftMargin=30,
        topMargin=40,
        bottomMargin=32,
        title="NetGuard Enterprise Batch Audit Report",
        author="NetGuard / $entinels",
    )
    styles = getSampleStyleSheet()
    styles.add(ParagraphStyle(name="BatchSmall", parent=styles["BodyText"], fontSize=7.5, leading=9))
    story = []

    batch = batch_report["batch"]
    devices = batch_report.get("devices") or []

    story.append(Paragraph("NetGuard Enterprise Batch Audit Report", styles["Title"]))
    story.append(Paragraph(
        "Deterministic audit summary for an uploaded multi-device batch.",
        styles["BodyText"],
    ))
    story.append(Spacer(1, 12))

    meta = [
        ["Batch ID", str(batch.get("batch_id"))],
        ["Status", str(batch.get("status"))],
        ["AI Mode", str(batch.get("ai_mode"))],
        ["Total Devices", str(batch.get("total_items"))],
        ["Completed", str(batch.get("completed_items"))],
        ["Failed", str(batch.get("failed_items"))],
        ["Created", str(batch.get("created_at") or "Unavailable")],
        ["Completed At", str(batch.get("completed_at") or "Unavailable")],
    ]
    mt = Table(meta, colWidths=[110, 390])
    mt.setStyle(TableStyle([
        ("BACKGROUND", (0,0), (0,-1), colors.HexColor("#eef2f4")),
        ("GRID", (0,0), (-1,-1), 0.4, colors.HexColor("#c8d0d5")),
        ("FONTNAME", (0,0), (0,-1), "Helvetica-Bold"),
        ("FONTSIZE", (0,0), (-1,-1), 8.5),
        ("VALIGN", (0,0), (-1,-1), "TOP"),
        ("TOPPADDING", (0,0), (-1,-1), 5),
        ("BOTTOMPADDING", (0,0), (-1,-1), 5),
    ]))
    story.append(mt)
    story.append(Spacer(1, 14))

    story.append(Paragraph("Device Results", styles["Heading2"]))
    rows = [["#", "Device", "Vendor", "Status", "Security", "Compliance", "Findings"]]
    for index, device in enumerate(devices, start=1):
        rows.append([
            str(index),
            str(device.get("device_name") or device.get("filename") or "Unavailable"),
            str(device.get("vendor") or "Unknown"),
            str(device.get("status") or "Unknown"),
            str(device.get("security_score") if device.get("security_score") is not None else "—"),
            str(device.get("compliance_score") if device.get("compliance_score") is not None else "—"),
            str(device.get("total_findings") if device.get("total_findings") is not None else "—"),
        ])

    table = Table(rows, colWidths=[24, 125, 70, 60, 55, 60, 50], repeatRows=1)
    table.setStyle(TableStyle([
        ("BACKGROUND", (0,0), (-1,0), colors.HexColor("#dfe7ec")),
        ("FONTNAME", (0,0), (-1,0), "Helvetica-Bold"),
        ("GRID", (0,0), (-1,-1), 0.3, colors.HexColor("#c8d0d5")),
        ("FONTSIZE", (0,0), (-1,-1), 7.2),
        ("VALIGN", (0,0), (-1,-1), "TOP"),
        ("TOPPADDING", (0,0), (-1,-1), 4),
        ("BOTTOMPADDING", (0,0), (-1,-1), 4),
    ]))
    story.append(table)
    story.append(Spacer(1, 12))
    story.append(Paragraph(
        "Scope note: each device result is produced by NetGuard's deterministic rule engine. "
        "This report summarizes the current implemented controls and is not external certification.",
        styles["BatchSmall"],
    ))

    doc.build(story, onFirstPage=_header_footer, onLaterPages=_header_footer)
    return buffer.getvalue()
