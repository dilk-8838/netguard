import { useCallback, useEffect, useMemo, useState, type ChangeEvent } from 'react';
import { Check, ChevronRight, FileText, LoaderCircle, RefreshCw, ShieldCheck, Trash2, UploadCloud } from 'lucide-react';
import { Link } from 'react-router-dom';
import { api } from '../../api/client';
import type { ConfigurationRecord, ScanBatchRecord, ScanRecord } from '../../api/types';
import { displayValue, EmptyState, ErrorState, formatScore, formatTimestamp, LoadingState, PageHeader, Panel, SuccessNotice, withMinDelay } from '../../components/ui';

const AI_MODES = ['NVIDIA NIM', 'Llama 3.2', 'None'] as const;
type AiMode = typeof AI_MODES[number];
const allowedExtensions = ['.txt', '.cfg', '.conf'];
const maxBytes = 5 * 1024 * 1024;

function configId(item: ConfigurationRecord): string | null {
  return typeof item.configuration_id === 'string' && item.configuration_id ? item.configuration_id : null;
}

const WORKSPACE_KEY = 'netguard.mobile.scan.workspace.v3';
function readWorkspace(): any {
  try {
    const raw = sessionStorage.getItem(WORKSPACE_KEY);
    return raw ? JSON.parse(raw) : {};
  } catch {
    return {};
  }
}

export function ScanPage() {
  const restored = readWorkspace();
  const [configs, setConfigs] = useState<ConfigurationRecord[]>([]);
  const [loadingConfigs, setLoadingConfigs] = useState(true);
  const [configError, setConfigError] = useState<string | null>(null);
  const [selectedId, setSelectedId] = useState<string>(restored.selectedId || '');
  const [fileLabel, setFileLabel] = useState<string>(restored.fileLabel || '');
  const [fileSize, setFileSize] = useState<number | null>(null);
  const [detectedVendor, setDetectedVendor] = useState<string | null>(restored.detectedVendor || null);
  const [mode, setMode] = useState<AiMode>(restored.mode === 'Llama 3.2' || restored.mode === 'NVIDIA NIM' ? restored.mode : 'None');
  const [providerStatus, setProviderStatus] = useState<any>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);
  const [scanning, setScanning] = useState(false);
  const [completed, setCompleted] = useState<ScanRecord | null>(restored.completed || null);
  const [counts, setCounts] = useState<{ High: number; Medium: number; Low: number } | null>(null);
  const [bulkFiles, setBulkFiles] = useState<File[]>([]);
  const [bulkRunning, setBulkRunning] = useState(false);
  const [bulkBatch, setBulkBatch] = useState<ScanBatchRecord | null>(restored.bulkBatch || null);
  const [bundleConfigIds, setBundleConfigIds] = useState<string[]>(Array.isArray(restored.bundleConfigIds) ? restored.bundleConfigIds : []);

  const loadConfigs = useCallback(async () => {
    setLoadingConfigs(true); setConfigError(null);
    try {
      const items = await api.getConfigurations();
      setConfigs(Array.isArray(items) ? items : []);
    } catch (cause) { setConfigError(cause instanceof Error ? cause.message : 'Configurations could not be loaded.'); }
    finally { setLoadingConfigs(false); }
  }, []);
  useEffect(() => { void loadConfigs(); }, [loadConfigs]);
  useEffect(() => {
    api.getAiProviders().then((status) => {
      setProviderStatus(status);
      const llama = status && typeof status === 'object' ? (status as any).llama_3_2 : null;
      if (mode === 'Llama 3.2' && llama?.available === false) setMode('None');
    }).catch(() => setProviderStatus(null));

    const onQuota = (event: Event) => {
      const detail = (event as CustomEvent).detail || {};
      setProviderStatus((current: any) => ({
        ...(current || {}),
        llama_3_2: {
          ...(current?.llama_3_2 || {}),
          configured: true,
          available: false,
          quota_exhausted: true,
          disabled_until: detail.disabled_until || null,
          detail: detail.message || 'Daily Cloudflare Workers AI quota is exhausted.',
        },
      }));
      setMode((current) => current === 'Llama 3.2' ? 'None' : current);
      setActionError(detail.message || 'Llama 3.2 is disabled until the daily Cloudflare quota resets.');
    };
    window.addEventListener('netguard:llama-quota', onQuota as EventListener);

    if (!restored.bulkBatch) {
      api.listScanBatches().then((rows) => {
        const active = rows.find((item) => item.status === 'Queued' || item.status === 'Running');
        if (active) setBulkBatch(active);
      }).catch(() => {});
    }

    return () => window.removeEventListener('netguard:llama-quota', onQuota as EventListener);
  }, []);

  useEffect(() => {
    try {
      sessionStorage.setItem(WORKSPACE_KEY, JSON.stringify({
        selectedId,
        fileLabel,
        detectedVendor,
        mode,
        completed,
        bulkBatch,
        bundleConfigIds,
      }));
    } catch {}
  }, [selectedId, fileLabel, detectedVendor, mode, completed, bulkBatch, bundleConfigIds]);

  useEffect(() => {
    if (!bulkBatch || !['Queued', 'Running'].includes(bulkBatch.status)) return;
    let cancelled = false;
    const poll = async () => {
      try {
        const current = await api.getScanBatch(bulkBatch.batch_id);
        if (!cancelled) setBulkBatch(current);
      } catch {}
    };
    void poll();
    const timer = window.setInterval(() => void poll(), 3000);
    return () => { cancelled = true; window.clearInterval(timer); };
  }, [bulkBatch?.batch_id, bulkBatch?.status]);

  const selected = useMemo(() => configs.find((item) => configId(item) === selectedId) ?? null, [configs, selectedId]);

  async function handleFile(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    setActionError(null); setMessage(null); setDetectedVendor(null);
    const extension = file.name.slice(file.name.lastIndexOf('.')).toLowerCase();
    if (!allowedExtensions.includes(extension)) { setActionError('Choose a .txt, .cfg or .conf configuration file.'); return; }
    if (file.size > 100 * 1024 * 1024) { setActionError('The selected file exceeds the 100 MB single-bundle limit.'); return; }
    setUploading(true);
    setFileLabel(file.name); setFileSize(file.size);
    try {
      const uploaded = await withMinDelay(api.uploadConfiguration(file), 650);

      if (uploaded.bundle_detected && uploaded.configurations && uploaded.configurations.length > 1) {
        const ids = uploaded.configurations
          .map((item) => configId(item))
          .filter((value): value is string => Boolean(value));

        setConfigs((current) => [
          ...uploaded.configurations!,
          ...current.filter((item) => !ids.includes(configId(item) || '')),
        ]);
        setBundleConfigIds(ids);
        setSelectedId('');
        setDetectedVendor(null);
        setMessage(ids.length + ' device configurations detected inside one uploaded file.');
        return;
      }

      const id = configId(uploaded);
      if (!id) throw new Error('Upload response did not include the documented configuration_id needed to start a scan.');
      setBundleConfigIds([]);
      setConfigs((current) => [uploaded, ...current.filter((item) => configId(item) !== id)]);
      setSelectedId(id);
      setDetectedVendor(typeof uploaded.vendor === 'string' ? uploaded.vendor : null);
      setMessage('Configuration uploaded and selected.');
    } catch (cause) {
      setActionError(cause instanceof Error ? cause.message : 'The configuration could not be uploaded.');
    } finally { setUploading(false); }
  }

  function handleBulkFiles(event: ChangeEvent<HTMLInputElement>) {
    const files = Array.from(event.target.files || []);
    event.target.value = '';
    setActionError(null);
    setBulkBatch(null);

    if (!files.length) return;
    if (files.length > 500) { setActionError('A batch can contain at most 500 configuration files.'); return; }

    const invalid = files.find((file) => !allowedExtensions.includes(file.name.slice(file.name.lastIndexOf('.')).toLowerCase()));
    if (invalid) { setActionError(invalid.name + ': choose only .txt, .cfg or .conf files.'); return; }

    const oversized = files.find((file) => file.size > maxBytes);
    if (oversized) { setActionError(oversized.name + ': file exceeds the 5 MB per-file limit.'); return; }

    const totalBytes = files.reduce((sum, file) => sum + file.size, 0);
    if (totalBytes > 100 * 1024 * 1024) { setActionError('The selected batch exceeds the 100 MB total limit.'); return; }

    setBulkFiles(files);
    setMessage(files.length + ' configuration files ready for encrypted bulk upload.');
  }

  async function resumeBatch() {
    if (!bulkBatch) return;
    setActionError(null);
    try {
      await api.resumeScanBatch(bulkBatch.batch_id);
      setBulkBatch(await api.getScanBatch(bulkBatch.batch_id));
      setMessage('Batch processing resumed.');
    } catch (cause) {
      setActionError(cause instanceof Error ? cause.message : 'The batch could not be resumed.');
    }
  }

  async function startBulkScan() {
    if (!bulkFiles.length) return;
    setBulkRunning(true);
    setActionError(null);
    setBulkBatch(null);

    try {
      const uploaded = await api.bulkUploadConfigurations(bulkFiles);
      const ids = uploaded.configurations
        .map((item) => configId(item))
        .filter((value): value is string => Boolean(value));

      if (!ids.length) throw new Error('Bulk upload returned no usable configuration IDs.');

      const current = await api.createScanBatch(ids, mode);
      setBulkBatch(current);
      setMessage('Bulk scan started. You can leave this page; progress will be restored when you return.');
      await loadConfigs();
    } catch (cause) {
      setActionError(cause instanceof Error ? cause.message : 'The bulk scan could not be completed.');
    } finally {
      setBulkRunning(false);
    }
  }

  async function removeConfiguration(item: ConfigurationRecord) {
    const id = configId(item);
    if (!id || !window.confirm('Delete this uploaded configuration? This removes it from the backend.')) return;
    setActionError(null);
    try {
      await api.deleteConfiguration(id);
      setConfigs((current) => current.filter((candidate) => configId(candidate) !== id));
      if (selectedId === id) setSelectedId('');
      setMessage('Configuration deleted.');
    } catch (cause) { setActionError(cause instanceof Error ? cause.message : 'The configuration could not be deleted.'); }
  }

  async function startScan() {
    if (!selectedId && bundleConfigIds.length === 0) return;
    setScanning(true); setActionError(null); setCompleted(null); setCounts(null);
    try {
      if (bundleConfigIds.length > 1) {
        const current = await api.createScanBatch(bundleConfigIds, mode);
        setBulkBatch(current);
        setMessage('Bundle scan started. You can leave this page; progress will be restored when you return.');
        await loadConfigs();
        return;
      }

      const result = await withMinDelay(api.startScan(selectedId, mode), 1100);
      setCompleted(result);
      if (result.scan_id) {
        try {
          const findings = await api.getFindings(result.scan_id);
          const summary = { High: 0, Medium: 0, Low: 0 };
          for (const finding of Array.isArray(findings) ? findings : []) {
            if (finding.severity === 'High' || finding.severity === 'Medium' || finding.severity === 'Low') summary[finding.severity] += 1;
          }
          setCounts(summary);
        } catch { setCounts(null); }
      }
    } catch (cause) { setActionError(cause instanceof Error ? cause.message : 'The scan could not be started.'); }
    finally { setScanning(false); }
  }

  return <div className="page-stack">
    <PageHeader eyebrow="CONFIGURATION AUDIT" title="New scan" subtitle="Upload a config, choose an explanation provider, then run the deterministic audit." />
    {bulkBatch && <Panel className="scan-processing-note">
      <strong>Batch #{bulkBatch.batch_id} · {bulkBatch.status}</strong>
      <small>{bulkBatch.completed_items || 0} completed · {bulkBatch.failed_items || 0} failed · {bulkBatch.total_items} total</small>
      {['Queued','Running'].includes(bulkBatch.status) && <><small>You can navigate anywhere in NetGuard. This progress is restored when you return.</small><button type="button" className="button button-secondary button-small" onClick={() => void resumeBatch()}><RefreshCw size={14}/> Resume processing</button></>}
    </Panel>}
    <div className="step-rail"><span className="step-current"><b>01</b> CONFIGURATION</span><i /><span><b>02</b> AI PROVIDER</span><i /><span><b>03</b> RUN</span></div>

    <Panel className="scan-step-panel">
      <div className="step-heading"><span className="step-index">01</span><div><p className="eyebrow">STEP 1</p><h2>Select a configuration</h2></div></div>
      <label className="upload-dropzone">
        <input type="file" accept=".txt,.cfg,.conf,text/plain" onChange={(event) => void handleFile(event)} disabled={uploading} />
        <span className="upload-icon"><UploadCloud size={23} /></span>
        <strong>{uploading ? 'Uploading configuration…' : 'Choose configuration file'}</strong>
        <small>Supported: .txt, .cfg, .conf <span>·</span> Single config 5 MB <span>·</span> Multi-device bundle up to 100 MB</small>
        <small>Generic bundle delimiter: ===== NETGUARD DEVICE: device-name =====</small>
      </label>
      {uploading && <LoadingState label="Uploading through the configuration API…" />}
      {fileLabel && <div className="file-summary"><FileText size={17} /><div><strong>{fileLabel}</strong><small>{fileSize === null ? 'Size unavailable' : `${(fileSize / 1024).toFixed(1)} KB`} {detectedVendor && `· ${detectedVendor} detected`}</small></div><Check size={16} className="file-check" /></div>}
      <div className="selection-divider"><span>OR SELECT AN UPLOADED CONFIGURATION</span></div>
      {loadingConfigs ? <LoadingState label="Loading uploaded configurations…" /> : configError ? <ErrorState detail={configError} onRetry={() => void loadConfigs()} /> : configs.length === 0 ? <EmptyState title="No uploaded configurations" detail="Choose a configuration file above to start." /> : <div className="config-list">
        {configs.map((config, index) => {
          const id = configId(config);
          const selectedNow = id === selectedId;
          return <div className={`config-option${selectedNow ? ' selected' : ''}`} key={id || `missing-${index}`}>
            <button type="button" className="config-select" disabled={!id} onClick={() => { setSelectedId(id || ''); setFileLabel(typeof config.filename === 'string' ? config.filename : ''); setDetectedVendor(typeof config.vendor === 'string' ? config.vendor : null); setFileSize(null); }}>
              <span className={`radio-mark${selectedNow ? ' checked' : ''}`}>{selectedNow && <Check size={12} />}</span>
              <FileText size={17} />
              <span className="config-info"><strong>{displayValue(config.filename, 'Configuration name unavailable')}</strong><small>{displayValue(config.vendor, 'Vendor not returned')} {config.device_name ? `· ${config.device_name}` : ''}</small></span>
              <ChevronRight size={16} />
            </button>
            {id && <button type="button" className="icon-button danger-icon" aria-label="Delete configuration" onClick={() => void removeConfiguration(config)}><Trash2 size={15} /></button>}
          </div>;
        })}
      </div>}
      {selected && <div className="selected-config-note"><ShieldCheck size={15} /> Selected configuration is ready for a deterministic scan.</div>}
      {bundleConfigIds.length > 1 && <div className="selected-config-note"><ShieldCheck size={15} /> Single-file bundle ready: {bundleConfigIds.length} device configurations will be scanned as one batch.</div>}
    </Panel>

    <Panel className="scan-step-panel">
      <div className="step-heading"><span className="step-index">BULK</span><div><p className="eyebrow">ENTERPRISE MODE</p><h2>Batch audit</h2></div></div>
      <p className="muted-copy">Upload and queue up to 500 encrypted configuration files in one batch. Processing continues on the backend after the request returns.</p>
      <label className="upload-dropzone">
        <input type="file" multiple accept=".txt,.cfg,.conf,text/plain" onChange={handleBulkFiles} disabled={bulkRunning} />
        <span className="upload-icon"><UploadCloud size={23} /></span>
        <strong>{bulkFiles.length ? bulkFiles.length + ' files selected' : 'Choose multiple configuration files'}</strong>
        <small>Maximum 500 files <span>·</span> 5 MB each <span>·</span> 100 MB total</small>
      </label>
      {bulkFiles.length > 0 && <button type="button" className="button button-primary button-wide start-button" disabled={bulkRunning} onClick={() => void startBulkScan()}>
        {bulkRunning ? <><LoaderCircle size={18} className="spin" /> Processing batch…</> : <><ShieldCheck size={18} /> Start {bulkFiles.length}-configuration batch</>}
      </button>}
      {bulkBatch && <div className="scan-processing-note" role="status">
        <strong>Batch {bulkBatch.status}</strong>
        <small>{bulkBatch.completed_items || 0} completed · {bulkBatch.failed_items || 0} failed · {bulkBatch.total_items} total</small>
      </div>}
    </Panel>

    <Panel className="scan-step-panel">
      <div className="step-heading"><span className="step-index">02</span><div><p className="eyebrow">STEP 2</p><h2>Choose AI provider</h2></div></div>
      <div className="ai-mode-list">
        {AI_MODES.map((option) => {
          const localUnavailable = option === 'Llama 3.2' && providerStatus?.llama_3_2?.available === false;
          return <button type="button" key={option} className={`ai-mode-card${mode === option ? ' selected' : ''}`} onClick={() => !localUnavailable && setMode(option)} disabled={localUnavailable}>
            <span className={`radio-mark${mode === option ? ' checked' : ''}`}>{mode === option && <Check size={12} />}</span>
            <span><strong>{option}</strong><small>{localUnavailable ? (providerStatus?.llama_3_2?.quota_exhausted ? 'Daily free quota used · available after 00:00 UTC' : 'Cloudflare Llama unavailable') : option === 'Llama 3.2' ? 'Open-source Llama via Cloudflare Workers AI' : option === 'None' ? 'Deterministic findings only' : 'Generate explanation after findings exist'}</small></span>
          </button>;
        })}
      </div>
      <div className="principle-note"><ShieldCheck size={16} /><span>Security findings are generated deterministically. AI is used only for explanation.</span></div>
    </Panel>

    <Panel className="scan-step-panel start-scan-panel">
      <div className="step-heading"><span className="step-index">03</span><div><p className="eyebrow">STEP 3</p><h2>Start scan</h2></div></div>
      <p className="muted-copy">NetGuard’s rule engine evaluates configuration evidence. No configuration changes are applied to a device.</p>
      {actionError && <div className="inline-error" role="alert">{actionError}</div>}
      {message && <SuccessNotice>{message}</SuccessNotice>}
      <button type="button" className="button button-primary button-wide start-button" disabled={(!selectedId && bundleConfigIds.length === 0) || scanning || uploading} onClick={() => void startScan()}>
        {scanning ? <><LoaderCircle size={18} className="spin" /> {bundleConfigIds.length > 1 ? 'Processing device bundle…' : 'Running deterministic checks…'}</> : <><ShieldCheck size={18} /> {bundleConfigIds.length > 1 ? 'Start ' + bundleConfigIds.length + '-device bundle scan' : 'Start deterministic scan'}</>}
      </button>
      {scanning && <div className="scan-processing-note" role="status">
        <div className="processing-track"><span /></div>
        <strong>Analyzing configuration evidence</strong>
        <small>Parsing the configuration, evaluating deterministic controls, and preparing verified scores.</small>
      </div>}
    </Panel>

    {completed && <Panel className="scan-complete-panel">
      <div className="complete-badge"><Check size={19} /></div><p className="eyebrow">SCAN COMPLETE</p>
      <h2>Scan #{displayValue(completed.scan_number)}</h2>
      <p className="muted-copy">{displayValue(completed.device_name, 'Device name unavailable')} <span>·</span> {displayValue(completed.vendor, 'Vendor unavailable')} <span>·</span> {formatTimestamp(completed.completed_at)}</p>
      <div className="scan-result-scores"><div><small>SECURITY SCORE</small><strong>{formatScore(completed.risk_score)}</strong></div><div><small>COMPLIANCE</small><strong>{formatScore(completed.compliance_score)}</strong></div></div>
      {counts && <div className="scan-severity-summary"><span><b>{counts.High}</b> High</span><span><b>{counts.Medium}</b> Medium</span><span><b>{counts.Low}</b> Low</span></div>}
      <div className="scan-result-actions">
        {completed.scan_id ? <><Link className="button button-primary" to={`/findings?scanId=${encodeURIComponent(completed.scan_id)}`}>View Findings</Link><Link className="button button-secondary" to={`/reports/${encodeURIComponent(completed.scan_id)}`}>View Report</Link></> : <p className="inline-error">The scan response did not include the documented scan_id needed to open its details.</p>}
      </div>
    </Panel>}
  </div>;
}
