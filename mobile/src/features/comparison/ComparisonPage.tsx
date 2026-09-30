import { useCallback, useEffect, useMemo, useState } from 'react';
import { ArrowDownRight, ArrowUpRight, Minus, Scale } from 'lucide-react';
import { api } from '../../api/client';
import type { FindingRecord, ScanRecord } from '../../api/types';
import { compareFindings, comparableDevice, findingKey, numericScanNumber } from '../historyContext';
import { displayValue, EmptyState, ErrorState, LoadingState, PageHeader, Panel, SeverityBadge, withMinDelay } from '../../components/ui';

function numericScore(value: unknown): number | null {
  const parsed = typeof value === 'number' ? value : typeof value === 'string' && value.trim() ? Number(value) : Number.NaN;
  return Number.isFinite(parsed) ? parsed : null;
}

export function ComparisonPage() {
  const [scans, setScans] = useState<ScanRecord[]>([]);
  const [previousId, setPreviousId] = useState(() => sessionStorage.getItem('netguard.mobile.compare.previous') || '');
  const [currentId, setCurrentId] = useState(() => sessionStorage.getItem('netguard.mobile.compare.current') || '');
  const [previousFindings, setPreviousFindings] = useState<FindingRecord[]>([]);
  const [currentFindings, setCurrentFindings] = useState<FindingRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [comparisonLoading, setComparisonLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const loadScans = useCallback(async () => {
    setLoading(true); setError(null);
    try {
      const list = await api.getScans();
      const sorted = (Array.isArray(list) ? list : []).sort((a, b) => numericScanNumber(b) - numericScanNumber(a));
      setScans(sorted);
      const usable = sorted.filter((scan) => scan.scan_id);
      if (usable.length >= 2) {
        setCurrentId((current) => current && usable.some((scan) => scan.scan_id === current) ? current : (usable[0].scan_id || ''));
        setPreviousId((previous) => previous && usable.some((scan) => scan.scan_id === previous) ? previous : (usable[1].scan_id || ''));
      }
    } catch (cause) { setError(cause instanceof Error ? cause.message : 'Scans could not be loaded.'); }
    finally { setLoading(false); }
  }, []);
  useEffect(() => { void loadScans(); }, [loadScans]);
  useEffect(() => {
    if (previousId) sessionStorage.setItem('netguard.mobile.compare.previous', previousId);
    if (currentId) sessionStorage.setItem('netguard.mobile.compare.current', currentId);
  }, [previousId, currentId]);

  useEffect(() => {
    let active = true;
    const previous = scans.find((scan) => scan.scan_id === previousId);
    const current = scans.find((scan) => scan.scan_id === currentId);
    if (!previous || !current || previousId === currentId) return () => { active = false; };
    if (!comparableDevice(previous, current)) { setPreviousFindings([]); setCurrentFindings([]); return () => { active = false; }; }
    setComparisonLoading(true);
    withMinDelay(Promise.all([api.getFindings(previousId), api.getFindings(currentId)]), 700).then(([before, after]) => {
      if (active) { setPreviousFindings(Array.isArray(before) ? before : []); setCurrentFindings(Array.isArray(after) ? after : []); }
    }).catch((cause) => { if (active) setError(cause instanceof Error ? cause.message : 'Comparable findings could not be loaded.'); })
      .finally(() => { if (active) setComparisonLoading(false); });
    return () => { active = false; };
  }, [scans, previousId, currentId]);

  const previous = scans.find((scan) => scan.scan_id === previousId);
  const current = scans.find((scan) => scan.scan_id === currentId);
  const canCompare = Boolean(previous && current && previousId !== currentId && comparableDevice(previous, current));
  const diff = useMemo(() => compareFindings(previousFindings, currentFindings), [previousFindings, currentFindings]);

  function findingsForKeys(keys: string[], source: FindingRecord[]) {
    const queues = new Map<string, FindingRecord[]>();
    for (const finding of source) {
      const key = findingKey(finding);
      if (!key) continue;
      const queue = queues.get(key);
      if (queue) queue.push(finding);
      else queues.set(key, [finding]);
    }
    const consumed = new Map<string, number>();
    return keys.flatMap((key) => {
      const index = consumed.get(key) ?? 0;
      const finding = queues.get(key)?.[index];
      if (!finding) return [];
      consumed.set(key, index + 1);
      return [{ key: `${key}-${index}`, finding }];
    });
  }

  const newCards = findingsForKeys(diff.newItems, currentFindings);
  const resolvedCards = findingsForKeys(diff.resolvedItems, previousFindings);
  const persistentCards = findingsForKeys(diff.persistentItems, currentFindings);
  const previousSecurity = numericScore(previous?.risk_score);
  const currentSecurity = numericScore(current?.risk_score);
  const previousCompliance = numericScore(previous?.compliance_score);
  const currentCompliance = numericScore(current?.compliance_score);
  const securityChange = previousSecurity !== null && currentSecurity !== null ? currentSecurity - previousSecurity : null;
  const complianceChange = previousCompliance !== null && currentCompliance !== null ? currentCompliance - previousCompliance : null;

  return <div className="page-stack">
    <PageHeader eyebrow="SCAN ANALYSIS" title="Scan comparison" subtitle="Deterministic Comparison · same-device findings only." />
    <Panel className="comparison-selectors">
      <label className="select-label">Previous Scan<select value={previousId} onChange={(event) => setPreviousId(event.target.value)}><option value="">Select previous scan</option>{scans.map((scan, index) => <option key={scan.scan_id || index} value={scan.scan_id || ''} disabled={!scan.scan_id}>Scan #{displayValue(scan.scan_number)} · {displayValue(scan.device_name, 'Device unavailable')}</option>)}</select></label>
      <label className="select-label">Current Scan<select value={currentId} onChange={(event) => setCurrentId(event.target.value)}><option value="">Select current scan</option>{scans.map((scan, index) => <option key={scan.scan_id || index} value={scan.scan_id || ''} disabled={!scan.scan_id}>Scan #{displayValue(scan.scan_number)} · {displayValue(scan.device_name, 'Device unavailable')}</option>)}</select></label>
      {previous && current && previousId !== currentId && !comparableDevice(previous, current) && <div className="caution-box"><span><Scale size={15} /> NOT COMPARABLE</span><p>These scans do not share a matching device_name. Select scans for the same device; unrelated devices are not compared.</p></div>}
    </Panel>
    {loading && <LoadingState label="Loading scan history…" />}
    {error && <ErrorState detail={error} onRetry={() => void loadScans()} />}
    {!loading && scans.filter((scan) => scan.scan_id).length < 2 && <EmptyState title="Two scans are needed" detail="Run another scan before comparing results." />}
    {comparisonLoading && <LoadingState label="Comparing findings from the selected scans…" />}
    {!loading && !error && !comparisonLoading && canCompare && previous && current && <>
      <div className="scan-context-line"><span>SCAN #{displayValue(previous.scan_number)} <small>PREVIOUS</small></span><span>→</span><span>SCAN #{displayValue(current.scan_number)} <small>CURRENT</small></span></div>
      <div className="metric-grid comparison-metrics">
        <Panel className="change-card"><span className="metric-label">SECURITY SCORE CHANGE</span><strong>{securityChange === null ? '—' : `${securityChange > 0 ? '+' : ''}${securityChange}`}</strong><small>{securityChange === null ? 'Score unavailable' : securityChange < 0 ? 'Lower security score' : securityChange > 0 ? 'Higher security score' : 'No change'}</small></Panel>
        <Panel className="change-card"><span className="metric-label">COMPLIANCE CHANGE</span><strong>{complianceChange === null ? '—' : `${complianceChange > 0 ? '+' : ''}${complianceChange}`}</strong><small>{complianceChange === null ? 'Score unavailable' : 'Percentage points'}</small></Panel>
        <Panel className="change-card"><span className="metric-label">NEW FINDINGS</span><strong>{diff.newItems.length}</strong><small>Deterministic delta</small></Panel>
        <Panel className="change-card"><span className="metric-label">RESOLVED FINDINGS</span><strong>{diff.resolvedItems.length}</strong><small>Deterministic delta</small></Panel>
      </div>
      <ComparisonSection title="NEW" items={newCards} tone="new" />
      <ComparisonSection title="RESOLVED" items={resolvedCards} tone="resolved" />
      <ComparisonSection title="PERSISTENT" items={persistentCards} tone="persistent" />
    </>}
  </div>;
}

function ComparisonSection({ title, items, tone }: { title: string; items: Array<{ key: string; finding: FindingRecord }>; tone: 'new' | 'resolved' | 'persistent' }) {
  const Icon = tone === 'new' ? ArrowUpRight : tone === 'resolved' ? ArrowDownRight : Minus;
  return <section className="content-section"><div className="section-title"><h2>{title}</h2><span className={`comparison-count ${tone}`}>{items.length}</span></div>
    {items.length === 0 ? <div className="empty-inline">No {title.toLowerCase()} findings in the returned comparison.</div> : <div className="comparison-list">{items.map(({ key, finding }) => <Panel className={`comparison-finding ${tone}`} key={key}><span className="comparison-icon"><Icon size={15} /></span><div><div className="finding-summary-top"><span className="rule-code">{displayValue(finding.rule_id)}</span><SeverityBadge severity={finding.severity} /></div><strong>{displayValue(finding.title, 'Finding title unavailable')}</strong><p>{displayValue(finding.evidence, 'Evidence unavailable')}</p></div></Panel>)}</div>}
  </section>;
}
