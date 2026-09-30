import { useCallback, useEffect, useState } from 'react';
import { ArrowRight, Clock3, Printer, Share2, ShieldCheck } from 'lucide-react';
import { Capacitor } from '@capacitor/core';
import { Link, useParams } from 'react-router-dom';
import { api } from '../api/client';
import type { ConfigurationRecord, FindingRecord, ScanBatchRecord, ScanRecord } from '../api/types';
import { displayValue, EmptyState, ErrorState, formatScore, formatTimestamp, LoadingState, PageHeader, Panel, SeverityBadge, StatusBadge } from '../components/ui';
import { numericScanNumber, scanIdentity } from './historyContext';

export function HistoryPage() {
  const [scans, setScans] = useState<ScanRecord[]>([]);
  const [batches, setBatches] = useState<ScanBatchRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [expandedBatchId, setExpandedBatchId] = useState<string>('');
  const [batchDetail, setBatchDetail] = useState<ScanBatchRecord | null>(null);

  const load = useCallback(async () => {
    setLoading(true); setError(null);
    try {
      const [scanRows, batchRows] = await Promise.all([api.getScans(), api.listScanBatches()]);
      setScans((Array.isArray(scanRows) ? scanRows : []).sort((a, b) => numericScanNumber(b) - numericScanNumber(a)));
      setBatches(Array.isArray(batchRows) ? batchRows : []);
    }
    catch (cause) { setError(cause instanceof Error ? cause.message : 'Scan history could not be loaded.'); }
    finally { setLoading(false); }
  }, []);

  useEffect(() => { void load(); }, [load]);

  async function toggleBatchResults(batch: ScanBatchRecord) {
    if (expandedBatchId === batch.batch_id) {
      setExpandedBatchId('');
      setBatchDetail(null);
      return;
    }
    setExpandedBatchId(batch.batch_id);
    setError(null);
    try { setBatchDetail(await api.getScanBatch(batch.batch_id)); }
    catch (cause) { setError(cause instanceof Error ? cause.message : 'Batch results could not be loaded.'); }
  }

  async function shareBatchReport(batch: ScanBatchRecord) {
    try {
      const blob = await api.getScanBatchReportPdf(batch.batch_id);
      const file = new File([blob], \`netguard-batch-\${batch.batch_id}-report.pdf\`, { type: 'application/pdf' });
      if (navigator.share && (!navigator.canShare || navigator.canShare({ files: [file] }))) {
        await navigator.share({ title: \`NetGuard Batch #\${batch.batch_id} Report\`, files: [file] });
        return;
      }
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement('a');
      anchor.href = url;
      anchor.download = file.name;
      document.body.appendChild(anchor);
      anchor.click();
      anchor.remove();
      URL.revokeObjectURL(url);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Batch report could not be generated.');
    }
  }

  return <div className="page-stack">
    <PageHeader eyebrow="HISTORICAL ANALYSIS" title="Audit history" subtitle="Individual scans and persistent enterprise batch assessments." />
    {loading && <LoadingState label="Loading audit history…" />}
    {error && <ErrorState detail={error} onRetry={() => void load()} />}

    {!loading && !error && batches.length > 0 && <section className="content-section">
      <div className="section-title"><h2>Enterprise batches</h2></div>
      <div className="history-list">{batches.map((batch) => <Panel className="history-card" key={batch.batch_id}>
        <div className="history-card-main">
          <div className="latest-card-top"><span className="scan-number">BATCH #{batch.batch_id}</span><span className="vendor-chip">{batch.status}</span></div>
          <h3>{batch.total_items} device configurations</h3>
          <div className="history-score-row"><span>Completed <strong>{batch.completed_items || 0}</strong></span><span>Failed <strong>{batch.failed_items || 0}</strong></span><span>AI <strong>{batch.ai_mode}</strong></span></div>
          <small className="history-time"><Clock3 size={13} /> {formatTimestamp(batch.completed_at || batch.created_at)}</small>
          <div className="form-actions">
            <button className="button button-secondary button-small" type="button" onClick={() => void toggleBatchResults(batch)}>{expandedBatchId === batch.batch_id ? 'Hide results' : 'Device results'}</button>
            <button className="button button-secondary button-small" type="button" disabled={!['Completed','Partial','Failed'].includes(batch.status)} onClick={() => void shareBatchReport(batch)}><Share2 size={14} /> Share PDF</button>
          </div>
          {expandedBatchId === batch.batch_id && batchDetail?.items && <div className="result-list">{batchDetail.items.map((item, index) => <Panel className="compact-finding" key={(item.configuration_id || 'config') + '-' + index}>
            <div className="finding-summary-top"><span className="rule-code">{item.vendor || 'Unknown vendor'}</span><StatusBadge status={item.status} /></div>
            <strong>{item.device_name || item.filename || 'Unnamed device'}</strong>
            <div className="result-meta"><span>Security {displayValue(item.security_score)}</span><span>Compliance {displayValue(item.compliance_score)}</span><span>{displayValue(item.total_findings)} findings</span></div>
            {item.scan_id && <Link className="text-link" to={`/scans/${encodeURIComponent(item.scan_id)}`}>Open scan <ArrowRight size={14} /></Link>}
          </Panel>)}</div>}
        </div>
      </Panel>)}</div>
    </section>}

    {!loading && !error && scans.length === 0 && batches.length === 0 && <EmptyState title="No audits yet" detail="Completed scans and enterprise batches will appear here." action={<Link className="button button-primary button-small" to="/scan">Start a scan</Link>} />}
    {!loading && !error && scans.length > 0 && <section className="content-section"><div className="section-title"><h2>Individual scans</h2></div><div className="history-list">{scans.map((scan, index) => <ScanHistoryCard key={scanIdentity(scan) || index} scan={scan} to={\`/scans/\${encodeURIComponent(scan.scan_id || '')}\`} />)}</div></section>}
  </div>;
}

export function ScanDetailPage() {
  const { scanId = '' } = useParams();
  const [scan, setScan] = useState<ScanRecord | null>(null);
  const [findings, setFindings] = useState<FindingRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    let active = true;
    Promise.all([api.getScan(scanId), api.getFindings(scanId)]).then(([scanData, items]) => { if (active) { setScan(scanData); setFindings(Array.isArray(items) ? items : []); } })
      .catch((cause) => { if (active) setError(cause instanceof Error ? cause.message : 'Scan details could not be loaded.'); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [scanId]);
  return <div className="page-stack"><PageHeader eyebrow="SCAN DETAILS" title={`Scan #${displayValue(scan?.scan_number)}`} subtitle={displayValue(scan?.device_name, 'Device name unavailable')} trailing={<Link className="button button-secondary button-small" to={`/reports/${encodeURIComponent(scanId)}`}>View report <ArrowRight size={14} /></Link>} />
    {loading && <LoadingState label="Loading scan details…" />}{error && <ErrorState detail={error} />}
    {scan?.error_message && <ErrorState detail={scan.error_message} />}
    {scan && <><div className="metric-grid"><Panel className="small-metric"><span>SECURITY SCORE</span><strong>{formatScore(scan.risk_score)}</strong></Panel><Panel className="small-metric"><span>COMPLIANCE</span><strong>{formatScore(scan.compliance_score)}</strong></Panel><Panel className="small-metric"><span>FINDINGS</span><strong>{displayValue(scan.total_findings)}</strong></Panel></div><div className="scan-context-line"><span>{displayValue(scan.vendor)}</span><span>{formatTimestamp(scan.completed_at)}</span></div><section className="content-section"><div className="section-title"><h2>Findings</h2><Link className="text-link" to={`/findings?scanId=${encodeURIComponent(scanId)}`}>Open list <ArrowRight size={14} /></Link></div>{findings.length === 0 ? <p className="empty-inline">No findings were returned for this scan.</p> : findings.map((finding, index) => <Panel className="compact-finding" key={finding.finding_id || index}><div className="finding-summary-top"><SeverityBadge severity={finding.severity} /><span className="rule-code">{displayValue(finding.rule_id)}</span><StatusBadge status={finding.status} /></div><strong>{displayValue(finding.title)}</strong></Panel>)}</section></>}
  </div>;
}

export function ReportPage() {
  const { scanId = '' } = useParams();
  const [scan, setScan] = useState<ScanRecord | null>(null);
  const [configuration, setConfiguration] = useState<ConfigurationRecord | null>(null);
  const [findings, setFindings] = useState<FindingRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [reportStatus, setReportStatus] = useState<'loading' | 'received' | 'empty' | 'error'>('loading');
  const [reportError, setReportError] = useState<string | null>(null);
  useEffect(() => {
    let active = true;
    setLoading(true); setError(null); setScan(null); setConfiguration(null); setFindings([]); setReportStatus('loading'); setReportError(null);
    async function loadReport() {
      try {
        const [scanResult, reportResult, findingsResult] = await Promise.allSettled([api.getScan(scanId), api.getReport(scanId), api.getFindings(scanId)]);
        if (!active) return;
        if (scanResult.status === 'rejected') throw scanResult.reason;
        if (findingsResult.status === 'rejected') throw findingsResult.reason;
        const scanData = scanResult.value;
        const items = findingsResult.value;
        setScan(scanData); setFindings(Array.isArray(items) ? items : []);
        if (reportResult.status === 'fulfilled') setReportStatus(reportResult.value === undefined || reportResult.value === null ? 'empty' : 'received');
        else {
          setReportStatus('error');
          setReportError(reportResult.reason instanceof Error ? reportResult.reason.message : 'The report endpoint could not be loaded.');
        }
        if (scanData.configuration_id) {
          try { setConfiguration(await api.getConfiguration(scanData.configuration_id)); }
          catch { setConfiguration(null); }
        }
      } catch (cause) { if (active) setError(cause instanceof Error ? cause.message : 'The report could not be loaded.'); }
      finally { if (active) setLoading(false); }
    }
    void loadReport();
    return () => { active = false; };
  }, [scanId]);

  const high = findings.filter((finding) => finding.severity === 'High').length;
  const medium = findings.filter((finding) => finding.severity === 'Medium').length;
  const low = findings.filter((finding) => finding.severity === 'Low').length;

  const exportReport = async () => {
    if (!scanId) return;

    try {
      const blob = await api.getReportPdf(scanId);
      const fileName = `netguard-scan-${displayValue(scan?.scan_number)}-report.pdf`;
      const file = new File([blob], fileName, { type: 'application/pdf' });

      if (navigator.share && (!navigator.canShare || navigator.canShare({ files: [file] }))) {
        try {
          await navigator.share({
            title: `NetGuard Scan #${displayValue(scan?.scan_number)} Report`,
            files: [file],
          });
          return;
        } catch (cause) {
          if (cause instanceof DOMException && cause.name === 'AbortError') return;
        }
      }

      const url = URL.createObjectURL(blob);
      const anchor = document.createElement('a');
      anchor.href = url;
      anchor.download = fileName;
      document.body.appendChild(anchor);
      anchor.click();
      anchor.remove();
      URL.revokeObjectURL(url);
    } catch (cause) {
      window.alert(cause instanceof Error ? cause.message : 'The PDF report could not be generated.');
    }
  };
  return <div className="page-stack report-page"><PageHeader eyebrow="EVIDENCE REPORT" title={`Scan #${displayValue(scan?.scan_number)}`} subtitle="Deterministic security/compliance results." trailing={<button className="button button-secondary button-small no-print" type="button" onClick={() => void exportReport()}>{Capacitor.isNativePlatform() ? <Share2 size={15} /> : <Printer size={15} />} {Capacitor.isNativePlatform() ? 'Share PDF report' : 'Download PDF report'}</button>} />
    {loading && <LoadingState label="Loading report data…" />}{error && <ErrorState detail={error} />}
    {!loading && !error && reportStatus === 'received' && <div className="field-hint report-api-note" role="status">The report endpoint responded. Its payload fields were not specified; the report below uses documented scan, configuration and finding fields.</div>}
    {!loading && !error && reportStatus === 'empty' && <div className="field-hint report-api-note" role="status">The report endpoint returned no JSON payload. The report below uses documented scan, configuration and finding fields.</div>}
    {!loading && !error && reportStatus === 'error' && <div className="inline-error" role="status">{reportError} The summary below uses documented scan, configuration and finding fields.</div>}
    {scan && <>
      <Panel className="report-summary"><div className="report-meta-grid"><ReportDatum label="CONFIGURATION" value={displayValue(configuration?.filename, displayValue(scan.configuration_id, 'Configuration unavailable'))} /><ReportDatum label="VENDOR" value={displayValue(scan.vendor)} /><ReportDatum label="DEVICE" value={displayValue(scan.device_name)} /><ReportDatum label="COMPLETED" value={formatTimestamp(scan.completed_at)} /></div><div className="report-score-row"><div><span>SECURITY SCORE</span><strong>{formatScore(scan.risk_score)}</strong></div><div><span>COMPLIANCE SCORE</span><strong>{formatScore(scan.compliance_score)}</strong></div></div></Panel>
      <section className="content-section"><div className="section-title"><h2>Severity summary</h2><span className="deterministic-label"><ShieldCheck size={13} /> BACKEND DATA</span></div><div className="metric-grid"><Panel className="small-metric metric-high"><span>HIGH</span><strong>{high}</strong></Panel><Panel className="small-metric metric-medium"><span>MEDIUM</span><strong>{medium}</strong></Panel><Panel className="small-metric metric-low"><span>LOW</span><strong>{low}</strong></Panel></div></section>
      <section className="content-section"><div className="section-title"><h2>Findings</h2></div>{findings.length === 0 ? <p className="empty-inline">No findings were returned for this report.</p> : findings.map((finding, index) => <Panel className="compact-finding report-finding" key={finding.finding_id || index}><div className="finding-summary-top"><SeverityBadge severity={finding.severity} /><span className="rule-code">{displayValue(finding.rule_id)}</span><StatusBadge status={finding.status} /></div><strong>{displayValue(finding.title)}</strong><p>{displayValue(finding.description)}</p><pre className="evidence-box">{Array.isArray(finding.evidence) ? finding.evidence.join('\n') : displayValue(finding.evidence)}</pre></Panel>)}</section>
    </>}
  </div>;
}

function ReportDatum({ label, value }: { label: string; value: string }) { return <div className="report-datum"><small>{label}</small><strong>{value}</strong></div>; }


export function ReportsIndexPage() {
  const [scans, setScans] = useState<ScanRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const load = useCallback(async () => {
    setLoading(true); setError(null);
    try {
      const items = await api.getScans();
      setScans((Array.isArray(items) ? items : []).sort((a, b) => numericScanNumber(b) - numericScanNumber(a)));
    } catch (cause) { setError(cause instanceof Error ? cause.message : 'Reports could not be loaded.'); }
    finally { setLoading(false); }
  }, []);
  useEffect(() => { void load(); }, [load]);
  return <div className="page-stack"><PageHeader eyebrow="EVIDENCE REPORTS" title="Reports" subtitle="Open deterministic scan reports returned by the backend." />
    {loading && <LoadingState label="Loading available reports…" />}{error && <ErrorState detail={error} onRetry={() => void load()} />}
    {!loading && !error && scans.length === 0 && <EmptyState title="No reports available" detail="Run a scan before opening a report." action={<Link className="button button-primary button-small" to="/scan">Start a scan</Link>} />}
    {!loading && !error && <div className="history-list">{scans.map((scan, index) => <ScanHistoryCard key={scanIdentity(scan) || index} scan={scan} to={`/reports/${encodeURIComponent(scan.scan_id || '')}`} />)}</div>}
  </div>;
}


function ScanHistoryCard({ scan, to }: { scan: ScanRecord; to: string }) {
  const content = <><div className="history-card-main"><div className="latest-card-top"><span className="scan-number">SCAN #{displayValue(scan.scan_number)}</span><span className="vendor-chip">{displayValue(scan.vendor, 'Vendor unavailable')}</span></div><h3>{displayValue(scan.device_name, 'Device name unavailable')}</h3><div className="history-score-row"><span>Security <strong>{formatScore(scan.risk_score)}</strong></span><span>Compliance <strong>{formatScore(scan.compliance_score)}</strong></span><span>Findings <strong>{displayValue(scan.total_findings)}</strong></span></div><small className="history-time"><Clock3 size={13} /> {formatTimestamp(scan.completed_at)}</small></div>{scan.scan_id && <ArrowRight size={17} />}</>;
  return scan.scan_id
    ? <Link className="history-card" to={to}>{content}</Link>
    : <article className="history-card history-card-disabled">{content}</article>;
}
