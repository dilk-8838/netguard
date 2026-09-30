import { useCallback, useEffect, useState } from 'react';
import { ArrowRight, Brain, CheckCircle2, Clock3, Search, UploadCloud } from 'lucide-react';
import { Link } from 'react-router-dom';
import { api } from '../../api/client';
import type { DashboardResponse, ScanRecord } from '../../api/types';
import { displayValue, ErrorState, formatScore, formatTimestamp, LoadingState, MetricCard, PageHeader, Panel, SectionTitle } from '../../components/ui';

export function DashboardPage() {
  const [data, setData] = useState<DashboardResponse | null>(null);
  const [latestDetails, setLatestDetails] = useState<ScanRecord | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const load = useCallback(async () => {
    setLoading(true); setError(null);
    try { setData(await api.getDashboard()); }
    catch (cause) { setError(cause instanceof Error ? cause.message : 'The dashboard could not be loaded.'); }
    finally { setLoading(false); }
  }, []);
  useEffect(() => { void load(); }, [load]);

  const latestScanId = data?.latest_scan?.scan_id;
  useEffect(() => {
    setLatestDetails(null);
    if (!latestScanId) return;
    let active = true;
    api.getScan(latestScanId)
      .then((details) => { if (active) setLatestDetails(details); })
      .catch(() => { if (active) setLatestDetails(null); });
    return () => { active = false; };
  }, [latestScanId]);

  const latestBase = data?.latest_scan ?? null;
  const matchedDetails = latestDetails?.scan_id === latestBase?.scan_id ? latestDetails : null;
  const latest: ScanRecord | null = latestBase ? {
    ...latestBase,
    ...(matchedDetails ? { vendor: matchedDetails.vendor, device_name: matchedDetails.device_name } : {}),
  } : null;

  return <div className="page-stack">
    <PageHeader eyebrow="SECURITY OPERATIONS" title="Posture overview" subtitle="Deterministic findings from your configuration scans." />
    {loading && <LoadingState label="Loading verified posture data…" />}
    {error && <ErrorState detail={error} onRetry={() => void load()} />}
    {!loading && !error && data && <>
      <Panel className="posture-panel">
        <div className="posture-heading"><div><p className="eyebrow">CURRENT SECURITY POSTURE</p><h2>Security &amp; compliance</h2></div><span className="verified-tag"><CheckCircle2 size={14} /> API data</span></div>
        <div className="posture-scores">
          <div className="score-display score-risk"><span>SECURITY SCORE</span><strong>{formatScore(data.latest_scan?.risk_score)}</strong><small>Higher is safer</small></div>
          <div className="score-divider" />
          <div className="score-display score-compliance"><span>COMPLIANCE</span><strong>{formatScore(data.latest_scan?.compliance_score)}</strong><small>Rule-based score</small></div>
        </div>
        <div className="posture-footnote"><span className="status-dot" /> Deterministic engine <span className="dot-separator">·</span> evidence-backed</div>
      </Panel>
      <div className="metric-grid">
        <MetricCard label="TOTAL SCANS" value={displayValue(data.total_scans)} tone="teal" />
        <MetricCard label="TOTAL FINDINGS" value={displayValue(data.total_findings)} />
        <MetricCard label="HIGH SEVERITY" value={displayValue(data.high_findings)} tone="red" />
      </div>
      <section className="content-section">
        <SectionTitle trailing={<Link className="text-link" to="/history">All scans <ArrowRight size={14} /></Link>}>Latest scan</SectionTitle>
        {latest ? <Link className="latest-scan-card" to={latest.scan_id ? `/scans/${encodeURIComponent(latest.scan_id)}` : '/history'}>
          <div className="latest-card-top"><span className="scan-number">SCAN #{displayValue(latest.scan_number)}</span><span className="vendor-chip">{displayValue(latest.vendor, 'Vendor unavailable')}</span></div>
          <h3>{displayValue(latest.device_name, 'Device name unavailable')}</h3>
          <div className="latest-metrics"><span>Security <strong>{formatScore(latest.risk_score)}</strong></span><span>Compliance <strong>{formatScore(latest.compliance_score)}</strong></span><span>Findings <strong>{displayValue(latest.total_findings)}</strong></span></div>
          <div className="latest-time"><Clock3 size={14} /> {formatTimestamp(latest.completed_at)} <ArrowRight size={15} /></div>
        </Link> : <div className="empty-inline"><span>No completed scan is available yet.</span><Link to="/scan">Start a scan <ArrowRight size={14} /></Link></div>}
      </section>
      {data.enterprise && <section className="content-section">
        <SectionTitle trailing={<Link className="text-link" to="/history">Batch history <ArrowRight size={14} /></Link>}>Enterprise audits</SectionTitle>
        <div className="metric-grid">
          <MetricCard label="BATCHES" value={displayValue(data.enterprise.total_batches)} tone="teal" />
          <MetricCard label="ACTIVE" value={displayValue(data.enterprise.active_batches)} />
          <MetricCard label="DEVICES QUEUED" value={displayValue(data.enterprise.total_devices_queued)} />
        </div>
        {data.enterprise.latest_batch && <Panel className="latest-scan-card">
          <div className="latest-card-top"><span className="scan-number">BATCH #{data.enterprise.latest_batch.batch_id}</span><span className="vendor-chip">{data.enterprise.latest_batch.status}</span></div>
          <h3>{data.enterprise.latest_batch.total_items} device configurations</h3>
          <div className="latest-metrics"><span>Completed <strong>{data.enterprise.latest_batch.completed_items || 0}</strong></span><span>Failed <strong>{data.enterprise.latest_batch.failed_items || 0}</strong></span><span>AI <strong>{data.enterprise.latest_batch.ai_mode}</strong></span></div>
          <div className="latest-time"><Clock3 size={14} /> {formatTimestamp(data.enterprise.latest_batch.completed_at || data.enterprise.latest_batch.created_at)} <ArrowRight size={15} /></div>
        </Panel>}
      </section>}

      <section className="content-section">
        <SectionTitle>Quick actions</SectionTitle>
        <div className="quick-action-grid">
          <Link className="quick-action" to="/scan"><span className="quick-icon teal-icon"><UploadCloud size={18} /></span><span><strong>New scan</strong><small>Audit a configuration</small></span><ArrowRight size={15} /></Link>
          <Link className="quick-action" to="/findings"><span className="quick-icon amber-icon"><Search size={18} /></span><span><strong>Review findings</strong><small>Evidence and status</small></span><ArrowRight size={15} /></Link>
          <Link className="quick-action" to="/intelligence"><span className="quick-icon blue-icon"><Brain size={18} /></span><span><strong>NetGuard AI</strong><small>Explain a finding</small></span><ArrowRight size={15} /></Link>
        </div>
      </section>
    </>}
    {!loading && !error && !data && <div className="empty-inline">No dashboard data was returned by the API.</div>}
  </div>;
}
