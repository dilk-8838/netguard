import { useEffect, useMemo, useState } from 'react';
import { ArrowDownRight, ArrowUpRight, Brain, CircleCheck, CircleX, ShieldAlert } from 'lucide-react';
import { useSearchParams } from 'react-router-dom';
import { api } from '../../api/client';
import type { FindingAiResponse, FindingRecord, ScanRecord } from '../../api/types';
import { displayValue, EmptyState, ErrorState, LoadingState, PageHeader, Panel, SeverityBadge, withMinDelay } from '../../components/ui';
import { comparableDevice, findingKey, historySummary, scanIdentity, type HistoricalEntry } from '../historyContext';

interface HistoryState { entries: HistoricalEntry[]; unavailable?: string }

function splitAiSections(text: string): Record<string, string> {
  const headings = ['WHY IT MATTERS', 'HOW TO FIX', 'RECOMMENDED FIX', 'VERIFICATION', 'HISTORICAL CONTEXT'];
  const result: Record<string, string> = {};
  const normalized = text.replace(/\r/g, '');
  const matches = [...normalized.matchAll(/(?:^|\n)\s*(WHAT IS WRONG|WHY IT MATTERS|HOW TO FIX|RECOMMENDED FIX|VERIFICATION|HISTORICAL CONTEXT)\s*:?\s*/gi)];
  for (let i = 0; i < matches.length; i += 1) {
    const current = matches[i];
    const start = (current.index ?? 0) + current[0].length;
    const end = matches[i + 1]?.index ?? normalized.length;
    const heading = current[1].toUpperCase();
    result[heading] = normalized.slice(start, end).trim();
  }
  if (!matches.length && normalized.trim()) result['WHY IT MATTERS'] = normalized.trim();
  for (const heading of headings) result[heading] ??= '';
  return result;
}

async function mapWithLimit<T, R>(items: T[], limit: number, work: (item: T) => Promise<R>): Promise<R[]> {
  const results: R[] = new Array(items.length);
  let cursor = 0;
  await Promise.all(Array.from({ length: Math.min(limit, items.length) }, async () => {
    while (cursor < items.length) {
      const index = cursor++;
      results[index] = await work(items[index]);
    }
  }));
  return results;
}

export function IntelligencePage() {
  const [params, setParams] = useSearchParams();
  const [scans, setScans] = useState<ScanRecord[]>([]);
  const [scanId, setScanId] = useState(params.get('scanId') || '');
  const [findingId, setFindingId] = useState(params.get('findingId') || '');
  const [findings, setFindings] = useState<FindingRecord[]>([]);
  const [ai, setAi] = useState<FindingAiResponse | null>(null);
  const [history, setHistory] = useState<HistoryState | null>(null);
  const [loading, setLoading] = useState(true);
  const [aiLoading, setAiLoading] = useState(false);
  const [historyLoading, setHistoryLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    api.getScans().then((items) => {
      if (!active) return;
      const list = Array.isArray(items) ? items : [];
      setScans(list);
      if (!scanId && list[0]?.scan_id) setScanId(list[0].scan_id);
    }).catch((cause) => { if (active) setError(cause instanceof Error ? cause.message : 'Scans could not be loaded.'); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, []);

  useEffect(() => {
    let active = true;
    setAi(null); setHistory(null); setFindings([]);
    if (!scanId) return () => { active = false; };
    setLoading(true);
    api.getFindings(scanId).then((items) => {
      if (!active) return;
      const list = Array.isArray(items) ? items : [];
      setFindings(list);
      const currentFinding = list.find((item) => item.finding_id === findingId) || list[0];
      if (currentFinding?.finding_id && currentFinding.finding_id !== findingId) {
        setFindingId(currentFinding.finding_id);
        setParams({ scanId, findingId: currentFinding.finding_id }, { replace: true });
      }
    }).catch((cause) => { if (active) setError(cause instanceof Error ? cause.message : 'Findings could not be loaded.'); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [scanId, findingId, setParams]);

  useEffect(() => {
    let active = true;
    setAi(null); setHistory(null);
    if (!scanId || !findingId) return () => { active = false; };
    setAiLoading(true);
    withMinDelay(api.getFindingAi(scanId, findingId), 900).then((response) => { if (active) setAi(response); })
      .catch((cause) => { if (active) setError(cause instanceof Error ? cause.message : 'AI explanation could not be loaded.'); })
      .finally(() => { if (active) setAiLoading(false); });
    return () => { active = false; };
  }, [scanId, findingId]);

  const selectedFinding = useMemo(() => findings.find((item) => item.finding_id === findingId) || null, [findings, findingId]);
  const selectedScan = scans.find((item) => item.scan_id === scanId);

  useEffect(() => {
    let active = true;
    if (!selectedScan || !selectedFinding) return () => { active = false; };
    if (!selectedScan.device_name) {
      setHistory({ entries: [], unavailable: 'Historical context is unavailable because this scan has no device_name.' });
      return () => { active = false; };
    }
    const targetKey = findingKey(selectedFinding);
    if (!targetKey) {
      setHistory({ entries: [], unavailable: 'Historical context is unavailable because the finding has no rule_id.' });
      return () => { active = false; };
    }
    setHistoryLoading(true);
    const matchingScans = scans.filter((scan) => comparableDevice(selectedScan, scan) && Boolean(scanIdentity(scan)) && scan.scan_number !== undefined);
    void mapWithLimit(matchingScans, 4, async (scan) => {
      const items = await api.getFindings(scan.scan_id as string);
      const list = Array.isArray(items) ? items : [];
      return { scan, detected: list.some((item) => findingKey(item) === targetKey) };
    }).then((results) => {
      if (!active) return;
      const entries = results.map(({ scan, detected }) => ({ scan_id: scan.scan_id as string, scan_number: scan.scan_number as number | string, device_name: scan.device_name as string, detected }));
      setHistory({ entries });
    }).catch((cause) => {
      if (active) setHistory({ entries: [], unavailable: cause instanceof Error ? cause.message : 'Historical context could not be loaded.' });
    }).finally(() => { if (active) setHistoryLoading(false); });
    return () => { active = false; };
  }, [selectedScan, selectedFinding, scans]);

  function changeScan(value: string) { setScanId(value); setFindingId(''); setParams(value ? { scanId: value } : {}, { replace: true }); setError(null); }
  function changeFinding(value: string) { setFindingId(value); setParams(scanId && value ? { scanId, findingId: value } : {}, { replace: true }); setError(null); }
  const analysis = ai?.analysis;
  const sections = splitAiSections(analysis?.ai_explanation || '');
  const historyStats = history?.entries.length ? historySummary(history.entries, scanId) : null;
  const evidence = analysis?.evidence;
  const remediation = analysis?.remediation;

  return <div className="page-stack">
    <PageHeader eyebrow="INTELLIGENCE" title="NetGuard AI" subtitle="AI explains deterministic findings; it does not decide whether an issue exists." />
    <Panel className="selector-panel">
      <label className="select-label">Scan selector<select value={scanId} onChange={(event) => changeScan(event.target.value)}><option value="">Select a scan</option>{scans.map((scan, index) => <option key={scan.scan_id || index} value={scan.scan_id || ''} disabled={!scan.scan_id}>Scan #{displayValue(scan.scan_number)} {scan.device_name ? `· ${scan.device_name}` : ''}</option>)}</select></label>
      <label className="select-label">Finding selector<select value={findingId} onChange={(event) => changeFinding(event.target.value)}><option value="">Select a finding</option>{findings.map((finding, index) => <option key={finding.finding_id || index} value={finding.finding_id || ''} disabled={!finding.finding_id}>{displayValue(finding.rule_id)} · {displayValue(finding.title, 'Untitled finding')}</option>)}</select></label>
    </Panel>

    {loading && <LoadingState label="Loading scan and finding details…" />}
    {error && <ErrorState detail={error} onRetry={() => { setError(null); if (scanId) void api.getFindings(scanId).then(setFindings).catch((cause) => setError(cause instanceof Error ? cause.message : 'Findings could not be loaded.')); }} />}
    {!loading && !scanId && <EmptyState title="Select a scan" detail="Choose a completed scan to request an AI explanation for one of its findings." />}
    {!loading && scanId && !selectedFinding && <EmptyState title="No finding selected" detail="Select a finding returned for this scan." />}
    {!loading && selectedFinding && <>
      <Panel className="ai-finding-header">
        <div className="ai-finding-meta"><span className="rule-code">{displayValue(selectedFinding.rule_id, 'RULE ID unavailable')}</span><SeverityBadge severity={selectedFinding.severity} /></div>
        <h2>{displayValue(selectedFinding.title, 'Finding title unavailable')}</h2>
        <p className="scan-context-line"><span>Scan #{displayValue(selectedScan?.scan_number)}</span><span>{displayValue(selectedScan?.device_name, 'Device name unavailable')}</span></p>
        <div className="deterministic-label"><ShieldAlert size={14} /> NetGuard detected this finding</div>
      </Panel>
      {aiLoading && <div className="ai-processing-state"><div className="ai-processing-orbit"><Brain size={19} /><span /><span /></div><div><strong>Preparing explanation</strong><small>Grounding the response in the deterministic finding and its evidence…</small></div></div>}
      {ai && analysis && <>
        <div className="analysis-origin">
          <span>{ai.cached ? 'Cached explanation' : 'Generated explanation'}</span>
          <strong>{ai.cached ? (ai.cache_source || 'saved analysis') : (ai.ai_mode || 'AI provider')}</strong>
        </div>
        <Panel className="explanation-card"><div className="explanation-heading"><Brain size={17} /><span>WHAT IS WRONG</span></div><p>{displayValue(analysis.what_is_wrong, 'This section was not returned by the AI endpoint.')}</p></Panel>
        <Panel className="explanation-card"><div className="explanation-heading"><Brain size={17} /><span>WHY IT MATTERS</span></div><p>{displayValue(sections['WHY IT MATTERS'], 'No separate “Why it matters” section was returned.')}</p></Panel>
        <Panel className="explanation-card"><div className="explanation-heading"><Brain size={17} /><span>RECOMMENDED FIX</span></div>{Array.isArray(remediation) ? <ul>{remediation.map((item, index) => <li key={index}>{item}</li>)}</ul> : <p>{displayValue(remediation, 'No remediation was returned.')}</p>}</Panel>
        <Panel className="explanation-card"><div className="explanation-heading"><CircleCheck size={17} /><span>VERIFICATION</span></div><p>{displayValue(sections.VERIFICATION, 'No separate verification section was returned.')}</p></Panel>
        <Panel className="explanation-card"><div className="explanation-heading"><ShieldAlert size={17} /><span>EVIDENCE</span></div>{Array.isArray(evidence) ? <ul>{evidence.map((item, index) => <li key={index} className="mono-text">{item}</li>)}</ul> : <p className="mono-text">{displayValue(evidence, 'Evidence was not returned by the AI endpoint.')}</p>}</Panel>
      </>}
      {historyLoading && <LoadingState label="Reviewing comparable scans for this device…" />}
      {!historyLoading && <Panel className="history-context-card">
        <div className="explanation-heading"><ArrowUpRight size={17} /><span>HISTORICAL CONTEXT</span></div>
        {history?.unavailable ? <p className="muted-copy">{history.unavailable}</p> : historyStats?.selectedFound ? <>
          <div className="history-stats"><div><small>HISTORY SCOPE</small><strong>{selectedScan?.device_name}</strong></div><div><small>FIRST DETECTED</small><strong>{historyStats.firstDetected === null ? '—' : `Scan #${historyStats.firstDetected}`}</strong></div><div><small>PRIOR APPEARANCES</small><strong>{historyStats.priorAppearances}</strong></div><div><small>CURRENT STREAK</small><strong>{historyStats.currentStreak}</strong></div></div>
          <div className="timeline-list">{historyStats.ordered.map((entry) => <div className="timeline-item" key={entry.scan_id}><span className={`timeline-mark ${entry.detected ? 'detected' : 'resolved'}`}>{entry.detected ? <CircleX size={14} /> : <CircleCheck size={14} />}</span><span className="timeline-scan">Scan #{entry.scan_number}</span><span className={entry.detected ? 'timeline-detected' : 'timeline-resolved'}>{entry.detected ? 'Detected' : 'Not detected'}</span>{entry.scan_id === scanId && <span className="timeline-current">CURRENT</span>}{!entry.detected && <ArrowDownRight size={14} className="timeline-arrow" />}</div>)}</div>
          {historyStats.reappeared ? <p className="history-message">This finding has reappeared after being absent in a prior comparable scan.</p> : historyStats.currentStreak >= 2 ? <p className="history-message">This finding is persistent in {historyStats.currentStreak} consecutive comparable scans.</p> : null}
        </> : <p className="muted-copy">Historical context is unavailable because the selected scan was not returned in comparable device history.</p>}
      </Panel>}
    </>}
  </div>;
}
