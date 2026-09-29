import { useCallback, useEffect, useMemo, useState } from 'react';
import { Brain, ChevronDown, ChevronUp, ClipboardCheck, FileSearch, ShieldAlert } from 'lucide-react';
import { Link, useSearchParams } from 'react-router-dom';
import { api } from '../../api/client';
import type { FindingRecord, FindingStatus, ScanRecord } from '../../api/types';
import { displayValue, EmptyState, ErrorState, LoadingState, PageHeader, Panel, SeverityBadge, StatusBadge } from '../../components/ui';

const severities = ['All', 'High', 'Medium', 'Low'] as const;
const statuses = ['All', 'Open', 'In Progress', 'Resolved'] as const;

export function FindingsPage() {
  const [searchParams] = useSearchParams();
  const [scans, setScans] = useState<ScanRecord[]>([]);
  const [scanId, setScanId] = useState(searchParams.get('scanId') || '');
  const [findings, setFindings] = useState<FindingRecord[]>([]);
  const [severity, setSeverity] = useState<(typeof severities)[number]>('All');
  const [status, setStatus] = useState<(typeof statuses)[number]>('Open');
  const [expanded, setExpanded] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  const loadScans = useCallback(async () => {
    try {
      const response = await api.getScans();
      const list = Array.isArray(response) ? response : [];
      setScans(list);
      if (!scanId && list[0]?.scan_id) setScanId(list[0].scan_id);
    } catch (cause) { setError(cause instanceof Error ? cause.message : 'Scans could not be loaded.'); }
  }, [scanId]);

  const loadFindings = useCallback(async () => {
    if (!scanId) { setFindings([]); setLoading(false); return; }
    setLoading(true); setError(null);
    try {
      const response = await api.getFindings(scanId);
      setFindings(Array.isArray(response) ? response : []);
    } catch (cause) { setError(cause instanceof Error ? cause.message : 'Findings could not be loaded.'); }
    finally { setLoading(false); }
  }, [scanId]);

  useEffect(() => { void loadScans(); }, [loadScans]);
  useEffect(() => { void loadFindings(); }, [loadFindings]);

  const visible = useMemo(() => findings.filter((finding) =>
    (severity === 'All' || finding.severity === severity)
    && (status === 'All' || finding.status === status),
  ), [findings, severity, status]);
  const currentScan = scans.find((scan) => scan.scan_id === scanId);

  async function updateStatus(finding: FindingRecord, next: FindingStatus) {
    if (!finding.finding_id || !scanId) return;
    const previous = finding.status;
    setActionError(null);
    setFindings((items) => items.map((item) => item.finding_id === finding.finding_id ? { ...item, status: next } : item));
    try { await api.updateFindingStatus(scanId, finding.finding_id, next); }
    catch (cause) {
      setFindings((items) => items.map((item) => item.finding_id === finding.finding_id ? { ...item, status: previous } : item));
      setActionError(cause instanceof Error ? cause.message : 'Finding status could not be updated.');
    }
  }

  return <div className="page-stack">
    <PageHeader eyebrow="DETERMINISTIC FINDINGS" title="Findings" subtitle="Evidence-backed issues from a completed scan." />
    <div className="filter-panel panel">
      <label className="select-label">Scan selector
        <select value={scanId} onChange={(event) => setScanId(event.target.value)} aria-label="Select scan">
          <option value="">Select a scan</option>
          {scans.map((scan, index) => <option key={scan.scan_id || index} value={scan.scan_id || ''} disabled={!scan.scan_id}>Scan #{displayValue(scan.scan_number)} {scan.device_name ? `· ${scan.device_name}` : ''}</option>)}
        </select>
      </label>
      <div className="filter-group"><span className="filter-caption">SEVERITY</span><div className="chip-row" role="group" aria-label="Filter by severity">
        {severities.map((option) => <button type="button" key={option} className={`filter-chip${severity === option ? ' active' : ''}${option !== 'All' ? ` chip-${option.toLowerCase()}` : ''}`} onClick={() => setSeverity(option)}>{option}</button>)}
      </div></div>
      <div className="filter-group"><span className="filter-caption">STATUS</span><div className="chip-row" role="group" aria-label="Filter by status">
        {statuses.map((option) => <button type="button" key={option} className={`filter-chip${status === option ? ' active' : ''}`} onClick={() => setStatus(option)}>{option}</button>)}
      </div></div>
    </div>

    {currentScan && <div className="scan-context-line"><span className="scan-number">SCAN #{displayValue(currentScan.scan_number)}</span><span>{displayValue(currentScan.device_name, 'Device name unavailable')}</span><span className="vendor-chip">{displayValue(currentScan.vendor, 'Vendor unavailable')}</span></div>}
    {actionError && <div className="inline-error" role="alert">{actionError}</div>}
    {loading && <LoadingState label="Loading findings from the deterministic engine…" />}
    {error && <ErrorState detail={error} onRetry={() => { void loadScans(); void loadFindings(); }} />}
    {!loading && !error && !scanId && <EmptyState title="Select a completed scan" detail="Choose a scan to review its deterministic findings." />}
    {!loading && !error && scanId && findings.length === 0 && <EmptyState title="No findings returned" detail="This scan has no findings available from the API." />}
    {!loading && !error && scanId && findings.length > 0 && visible.length === 0 && <EmptyState title="No findings match these filters" detail="Adjust severity or status to see other returned findings." />}
    {!loading && !error && visible.map((finding, index) => {
      const id = finding.finding_id || `${finding.rule_id || 'rule'}-${index}`;
      const isExpanded = expanded === id;
      const query = new URLSearchParams({ scanId, findingId: finding.finding_id || '' });
      return <Panel className={`finding-card${isExpanded ? ' finding-expanded' : ''}`} key={id}>
        <button type="button" className="finding-summary" onClick={() => setExpanded(isExpanded ? null : id)} aria-expanded={isExpanded}>
          <div className="finding-summary-top"><SeverityBadge severity={finding.severity} /><span className="rule-code">{displayValue(finding.rule_id, 'RULE ID unavailable')}</span><span className="finding-chevron">{isExpanded ? <ChevronUp size={17} /> : <ChevronDown size={17} />}</span></div>
          <h3>{displayValue(finding.title, 'Finding title unavailable')}</h3>
          <div className="finding-summary-bottom"><span>{displayValue(finding.category, 'Category unavailable')}</span><StatusBadge status={finding.status} /></div>
        </button>
        {isExpanded && <div className="finding-details">
          <div className="detail-block"><span className="detail-label">DESCRIPTION</span><p>{displayValue(finding.description, 'Description was not returned by the API.')}</p></div>
          <div className="detail-block"><span className="detail-label">EVIDENCE</span><pre className="evidence-box">{Array.isArray(finding.evidence) ? finding.evidence.join('\n') : displayValue(finding.evidence, 'Evidence was not returned by the API.')}</pre></div>
          <div className="detail-pair"><div className="detail-block"><span className="detail-label">FRAMEWORK</span><p>{displayValue(finding.framework, '—')}</p></div><div className="detail-block"><span className="detail-label">CONTROL</span><p>{displayValue(finding.control, '—')}</p></div></div>
          <div className="detail-block"><span className="detail-label">REMEDIATION</span><p>{displayValue(finding.remediation, 'Remediation guidance is not available for this finding.')}</p></div>
          <label className="select-label">Finding status
            <select value={typeof finding.status === 'string' && statuses.includes(finding.status as (typeof statuses)[number]) ? finding.status : 'Open'} onChange={(event) => void updateStatus(finding, event.target.value as FindingStatus)} disabled={!finding.finding_id}>
              <option>Open</option><option>In Progress</option><option>Resolved</option>
            </select>
          </label>
          <div className="finding-actions">
            {finding.finding_id ? <Link className="button button-secondary button-small" to={`/intelligence?${query.toString()}`}><Brain size={15} /> Explain with AI</Link> : <span className="button button-disabled button-small"><Brain size={15} /> AI explanation unavailable</span>}
            {finding.finding_id ? <Link className="button button-primary button-small" to={`/remediation/${encodeURIComponent(scanId)}/${encodeURIComponent(finding.finding_id)}`}><ClipboardCheck size={15} /> Guide me through fix</Link> : <span className="button button-disabled button-small"><ShieldAlert size={15} /> Runbook unavailable</span>}
          </div>
        </div>}
      </Panel>;
    })}
    {!loading && !error && findings.length > 0 && <div className="results-count"><FileSearch size={14} /> {visible.length} of {findings.length} findings</div>}
  </div>;
}
