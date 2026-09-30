import { useEffect, useState, type ChangeEvent } from 'react';
import { ArrowRight, FileCode2, Play, UploadCloud } from 'lucide-react';
import { api } from '../../api/client';
import type { ConfigurationRecord, FindingRecord, SimulatorResult } from '../../api/types';
import { displayValue, EmptyState, ErrorState, Field, LoadingState, PageHeader, Panel, SeverityBadge, withMinDelay } from '../../components/ui';

function scoreAt(value: unknown, key: 'risk_score' | 'compliance_score'): unknown {
  return value !== null && typeof value === 'object' && !Array.isArray(value) ? (value as Record<string, unknown>)[key] : undefined;
}

export function SimulatorPage() {
  const restored = (() => { try { return JSON.parse(sessionStorage.getItem('netguard.mobile.simulator.v2') || '{}'); } catch { return {}; } })();
  const [configs, setConfigs] = useState<ConfigurationRecord[]>([]);
  const [configurationId, setConfigurationId] = useState<string>(restored.configurationId || '');
  const [baselineDetails, setBaselineDetails] = useState<{ id: string; record: ConfigurationRecord } | null>(null);
  const [baselineLoading, setBaselineLoading] = useState(false);
  const [baselineError, setBaselineError] = useState<string | null>(null);
  const [simulatedConfig, setSimulatedConfig] = useState<string>(restored.simulatedConfig || '');
  const [result, setResult] = useState<SimulatorResult | null>(restored.result || null);
  const [loading, setLoading] = useState(true);
  const [running, setRunning] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    api.getConfigurations().then((items) => { if (active) setConfigs(Array.isArray(items) ? items : []); })
      .catch((cause) => { if (active) setError(cause instanceof Error ? cause.message : 'Configurations could not be loaded.'); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, []);

  useEffect(() => {
    try { sessionStorage.setItem('netguard.mobile.simulator.v2', JSON.stringify({ configurationId, simulatedConfig, result })); } catch {}
  }, [configurationId, simulatedConfig, result]);

  useEffect(() => {
    if (!configurationId) { setBaselineLoading(false); return; }
    let active = true;
    setBaselineLoading(true); setBaselineError(null);
    api.getConfiguration(configurationId)
      .then((record) => { if (active) setBaselineDetails({ id: configurationId, record }); })
      .catch((cause) => { if (active) setBaselineError(cause instanceof Error ? cause.message : 'Baseline details could not be loaded.'); })
      .finally(() => { if (active) setBaselineLoading(false); });
    return () => { active = false; };
  }, [configurationId]);

  function loadTextFile(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0]; event.target.value = '';
    if (!file) return;
    const extension = file.name.slice(file.name.lastIndexOf('.')).toLowerCase();
    if (!['.txt', '.cfg', '.conf'].includes(extension) || file.size > 5 * 1024 * 1024) {
      setError('Choose a .txt, .cfg or .conf file no larger than 5 MB.'); return;
    }
    const reader = new FileReader();
    reader.onload = () => { if (typeof reader.result === 'string') { setSimulatedConfig(reader.result); setError(null); setResult(null); } };
    reader.onerror = () => setError('The selected file could not be read.');
    reader.readAsText(file);
  }

  async function runSimulation() {
    if (!configurationId || !simulatedConfig.trim()) return;
    setRunning(true); setError(null); setResult(null);
    try { setResult(await withMinDelay(api.simulate(configurationId, simulatedConfig), 850)); }
    catch (cause) { setError(cause instanceof Error ? cause.message : 'The simulator request failed.'); }
    finally { setRunning(false); }
  }

  const added = result?.configuration_diff?.added_lines ?? [];
  const removed = result?.configuration_diff?.removed_lines ?? [];
  const unifiedDiff = result?.configuration_diff?.unified_diff?.join('\n') ?? '';
  const findings = result?.findings;
  const selectedBaseline = (baselineDetails?.id === configurationId ? baselineDetails.record : null)
    ?? configs.find((item) => item.configuration_id === configurationId)
    ?? null;
  return <div className="page-stack">
    <PageHeader eyebrow="WHAT-IF ANALYSIS" title="Configuration Simulator" subtitle="Test a proposed configuration against the deterministic baseline before applying any device change." />
    <Panel className="simulator-editor-panel">
      <Field label="Baseline Configuration"><select value={configurationId} onChange={(event) => { setConfigurationId(event.target.value); setSimulatedConfig(''); setResult(null); setError(null); setBaselineError(null); }}><option value="">Select an uploaded configuration</option>{configs.map((item, index) => <option key={item.configuration_id || index} value={item.configuration_id || ''} disabled={!item.configuration_id}>{displayValue(item.filename, 'Configuration name unavailable')} · {displayValue(item.device_name, 'Device unavailable')}</option>)}</select></Field>
      {loading && <LoadingState label="Loading baseline configurations…" />}
      {!loading && configs.length === 0 && !error && <EmptyState title="No baseline configurations" detail="Upload a configuration from the Scan screen before running a simulation." />}
      {configurationId && <div className="field-hint baseline-info" role="status"><strong>{baselineLoading ? 'Loading selected baseline…' : displayValue(selectedBaseline?.filename, 'Selected baseline')}</strong>{selectedBaseline?.vendor && <> · {selectedBaseline.vendor}</>}{selectedBaseline?.device_name && <> · {selectedBaseline.device_name}</>}<p>The supplied API specification does not document a raw configuration-text field, so the saved baseline is not auto-filled. Paste or load the complete proposed configuration below; it will be submitted as <code>simulated_config</code> for this <code>configuration_id</code>.</p></div>}
      {baselineError && <div className="inline-error" role="alert">{baselineError} You can still enter the complete proposed configuration manually if the selected ID is available.</div>}
      <div className="editor-toolbar"><div><FileCode2 size={16} /><span>SIMULATED CONFIGURATION</span></div><label className="button button-secondary button-small file-pick-button"><UploadCloud size={14} /> Load file<input type="file" accept=".txt,.cfg,.conf,text/plain" onChange={loadTextFile} /></label></div>
      <textarea className="config-editor" spellCheck={false} value={simulatedConfig} onChange={(event) => { setSimulatedConfig(event.target.value); setResult(null); }} placeholder="Paste or load the complete proposed Cisco configuration here…" aria-label="Simulated configuration" />
      <div className="editor-footer"><span>{simulatedConfig.length.toLocaleString()} characters</span><span>Code remains in this session until submitted.</span></div>
      {error && <ErrorState detail={error} />}
      <button type="button" className="button button-primary button-wide" onClick={() => void runSimulation()} disabled={!configurationId || !simulatedConfig.trim() || running || baselineLoading}><Play size={16} /> {running ? 'Running deterministic simulation…' : 'Run Simulation'}</button>
    </Panel>

    {running && <LoadingState label="Comparing the baseline and simulated configuration…" />}
    {result && <>
      <section className="content-section"><div className="section-title"><h2>Simulation outcome</h2><span className="deterministic-label"><FileCode2 size={13} /> DETERMINISTIC</span></div>
        <Panel className="score-transition-card"><ScoreTransition label="SECURITY SCORE" before={scoreAt(result.baseline, 'risk_score')} after={scoreAt(result.simulated, 'risk_score')} /><ArrowRight size={17} /><ScoreTransition label="COMPLIANCE" before={scoreAt(result.baseline, 'compliance_score')} after={scoreAt(result.simulated, 'compliance_score')} /></Panel>
        {result.score_changes && <p className="field-hint">Score changes: {displayValue(JSON.stringify(result.score_changes))}</p>}
        <div className="metric-grid"><FindingCount label="Resolved findings" items={findings?.resolved ?? []} tone="good" /><FindingCount label="New findings" items={findings?.new ?? []} tone="bad" /><FindingCount label="Unchanged findings" items={findings?.unchanged ?? []} tone="neutral" /></div>
      </section>
      <section className="content-section"><div className="section-title"><h2>Configuration diff</h2></div><Panel className="diff-panel">
        <div className="diff-summary"><span className="diff-add-count">+ {added.length} added</span><span className="diff-remove-count">− {removed.length} removed</span></div>
        {added.length > 0 && <div className="diff-group"><span className="detail-label">ADDED LINES</span><pre className="diff-block diff-added">{added.join('\n')}</pre></div>}
        {removed.length > 0 && <div className="diff-group"><span className="detail-label">REMOVED LINES</span><pre className="diff-block diff-removed">{removed.join('\n')}</pre></div>}
        {unifiedDiff && <div className="diff-group"><span className="detail-label">UNIFIED DIFF</span><pre className="diff-block unified-diff">{unifiedDiff}</pre></div>}
        {added.length === 0 && removed.length === 0 && !unifiedDiff && <p className="muted-copy">The API returned no added or removed lines.</p>}
      </Panel></section>
      <section className="content-section"><div className="section-title"><h2>Simulated findings</h2></div>{(result.simulated_findings ?? []).length === 0 ? <p className="empty-inline">No simulated_findings were returned by the API.</p> : <div className="result-list">{result.simulated_findings?.map((finding, index) => <Panel className="compact-finding" key={finding.finding_id || index}><div className="finding-summary-top"><span className="rule-code">{displayValue(finding.rule_id)}</span><SeverityBadge severity={finding.severity} /></div><strong>{displayValue(finding.title)}</strong></Panel>)}</div>}</section>
    </>}
  </div>;
}

function ScoreTransition({ label, before, after }: { label: string; before: unknown; after: unknown }) {
  return <div className="score-transition"><span>{label}</span><strong>{displayValue(before)} <ArrowRight size={14} /> {displayValue(after)}</strong></div>;
}
function FindingCount({ label, items, tone }: { label: string; items: FindingRecord[]; tone: 'good' | 'bad' | 'neutral' }) {
  return <Panel className={`small-metric metric-${tone}`}><span>{label.toUpperCase()}</span><strong>{items.length}</strong></Panel>;
}
