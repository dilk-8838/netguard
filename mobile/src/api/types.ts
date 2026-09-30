export type ApiRecord = Record<string, unknown>;
export type BackendNumericId = number;

export interface BackendUserProfile {
  id: BackendNumericId;
  full_name: string;
  email: string;
}

export interface UserProfile {
  id: string;
  full_name: string;
  email: string;
}

export interface BackendConfigurationRecord {
  id?: BackendNumericId;
  configuration_id?: BackendNumericId;
  filename: string;
  file_size: number;
  file_hash?: string;
  detected_vendor: string;
  selected_vendor: string | null;
  created_at: string;
  message?: string;
}

export interface ConfigurationRecord extends ApiRecord {
  id?: string;
  configuration_id?: string;
  filename?: string;
  file_size?: number;
  file_hash?: string;
  detected_vendor?: string;
  selected_vendor?: string | null;
  created_at?: string;
  vendor?: string;
  device_name?: string | null;
  device_role?: string | null;
}

export interface BackendScanConfiguration {
  configuration_id: BackendNumericId;
  vendor: string;
  device_name: string | null;
  device_role: string | null;
}

export interface BackendScanRecord {
  scan_id: BackendNumericId;
  scan_number: number;
  status: string;
  ai_mode: string;
  risk_score: number;
  compliance_score: number;
  total_findings: number;
  high_findings: number;
  medium_findings: number;
  low_findings: number;
  started_at: string;
  completed_at: string;
  configuration?: BackendScanConfiguration | null;
  error_message?: string | null;
}

export interface ScanConfiguration {
  configuration_id?: string;
  vendor?: string;
  device_name?: string | null;
  device_role?: string | null;
}

export interface ScanRecord extends ApiRecord {
  scan_id?: string;
  scan_number?: number | string;
  status?: string;
  ai_mode?: string;
  risk_score?: number | string;
  compliance_score?: number | string;
  total_findings?: number;
  high_findings?: number;
  medium_findings?: number;
  low_findings?: number;
  started_at?: string;
  completed_at?: string;
  error_message?: string | null;
  configuration?: ScanConfiguration | null;
  configuration_id?: string;
  device_name?: string | null;
  device_role?: string | null;
  vendor?: string;
}

export interface BackendDashboardLatestScan {
  scan_id: BackendNumericId;
  scan_number: number;
  status: string;
  risk_score: number;
  compliance_score: number;
  total_findings: number;
  high_findings: number;
  medium_findings: number;
  low_findings: number;
  completed_at: string;
  vendor?: string | null;
  device_name?: string | null;
}

export interface BackendDashboardResponse {
  total_scans: number;
  total_findings: number;
  high_findings: number;
  average_security_score?: number | null;
  average_compliance_score?: number | null;
  enterprise?: {
    total_batches: number;
    active_batches: number;
    total_devices_queued: number;
    latest_batch?: ApiRecord | null;
  };
  latest_scan: BackendDashboardLatestScan | null;
}

export interface DashboardResponse {
  total_scans: number;
  total_findings: number;
  high_findings: number;
  average_security_score?: number | null;
  average_compliance_score?: number | null;
  enterprise?: {
    total_batches: number;
    active_batches: number;
    total_devices_queued: number;
    latest_batch?: ScanBatchRecord | null;
  };
  latest_scan: ScanRecord | null;
}

export interface BackendFindingRecord {
  finding_id: BackendNumericId;
  rule_id: string;
  title: string;
  description: string;
  severity: string;
  category: string;
  framework: string;
  control: string;
  evidence: string;
  remediation: string;
  status: string;
  created_at: string;
}

export interface BackendFindingsResponse {
  scan_id: BackendNumericId;
  total_findings: number;
  findings: BackendFindingRecord[];
}

export type FindingStatus = 'Open' | 'In Progress' | 'Resolved';
export type Severity = 'High' | 'Medium' | 'Low';

export interface FindingRecord extends ApiRecord {
  finding_id?: string;
  rule_id?: string;
  title?: string;
  severity?: Severity | string;
  category?: string;
  status?: FindingStatus | string;
  description?: string;
  evidence?: string | string[];
  framework?: string;
  control?: string;
  remediation?: string;
  created_at?: string;
}

export interface FindingAiAnalysis {
  title: string;
  severity: string;
  what_is_wrong: string;
  ai_explanation: string;
  evidence: string | string[];
  remediation: string | string[];
}

export interface BackendFindingAiResponse {
  scan_id: BackendNumericId;
  scan_number: number;
  finding_id: BackendNumericId;
  rule_id: string;
  ai_mode: string;
  cached?: boolean;
  cache_source?: string;
  analysis: FindingAiAnalysis;
}

export interface FindingAiResponse {
  scan_id: string;
  scan_number: number | string;
  finding_id: string;
  rule_id: string;
  ai_mode: string;
  cached?: boolean;
  cache_source?: string;
  analysis: FindingAiAnalysis;
}

export interface SimulatorResult extends ApiRecord {
  baseline?: ApiRecord;
  simulated?: ApiRecord;
  score_changes?: ApiRecord;
  findings?: {
    resolved?: FindingRecord[];
    new?: FindingRecord[];
    unchanged?: FindingRecord[];
  };
  configuration_diff?: {
    changed?: boolean;
    added_lines?: string[];
    removed_lines?: string[];
    unified_diff?: string[];
  };
  simulated_findings?: FindingRecord[];
}

export interface PolicyEvaluationResult {
  policy_name: string;
  scan_id: string;
  scan_number: number | string;
  total_controls: number;
  assessed_controls: number;
  passed_controls: number;
  failed_controls: number;
  unknown_controls: number;
  not_applicable_controls: number;
  compliance_score: number | null;
  score_basis: string;
  results: Array<{
    rule_id: string;
    title: string;
    severity: string;
    category: string;
    framework: string;
    control: string;
    status: 'Pass' | 'Fail' | 'Unknown' | 'Not Applicable';
    occurrences: number;
    reason?: string;
  }>;
}

export interface PolicyPack {
  id: string;
  name: string;
  description: string;
  rule_ids: string[];
  updated_at: string;
}


export interface BulkUploadResponse extends ApiRecord {
  uploaded: number;
  total_bytes: number;
  configurations: ConfigurationRecord[];
}

export interface ScanBatchItem extends ApiRecord {
  configuration_id: string;
  scan_id?: string;
  status: string;
  error_message?: string | null;
  filename?: string | null;
  vendor?: string | null;
  device_name?: string | null;
  security_score?: number | null;
  compliance_score?: number | null;
  total_findings?: number | null;
  high_findings?: number | null;
  medium_findings?: number | null;
  low_findings?: number | null;
}

export interface ScanBatchRecord extends ApiRecord {
  batch_id: string;
  status: string;
  ai_mode: string;
  total_items: number;
  completed_items: number;
  failed_items: number;
  average_security_score?: number | null;
  created_at?: string;
  started_at?: string;
  completed_at?: string;
  items?: ScanBatchItem[];
}


export interface UploadConfigurationResult extends ConfigurationRecord {
  bundle_detected?: boolean;
  bundle_size?: number;
  configuration_ids?: string[];
  configurations?: ConfigurationRecord[];
}
