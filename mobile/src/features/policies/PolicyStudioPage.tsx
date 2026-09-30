import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { Check, ChevronRight, CircleCheck, CircleX, Edit3, Plus, ShieldCheck, Trash2 } from 'lucide-react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { api } from '../../api/client';
import { loadPolicyPacks, savePolicyPacks } from '../../api/policyStore';
import type { PolicyEvaluationResult, PolicyPack, ScanRecord, Severity } from '../../api/types';
import { displayValue, EmptyState, ErrorState, Field, LoadingState, PageHeader, Panel, SeverityBadge, withMinDelay } from '../../components/ui';

interface ControlDefinition { rule_id: string; title: string; severity: Severity; category: string }
const controls: ControlDefinition[] = [
  { rule_id: 'TELNET-001', title: 'Telnet management access enabled', severity: 'High', category: 'Management access' },
  { rule_id: 'SSH-001', title: 'SSH management access disabled', severity: 'Medium', category: 'Management access' },
  { rule_id: 'HTTP-001', title: 'HTTP management access enabled', severity: 'High', category: 'Management access' },
  { rule_id: 'AUTH-001', title: 'Password encryption disabled', severity: 'Medium', category: 'Authentication' },
  { rule_id: 'AUTH-002', title: 'VTY authentication disabled', severity: 'High', category: 'Authentication' },
  { rule_id: 'AUTH-003', title: 'Enable secret not configured', severity: 'High', category: 'Authentication' },
  { rule_id: 'LOG-001', title: 'System logging disabled', severity: 'Medium', category: 'Logging' },
  { rule_id: 'LOG-002', title: 'System logging not configured', severity: 'Medium', category: 'Logging' },
  { rule_id: 'CDP-001', title: 'CDP enabled on interface', severity: 'Medium', category: 'Neighbor discovery' },
  { rule_id: 'INT-001', title: 'Interface administratively disabled', severity: 'Low', category: 'Interface configuration' },
  { rule_id: 'INT-002', title: 'Interface has no IP address', severity: 'Low', category: 'Interface configuration' },
];

export function PolicyStudioPage({ mode = 'list' }: { mode?: 'list' | 'new' | 'edit' | 'evaluate' }) {
  const navigate = useNavigate();
  const { policyId } = useParams();
  const [params] = useSearchParams();
  const [packs, setPacks] = useState<PolicyPack[]>(() => loadPolicyPacks());
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [selectedRules, setSelectedRules] = useState<string[]>([]);
  const [scans, setScans] = useState<ScanRecord[]>([]);
  const [scanId, setScanId] = useState(() => sessionStorage.getItem('netguard.mobile.policy.scan') || '');
  const [result, setResult] = useState<PolicyEvaluationResult | null>(() => { try { return JSON.parse(sessionStorage.getItem('netguard.mobile.policy.result') || 'null'); } catch { return null; } });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const targetPack = useMemo(() => packs.find((pack) => pack.id === (policyId || params.get('policyId'))), [packs, policyId, params]);

  useEffect(() => {
    if ((mode === 'edit' || mode === 'evaluate') && targetPack) {
      setName(targetPack.name); setDescription(targetPack.description); setSelectedRules(targetPack.rule_ids);
    }
  }, [mode, targetPack]);

  useEffect(() => {
    if (scanId) sessionStorage.setItem('netguard.mobile.policy.scan', scanId);
    try { sessionStorage.setItem('netguard.mobile.policy.result', JSON.stringify(result)); } catch {}
  }, [scanId, result]);

  useEffect(() => {
    if (mode !== 'evaluate') return;
    let active = true;
    setLoading(true);
    api.getScans().then((items) => { if (active) setScans(Array.isArray(items) ? items : []); })
      .catch((cause) => { if (active) setError(cause instanceof Error ? cause.message : 'Scans could not be loaded.'); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [mode]);

  function persist(next: PolicyPack[]) { savePolicyPacks(next); setPacks(next); }
  function toggleRule(ruleId: string) {
    setSelectedRules((current) => current.includes(ruleId) ? current.filter((id) => id !== ruleId) : [...current, ruleId]);
  }
  function savePack(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!name.trim() || selectedRules.length === 0) return;
    const now = new Date().toISOString();
    const pack: PolicyPack = { id: mode === 'edit' && targetPack ? targetPack.id : crypto.randomUUID(), name: name.trim(), description: description.trim(), rule_ids: selectedRules, updated_at: now };
    const next = mode === 'edit' ? packs.map((item) => item.id === pack.id ? pack : item) : [pack, ...packs];
    persist(next);
    navigate('/policies');
  }
  function deletePack(pack: PolicyPack) {
    if (!window.confirm(`Delete the local Policy Pack “${pack.name}”?`)) return;
    persist(packs.filter((item) => item.id !== pack.id));
  }
  async function evaluatePack(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!targetPack || !scanId) return;
    setLoading(true); setError(null); setResult(null);
    try {
      const evaluation = await withMinDelay(api.evaluatePolicy(scanId, { policy_name: targetPack.name, rule_ids: targetPack.rule_ids }), 700);
      if (!evaluation || !Array.isArray(evaluation.results)) throw new Error('The policy evaluation response did not include the documented results[] array.');
      setResult(evaluation);
    }
    catch (cause) { setError(cause instanceof Error ? cause.message : 'Policy evaluation could not be completed.'); }
    finally { setLoading(false); }
  }

  if (mode === 'new' || mode === 'edit') {
    if (mode === 'edit' && !targetPack) return <div className="page-stack"><PageHeader eyebrow="POLICY STUDIO" title="Edit Policy Pack" /><EmptyState title="Policy Pack not found" detail="This local policy may have been deleted or is unavailable in this browser." action={<Link className="button button-secondary button-small" to="/policies">Back to Policy Studio</Link>} /></div>;
    return <div className="page-stack">
      <PageHeader eyebrow="POLICY STUDIO" title={mode === 'edit' ? 'Edit Policy Pack' : 'Create Policy Pack'} subtitle="Define once. Enforce consistently." />
      <form onSubmit={savePack} className="page-stack">
        <Panel className="policy-form-panel"><Field label="Policy name"><input required maxLength={80} value={name} onChange={(event) => setName(event.target.value)} placeholder="e.g. Branch Router Baseline" /></Field><Field label="Description"><textarea rows={3} maxLength={300} value={description} onChange={(event) => setDescription(event.target.value)} placeholder="Describe the controls in this pack." /></Field></Panel>
        <section className="content-section"><div className="section-title"><h2>Deterministic controls</h2><span className="controls-count">{selectedRules.length} selected</span></div><div className="control-list">
          {controls.map((control) => <label className={`control-card${selectedRules.includes(control.rule_id) ? ' selected' : ''}`} key={control.rule_id}><input type="checkbox" checked={selectedRules.includes(control.rule_id)} onChange={() => toggleRule(control.rule_id)} /><span className="checkbox-mark">{selectedRules.includes(control.rule_id) && <Check size={13} />}</span><span className="control-copy"><span className="finding-summary-top"><span className="rule-code">{control.rule_id}</span><SeverityBadge severity={control.severity} /></span><strong>{control.title}</strong><small>{control.category}</small></span></label>)}
        </div></section>
        <div className="form-actions"><Link className="button button-secondary" to="/policies">Cancel Edit</Link><button className="button button-primary" type="submit" disabled={!name.trim() || selectedRules.length === 0}>{mode === 'edit' ? 'Update Policy Pack' : 'Save Policy Pack'}</button></div>
      </form>
    </div>;
  }

  if (mode === 'evaluate') {
    const completedScans = scans.filter((scan) => Boolean(scan.scan_id) && typeof scan.completed_at === 'string' && Boolean(scan.completed_at));
    return <div className="page-stack">
      <PageHeader eyebrow="POLICY STUDIO" title="Evaluate Policy" subtitle="Deterministic Evaluation · backend-verified controls." />
      {!targetPack ? <EmptyState title="Select a saved Policy Pack" detail="Choose Evaluate from one of your locally saved packs." action={<Link className="button button-secondary button-small" to="/policies">Back to packs</Link>} /> : <>
        <Panel className="policy-target"><ShieldCheck size={19} /><div><strong>{targetPack.name}</strong><p>{targetPack.rule_ids.length} deterministic controls · {targetPack.description || 'No description'}</p></div></Panel>
        {loading && <LoadingState label="Loading completed scans…" />}
        {error && <ErrorState detail={error} />}
        {!loading && <form className="panel evaluation-form" onSubmit={(event) => void evaluatePack(event)}>
          <Field label="Select completed scan"><select required value={scanId} onChange={(event) => setScanId(event.target.value)}><option value="">Choose a completed scan</option>{completedScans.map((scan, index) => <option key={scan.scan_id || index} value={scan.scan_id || ''}>Scan #{displayValue(scan.scan_number)} · {displayValue(scan.device_name, 'Device name unavailable')}</option>)}</select></Field>
          {completedScans.length === 0 && !loading && <p className="field-hint">No scan with a documented completed_at value was returned by the API.</p>}
          <button className="button button-primary button-wide" type="submit" disabled={loading || !scanId}>Evaluate Policy</button>
        </form>}
        {result && <>
          <Panel className="evaluation-score"><div><p className="eyebrow">SCAN #{result.scan_number}</p><h2>Policy Compliance</h2><p>{result.policy_name}</p><small>{result.score_basis}</small></div><strong>{result.compliance_score === null ? '—' : result.compliance_score + '%'}</strong></Panel>
          <div className="metric-grid"><Panel className="small-metric"><span>CONTROLS</span><strong>{result.total_controls}</strong></Panel><Panel className="small-metric"><span>PASSED</span><strong className="text-good">{result.passed_controls}</strong></Panel><Panel className="small-metric"><span>FAILED</span><strong className="text-bad">{result.failed_controls}</strong></Panel><Panel className="small-metric"><span>UNKNOWN</span><strong>{result.unknown_controls}</strong></Panel><Panel className="small-metric"><span>N/A</span><strong>{result.not_applicable_controls}</strong></Panel></div>
          <div className="result-list">{result.results.map((item, index) => {
            const stateClass = item.status === 'Pass' ? 'pass' : item.status === 'Fail' ? 'fail' : 'neutral';
            return <Panel className={`policy-result-card ${stateClass}`} key={`${item.rule_id}-${index}`}><div className="finding-summary-top">{item.status === 'Pass' ? <CircleCheck size={17} /> : item.status === 'Fail' ? <CircleX size={17} /> : <ShieldCheck size={17} />}<span className="result-status">{item.status.toUpperCase()}</span><span className="rule-code">{item.rule_id}</span><SeverityBadge severity={item.severity} /></div><strong>{item.title}</strong><p>{item.control}</p>{item.reason && <p className="field-hint">{item.reason}</p>}<div className="result-meta"><span>{item.category}</span><span>{item.framework}</span><span>{item.occurrences} finding{item.occurrences === 1 ? '' : 's'}</span></div></Panel>;
          })}</div>
        </>}
      </>}
    </div>;
  }

  return <div className="page-stack">
    <PageHeader eyebrow="FLAGSHIP FEATURE" title="Policy Studio" subtitle="Define once. Enforce consistently." trailing={<Link className="button button-primary button-small" to="/policies/new"><Plus size={16} /> New pack</Link>} />
    {packs.length === 0 ? <EmptyState title="No saved Policy Packs" detail="Build a reusable control set from NetGuard’s deterministic rule catalogue." action={<Link className="button button-primary button-small" to="/policies/new"><Plus size={15} /> Create Policy Pack</Link>} /> : <div className="policy-pack-list">{packs.map((pack) => <Panel className="policy-pack-card" key={pack.id}><div className="policy-card-head"><span className="policy-shield"><ShieldCheck size={19} /></span><div><h2>{pack.name}</h2><p>{pack.description || 'No description'}</p></div><span className="policy-count">{pack.rule_ids.length}<small>CONTROLS</small></span></div><div className="rule-tag-row">{pack.rule_ids.slice(0, 3).map((id) => <span className="rule-tag" key={id}>{id}</span>)}{pack.rule_ids.length > 3 && <span className="rule-tag more-tag">+{pack.rule_ids.length - 3} more</span>}</div><div className="policy-actions"><Link className="button button-secondary button-small" to={`/policies/${encodeURIComponent(pack.id)}/edit`}><Edit3 size={14} /> Edit</Link><button type="button" className="button button-secondary button-small" onClick={() => deletePack(pack)}><Trash2 size={14} /> Delete</button><Link className="button button-primary button-small" to={`/policies/evaluate?policyId=${encodeURIComponent(pack.id)}`}>Evaluate <ChevronRight size={14} /></Link></div></Panel>)}</div>}
  </div>;
}
