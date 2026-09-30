import type {
  ApiRecord,
  BackendConfigurationRecord,
  BackendDashboardResponse,
  BackendFindingAiResponse,
  BackendFindingRecord,
  BackendFindingsResponse,
  BackendScanRecord,
  BackendUserProfile,
  BulkUploadResponse,
  ScanBatchRecord,
  ConfigurationRecord,
  DashboardResponse,
  FindingAiResponse,
  FindingRecord,
  FindingStatus,
  PolicyEvaluationResult,
  ScanRecord,
  SimulatorResult,
  UserProfile,
  UploadConfigurationResult,
} from './types';

export const API_BASE_URL = (import.meta.env?.VITE_API_BASE_URL || 'http://127.0.0.1:8000').replace(/\/+$/, '');

export class ApiError extends Error {
  readonly status?: number;

  constructor(message: string, status?: number) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
  }
}

async function requestJson<T>(path: string, init: RequestInit = {}): Promise<T> {
  const headers = new Headers(init.headers);
  if (init.body && !(init.body instanceof FormData) && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }
  let response: Response;
  try {
    response = await fetch(`${API_BASE_URL}${path}`, {
      ...init,
      headers,
      credentials: 'include',
      cache: 'no-store',
    });
  } catch {
    throw new ApiError('Could not reach the NetGuard API. Check the configured API address and connection.');
  }
  if (!response.ok) {
    let message = response.status === 401
      ? 'Your session is not authenticated.'
      : `The NetGuard API returned HTTP ${response.status}.`;

    try {
      const payload = await response.clone().json() as { detail?: unknown };
      if (typeof payload.detail === 'string' && payload.detail.trim()) {
        message = payload.detail;
      }
    } catch {
      // Keep the status-based fallback when the response has no JSON detail.
    }

    throw new ApiError(message, response.status);
  }
  if (response.status === 204) return undefined as T;
  const text = await response.text();
  if (!text) return undefined as T;
  try {
    return JSON.parse(text) as T;
  } catch {
    throw new ApiError('The NetGuard API returned a response that was not valid JSON.', response.status);
  }
}

function asRecord(value: unknown, label: string): ApiRecord {
  if (value === null || typeof value !== 'object' || Array.isArray(value)) {
    throw new ApiError(`The NetGuard API returned an invalid ${label} response.`);
  }
  return value as ApiRecord;
}

function asArray(value: unknown, label: string): unknown[] {
  if (!Array.isArray(value)) throw new ApiError(`The NetGuard API returned an invalid ${label} response.`);
  return value;
}

function canonicalId(value: unknown): string | undefined {
  if (typeof value === 'number' && Number.isInteger(value)) return String(value);
  if (typeof value === 'string' && value.length > 0) return value;
  return undefined;
}

function requiredId(value: unknown, field: string): string {
  const id = canonicalId(value);
  if (!id) throw new ApiError(`The NetGuard API response did not include a valid ${field}.`);
  return id;
}

function normalizeUser(value: unknown): UserProfile {
  const record = asRecord(value, 'profile');
  if (typeof record.full_name !== 'string' || typeof record.email !== 'string') {
    throw new ApiError('The NetGuard API returned an invalid profile response.');
  }
  return {
    id: requiredId(record.id, 'id'),
    full_name: record.full_name,
    email: record.email,
  };
}

function normalizeConfiguration(value: unknown): ConfigurationRecord {
  const record = asRecord(value, 'configuration');
  const configurationId = canonicalId(record.configuration_id) ?? canonicalId(record.id);
  if (!configurationId) throw new ApiError('The configuration response did not include id or configuration_id.');
  return {
    ...record,
    id: configurationId,
    configuration_id: configurationId,
    vendor: typeof record.detected_vendor === 'string' ? record.detected_vendor : undefined,
  };
}

function normalizeScan(value: unknown): ScanRecord {
  const record = asRecord(value, 'scan');
  const scanId = requiredId(record.scan_id, 'scan_id');
  let configuration: ScanRecord['configuration'];
  let configurationId: string | undefined;
  let vendor: string | undefined;
  let deviceName: string | null | undefined;
  let deviceRole: string | null | undefined;

  if (Object.hasOwn(record, 'configuration')) {
    if (record.configuration === null) {
      configuration = null;
    } else {
      const nested = asRecord(record.configuration, 'scan configuration');
      configurationId = canonicalId(nested.configuration_id);
      vendor = typeof nested.vendor === 'string' ? nested.vendor : undefined;
      deviceName = typeof nested.device_name === 'string' || nested.device_name === null ? nested.device_name : undefined;
      deviceRole = typeof nested.device_role === 'string' || nested.device_role === null ? nested.device_role : undefined;
      configuration = {
        ...nested,
        configuration_id: configurationId,
        vendor,
        device_name: deviceName,
        device_role: deviceRole,
      };
    }
  }

  return {
    ...record,
    scan_id: scanId,
    ...(configurationId ? { configuration_id: configurationId } : {}),
    ...(Object.hasOwn(record, 'configuration') ? { configuration } : {}),
    vendor,
    device_name: deviceName,
    device_role: deviceRole,
  };
}

function normalizeFinding(value: unknown): FindingRecord {
  const record = asRecord(value, 'finding');
  return { ...record, finding_id: requiredId(record.finding_id, 'finding_id') };
}

function normalizeDashboard(value: unknown): DashboardResponse {
  const record = asRecord(value, 'dashboard');
  const latest = record.latest_scan === null ? null : normalizeScan(record.latest_scan as BackendDashboardResponse['latest_scan']);

  let enterprise: DashboardResponse['enterprise'];
  if (record.enterprise && typeof record.enterprise === 'object' && !Array.isArray(record.enterprise)) {
    const enterpriseRecord = record.enterprise as ApiRecord;
    let latestBatch: ScanBatchRecord | null | undefined;
    if (enterpriseRecord.latest_batch === null) {
      latestBatch = null;
    } else if (enterpriseRecord.latest_batch && typeof enterpriseRecord.latest_batch === 'object' && !Array.isArray(enterpriseRecord.latest_batch)) {
      const batch = enterpriseRecord.latest_batch as ApiRecord;
      latestBatch = {
        ...batch,
        batch_id: requiredId(batch.batch_id, 'batch_id'),
        total_items: Number(batch.total_items ?? 0),
        completed_items: Number(batch.completed_items ?? 0),
        failed_items: Number(batch.failed_items ?? 0),
      } as ScanBatchRecord;
    }

    enterprise = {
      total_batches: Number(enterpriseRecord.total_batches ?? 0),
      active_batches: Number(enterpriseRecord.active_batches ?? 0),
      total_devices_queued: Number(enterpriseRecord.total_devices_queued ?? 0),
      latest_batch: latestBatch,
    };
  }

  return {
    total_scans: Number(record.total_scans),
    total_findings: Number(record.total_findings),
    high_findings: Number(record.high_findings),
    average_security_score: record.average_security_score == null ? null : Number(record.average_security_score),
    average_compliance_score: record.average_compliance_score == null ? null : Number(record.average_compliance_score),
    enterprise,
    latest_scan: latest,
  };
}

function normalizeFindingAi(value: unknown): FindingAiResponse {
  const record = asRecord(value, 'AI finding');
  return {
    ...record,
    scan_id: requiredId(record.scan_id, 'scan_id'),
    finding_id: requiredId(record.finding_id, 'finding_id'),
  } as FindingAiResponse;
}

function normalizeSimulator(value: unknown): SimulatorResult {
  const record = asRecord(value, 'simulator');
  let configurationDiff: SimulatorResult['configuration_diff'];
  if (record.configuration_diff !== undefined && record.configuration_diff !== null) {
    const diff = asRecord(record.configuration_diff, 'simulator diff');
    const unifiedDiff = diff.unified_diff;
    if (unifiedDiff !== undefined && (!Array.isArray(unifiedDiff) || unifiedDiff.some((line) => typeof line !== 'string'))) {
      throw new ApiError('The simulator unified_diff response must be an array of lines.');
    }
    configurationDiff = {
      ...diff,
      changed: typeof diff.changed === 'boolean' ? diff.changed : undefined,
      added_lines: Array.isArray(diff.added_lines) ? diff.added_lines.filter((line): line is string => typeof line === 'string') : undefined,
      removed_lines: Array.isArray(diff.removed_lines) ? diff.removed_lines.filter((line): line is string => typeof line === 'string') : undefined,
      unified_diff: unifiedDiff as string[] | undefined,
    };
  }

  const normalizeFindingArray = (list: unknown, label: string) => list === undefined ? undefined : asArray(list, label).map(normalizeFinding);
  let findings: SimulatorResult['findings'];
  if (record.findings !== undefined && record.findings !== null) {
    const grouped = asRecord(record.findings, 'simulator findings');
    findings = {
      resolved: normalizeFindingArray(grouped.resolved, 'resolved findings'),
      new: normalizeFindingArray(grouped.new, 'new findings'),
      unchanged: normalizeFindingArray(grouped.unchanged, 'unchanged findings'),
    };
  }

  return {
    ...record,
    configuration_diff: configurationDiff,
    findings,
    simulated_findings: normalizeFindingArray(record.simulated_findings, 'simulated findings'),
  };
}

function normalizePolicyResult(value: unknown): PolicyEvaluationResult {
  const record = asRecord(value, 'policy evaluation');
  return { ...record, scan_id: requiredId(record.scan_id, 'scan_id') } as PolicyEvaluationResult;
}

function encode(value: string): string {
  return encodeURIComponent(value);
}

async function runClientLocalOllama(payload: ApiRecord): Promise<string> {
  const base = (localStorage.getItem('netguard_ollama_url') || 'http://127.0.0.1:11434').replace(/\/+$/, '');
  let response: Response;
  try {
    response = await fetch(base + '/api/chat', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        model: payload.model,
        stream: false,
        messages: [
          { role: 'system', content: payload.system_prompt },
          { role: 'user', content: payload.user_prompt },
        ],
        options: { temperature: 0.2 },
      }),
    });
  } catch {
    throw new ApiError('Local Llama could not reach Ollama on this device. Start Ollama and verify the Local Ollama URL in Settings.');
  }

  if (!response.ok) {
    throw new ApiError('Local Ollama returned HTTP ' + response.status + '. Check that the configured model is installed.', response.status);
  }

  const data = asRecord(await response.json(), 'Local Ollama');
  const message = asRecord(data.message, 'Local Ollama message');
  if (typeof message.content !== 'string' || !message.content.trim()) {
    throw new ApiError('Local Ollama returned an empty explanation.');
  }
  return message.content;
}

export const api = {
  getMe: async () => normalizeUser(await requestJson<BackendUserProfile>('/api/auth/me')),
  login: (body: { email: string; password: string }) => requestJson<unknown>('/api/auth/login', { method: 'POST', body: JSON.stringify(body) }),
  register: (body: { full_name: string; email: string; password: string }) => requestJson<unknown>('/api/auth/register', { method: 'POST', body: JSON.stringify(body) }),
  changePassword: (body: { current_password: string; new_password: string }) => requestJson<unknown>('/api/auth/change-password', { method: 'POST', body: JSON.stringify(body) }),
  logout: () => requestJson<void>('/api/auth/logout', { method: 'POST' }),
  logoutAll: () => requestJson<void>('/api/auth/logout-all', { method: 'POST' }),

  getConfigurations: async () => asArray(await requestJson<unknown>('/api/configurations'), 'configurations').map(normalizeConfiguration),
  getConfiguration: async (id: string) => normalizeConfiguration(await requestJson<BackendConfigurationRecord>(`/api/configurations/${encode(id)}`)),
  uploadConfiguration: async (file: File) => {
    const form = new FormData();
    form.append('file', file);
    const raw = asRecord(await requestJson<unknown>('/api/configurations/upload', { method: 'POST', body: form }), 'configuration upload');
    const normalized = normalizeConfiguration(raw);
    const nested = Array.isArray(raw.configurations)
      ? raw.configurations.map(normalizeConfiguration)
      : undefined;
    return {
      ...normalized,
      bundle_detected: raw.bundle_detected === true,
      bundle_size: typeof raw.bundle_size === 'number' ? raw.bundle_size : undefined,
      configuration_ids: Array.isArray(raw.configuration_ids)
        ? raw.configuration_ids.map((value) => requiredId(value, 'configuration_id'))
        : undefined,
      configurations: nested,
    } as UploadConfigurationResult;
  },
  bulkUploadConfigurations: async (files: File[]) => {
    const form = new FormData();
    files.forEach((file) => form.append('files', file));
    const response = asRecord(await requestJson<unknown>('/api/configurations/bulk-upload', { method: 'POST', body: form }), 'bulk upload');
    return {
      ...response,
      uploaded: Number(response.uploaded),
      total_bytes: Number(response.total_bytes),
      configurations: asArray(response.configurations, 'bulk configurations').map(normalizeConfiguration),
    } as BulkUploadResponse;
  },
  deleteConfiguration: (id: string) => requestJson<void>(`/api/configurations/${encode(id)}`, { method: 'DELETE' }),

  getAiProviders: () => requestJson<unknown>('/api/ai/providers'),
  testLocalOllama: async (url?: string) => {
    const base = (url || localStorage.getItem('netguard_ollama_url') || 'http://127.0.0.1:11434').trim().replace(/\/+$/, '');
    let response: Response;
    try {
      response = await fetch(base + '/api/tags', { method: 'GET', cache: 'no-store' });
    } catch {
      throw new ApiError('Could not reach Ollama from this device. Check the URL, Ollama service, and allowed origins.');
    }
    if (!response.ok) throw new ApiError('Ollama returned HTTP ' + response.status + '.', response.status);
    const data = asRecord(await response.json(), 'Ollama model list');
    const models = Array.isArray(data.models)
      ? data.models.map((item) => {
          const model = typeof item === 'object' && item !== null ? (item as ApiRecord).model ?? (item as ApiRecord).name : '';
          return String(model || '');
        }).filter(Boolean)
      : [];
    const model = 'llama3.2:3b';
    return { ok: models.some((name) => name === model || name.startsWith(model)), model, models };
  },
  getDashboard: async () => normalizeDashboard(await requestJson<BackendDashboardResponse>('/api/scans/dashboard')),
  getScans: async () => asArray(await requestJson<unknown>('/api/scans'), 'scans').map((scan) => normalizeScan(scan as BackendScanRecord)),
  getScan: async (scanId: string) => normalizeScan(await requestJson<BackendScanRecord>(`/api/scans/${encode(scanId)}`)),
  startScan: async (configurationId: string, aiMode: 'None' | 'Local Llama' | 'NVIDIA NIM') => {
    const params = new URLSearchParams({ configuration_id: configurationId, ai_mode: aiMode });
    return normalizeScan(await requestJson<BackendScanRecord>(`/api/scans?${params.toString()}`, { method: 'POST' }));
  },
  getFindings: async (scanId: string) => {
    const response = asRecord(await requestJson<BackendFindingsResponse>(`/api/scans/${encode(scanId)}/findings`), 'findings');
    return asArray(response.findings, 'findings').map(normalizeFinding);
  },
  getFindingAi: async (scanId: string, findingId: string) => {
    const initial = asRecord(
      await requestJson<unknown>(`/api/scans/${encode(scanId)}/findings/${encode(findingId)}/ai`),
      'AI finding',
    );

    if (initial.requires_local_ollama === true && initial.local_ollama) {
      const localPayload = asRecord(initial.local_ollama, 'Local Ollama request');
      const content = await runClientLocalOllama(localPayload);
      return normalizeFindingAi(await requestJson<BackendFindingAiResponse>(
        `/api/scans/${encode(scanId)}/findings/${encode(findingId)}/ai/local-result`,
        { method: 'POST', body: JSON.stringify({ content }) },
      ));
    }

    return normalizeFindingAi(initial as unknown as BackendFindingAiResponse);
  },
  updateFindingStatus: async (scanId: string, findingId: string, status: FindingStatus) => normalizeFinding(await requestJson<BackendFindingRecord>(`/api/scans/${encode(scanId)}/findings/${encode(findingId)}?status=${encode(status)}`, { method: 'PATCH' })),
  getReport: (scanId: string) => requestJson<unknown>(`/api/scans/${encode(scanId)}/report`),
  getReportPdf: async (scanId: string) => {
    const response = await fetch(`${API_BASE_URL}/api/scans/${encode(scanId)}/report.pdf`, {
      credentials: 'include',
      cache: 'no-store',
    });
    if (!response.ok) throw new ApiError('The PDF report could not be generated.', response.status);
    return response.blob();
  },

  listScanBatches: async () => {
    const rows = await requestJson<unknown>('/api/scan-batches');
    return asArray(rows, 'scan batches').map((row) => {
      const record = asRecord(row, 'scan batch');
      return {
        ...record,
        batch_id: requiredId(record.batch_id, 'batch_id'),
        completed_items: Number(record.completed_items ?? 0),
        failed_items: Number(record.failed_items ?? 0),
        total_items: Number(record.total_items ?? 0),
      } as ScanBatchRecord;
    });
  },
  createScanBatch: async (configurationIds: string[], aiMode: 'None' | 'Local Llama' | 'NVIDIA NIM') => {
    const payload = await requestJson<unknown>('/api/scan-batches', {
      method: 'POST',
      body: JSON.stringify({ configuration_ids: configurationIds.map((value) => Number(value)), ai_mode: aiMode }),
    });
    const record = asRecord(payload, 'scan batch');
    return { ...record, batch_id: requiredId(record.batch_id, 'batch_id') } as ScanBatchRecord;
  },
  resumeScanBatch: (batchId: string) => requestJson<unknown>(`/api/scan-batches/${encode(batchId)}/resume`, { method: 'POST' }),
  getScanBatchReportPdf: async (batchId: string) => {
    const response = await fetch(`${API_BASE_URL}/api/scan-batches/${encode(batchId)}/report.pdf`, {
      credentials: 'include',
      cache: 'no-store',
    });
    if (!response.ok) throw new ApiError('The batch PDF report could not be generated.', response.status);
    return response.blob();
  },
  getScanBatch: async (batchId: string) => {
    const record = asRecord(await requestJson<unknown>(`/api/scan-batches/${encode(batchId)}`), 'scan batch');
    return {
      ...record,
      batch_id: requiredId(record.batch_id, 'batch_id'),
      completed_items: Number(record.completed_items ?? 0),
      failed_items: Number(record.failed_items ?? 0),
      total_items: Number(record.total_items ?? 0),
    } as ScanBatchRecord;
  },

  simulate: async (configurationId: string, simulatedConfig: string) => normalizeSimulator(await requestJson<SimulatorResult>(`/api/simulator/${encode(configurationId)}`, {
    method: 'POST',
    body: JSON.stringify({ simulated_config: simulatedConfig }),
  })),
  evaluatePolicy: async (scanId: string, body: { policy_name: string; rule_ids: string[] }) => normalizePolicyResult(await requestJson<PolicyEvaluationResult>(`/api/scans/${encode(scanId)}/policy-evaluation`, {
    method: 'POST',
    body: JSON.stringify(body),
  })),
};
