export type AIMode='None'|'Llama 3.2'|'Local Llama'|'NVIDIA NIM';
export type NewAIMode='None'|'Llama 3.2'|'NVIDIA NIM';
export type FindingStatus='Open'|'In Progress'|'Resolved';
export interface User { id:number; full_name:string; email:string }
export interface Configuration { id?:number; configuration_id?:number; filename:string; file_size:number; file_hash?:string; detected_vendor?:string; selected_vendor?:string|null;vendor?: string; created_at?:string }
export interface Finding { finding_id:number; rule_id:string; title:string; description:string; severity:string; category?:string; framework?:string; control?:string; evidence?:string; remediation?:string; status:FindingStatus; created_at?:string }
export interface Scan { scan_id:number; scan_number:number; status:string; ai_mode:AIMode; risk_score?:number; compliance_score?:number; total_findings?:number; high_findings?:number; medium_findings?:number; low_findings?:number; started_at?:string; completed_at?:string; configuration?:{configuration_id:number;vendor?:string;device_name?:string;device_role?:string}|null; error_message?:string }
export interface Dashboard {
 total_scans:number;
 total_findings:number;
 high_findings:number;
 average_security_score?:number|null;
 average_compliance_score?:number|null;
 enterprise?:{
  total_batches:number;
  active_batches:number;
  total_devices_queued:number;
  latest_batch:ScanBatch|null;
 };
 latest_scan:Scan|null
}
export interface Report { report:{scan_id:number;status:string; scan_number:number; ai_mode:AIMode;generated_at:string}; configuration:Configuration|null; scores:{risk_score:number;compliance_score:number}; summary:{total_findings:number;high_findings:number;medium_findings:number;low_findings:number}; severity_summary:Record<string,number>; category_summary:Record<string,number>; findings:Finding[] }
export interface AIResult {
  scan_id: number;
  scan_number:number;
  status: string;
  ai_mode: AIMode;
  total_findings: number;
  analysis: {
    finding_id: number;
    rule_id: string;
    analysis: {
      title: string;
      severity: string;
      what_is_wrong: string;
      ai_explanation: string;
      evidence?: string;
      remediation?: string;
    };
  }[];
}
export interface FindingAIResult {
  scan_id: number;
  scan_number: number;
  finding_id: number;
  rule_id: string;
  ai_mode: AIMode;
  cached?: boolean;
  cache_source?: 'memory' | 'database' | 'ai' | string;
  analysis: {
    title: string;
    severity: string;
    what_is_wrong: string;
    ai_explanation: string;
    evidence?: string;
    remediation?: string;
  };
}
export interface PolicyEvaluation {
  policy_name: string;
  scan_id: number;
  scan_number: number;
  total_controls: number;
  assessed_controls: number;
  passed_controls: number;
  failed_controls: number;
  unknown_controls: number;
  not_applicable_controls: number;
  compliance_score: number | null;
  score_basis: string;
  results: {
    rule_id: string;
    title: string;
    severity: string;
    category: string;
    framework: string;
    control: string;
    status: 'Pass' | 'Fail' | 'Unknown' | 'Not Applicable';
    occurrences: number;
    reason?: string;
  }[];
}
export interface Simulation { configuration_id:number; vendor:string; vendor_confidence:number; baseline:Record<string,number>; simulated:Record<string,number>; score_changes:Record<string,number>; findings:{resolved:MiniFinding[];new:MiniFinding[];unchanged:MiniFinding[]}; configuration_diff:{changed:boolean;added_lines:string[];removed_lines:string[];unified_diff:string[]}; simulated_findings:Finding[] }
export interface MiniFinding {rule_id:string;title:string;severity:string}
export interface UploadConfigurationResponse extends Configuration {
  message:string;
  configuration_id:number;
  bundle_detected?:boolean;
  bundle_size?:number;
  configuration_ids?:number[];
  configurations?:Array<Configuration & {configuration_id:number}>;
}
export interface BulkUploadResponse { uploaded:number; total_bytes:number; configurations:(Configuration & {configuration_id:number})[] }
export interface ScanBatchItem {
 configuration_id:number;
 scan_id?:number|null;
 status:string;
 error_message?:string|null;
 filename?:string|null;
 vendor?:string|null;
 device_name?:string|null;
 security_score?:number|null;
 compliance_score?:number|null;
 total_findings?:number|null;
 high_findings?:number|null;
 medium_findings?:number|null;
 low_findings?:number|null;
}
export interface ScanBatch { batch_id:number; status:string; ai_mode:AIMode; total_items:number; completed_items?:number; failed_items?:number; average_security_score?:number|null; created_at?:string; started_at?:string; completed_at?:string; items?:ScanBatchItem[] }
const BASE=import.meta.env.VITE_API_BASE_URL||'http://127.0.0.1:8000';

export class ApiError extends Error {
 status?:number;
 code?:string;
 quota_exhausted?:boolean;
 disabled_until?:string|null;
 constructor(message:string,status?:number,detail?:any){
  super(message);
  this.name='ApiError';
  this.status=status;
  this.code=typeof detail?.code==='string'?detail.code:undefined;
  this.quota_exhausted=detail?.quota_exhausted===true;
  this.disabled_until=typeof detail?.disabled_until==='string'?detail.disabled_until:null;
 }
}

function broadcastLlamaQuota(detail:any){
 if(typeof window==='undefined')return;
 try{
  if(detail?.disabled_until)sessionStorage.setItem('netguard.llama.disabled_until',String(detail.disabled_until));
  window.dispatchEvent(new CustomEvent('netguard:llama-quota',{detail}));
 }catch{}
}

async function request<T>(path:string, init:RequestInit={}):Promise<T>{
 const res=await fetch(`${BASE}${path}`,{...init,credentials:'include',cache:'no-store',headers:{...(init.body instanceof FormData?{}:{'Content-Type':'application/json'}),...(init.headers||{})}});
 if (!res.ok) {
  let msg = 'Request failed. Please try again.';
  let detail:any=undefined;

  try {
    const d = await res.json();
    detail=d?.detail;

    if (typeof detail === 'string' && detail.trim()) {
      msg = detail;
    } else if (detail && typeof detail === 'object' && typeof detail.message === 'string') {
      msg = detail.message;
    } else if (res.status === 401) {
      msg = 'Your session has expired. Please sign in again.';
    }
  } catch {
    if (res.status === 401) {
      msg = 'Your session has expired. Please sign in again.';
    }
  }

  if (res.status === 413) {
    msg = 'The uploaded content exceeds the allowed size limit.';
  }

  if(detail?.quota_exhausted===true || detail?.code==='LLAMA_DAILY_QUOTA_EXHAUSTED'){
    broadcastLlamaQuota(detail);
  }

  throw new ApiError(msg,res.status,detail);
 }
 return res.status===204?undefined as T:res.json();
}
export const api={
 aiProviders:()=>request<any>('/api/ai/providers'),
 auth:{me:()=>request<User>('/api/auth/me'),login:(body:{email:string;password:string})=>request('/api/auth/login',{method:'POST',body:JSON.stringify(body)}),register:(body:{full_name:string;email:string;password:string})=>request('/api/auth/register',{method:'POST',body:JSON.stringify(body)}),changePassword:(body:{current_password:string;new_password:string}) =>
  request('/api/auth/change-password',{
    method:'POST',
    body:JSON.stringify(body)
  }),logout:()=>request('/api/auth/logout',{method:'POST'}),logoutAll:()=>request('/api/auth/logout-all',{method:'POST'})},
 configurations:{
  list:()=>request<Configuration[]>('/api/configurations'),
  get:(id:number)=>request<Configuration>(`/api/configurations/${id}`),
  upload:(file:File)=>{const body=new FormData();body.append('file',file);return request<UploadConfigurationResponse>('/api/configurations/upload',{method:'POST',body})},
  bulkUpload:(files:File[])=>{const body=new FormData();files.forEach(file=>body.append('files',file));return request<BulkUploadResponse>('/api/configurations/bulk-upload',{method:'POST',body})},
  remove:(id:number)=>request(`/api/configurations/${id}`,{method:'DELETE'})
 },
 scanBatches:{
  list:()=>request<ScanBatch[]>('/api/scan-batches'),
  create:(configuration_ids:number[],ai_mode:NewAIMode)=>request<ScanBatch>('/api/scan-batches',{method:'POST',body:JSON.stringify({configuration_ids,ai_mode})}),
  get:(id:number)=>request<ScanBatch>(`/api/scan-batches/${id}`),
  resume:(id:number)=>request<{batch_id:number;status:string;message:string}>(`/api/scan-batches/${id}/resume`,{method:'POST'}),
  reportPdf:async(id:number)=>{
   const res=await fetch(`${BASE}/api/scan-batches/${id}/report.pdf`,{credentials:'include',cache:'no-store'});
   if(!res.ok) throw new Error('Unable to generate batch PDF report.');
   return res.blob();
  }
 },
 scans:{list:()=>request<Scan[]>('/api/scans'),evaluatePolicy:(
  scan:number,
  body:{
    policy_name:string;
    rule_ids:string[];
  }
)=>
  request<PolicyEvaluation>(
    `/api/scans/${scan}/policy-evaluation`,
    {
      method:'POST',
      body:JSON.stringify(body)
    }
  ),dashboard:()=>request<Dashboard>('/api/scans/dashboard'),create:(configuration_id:number,ai_mode:NewAIMode)=>request<Scan>(
  `/api/scans?configuration_id=${configuration_id}&ai_mode=${encodeURIComponent(ai_mode)}`,
  {
    method:'POST'
  }
),get:(id:number)=>request<Scan>(`/api/scans/${id}`),findings:(id:number)=>request<{scan_id:number;total_findings:number;findings:Finding[]}>(`/api/scans/${id}/findings`),report:(id:number)=>request<Report>(`/api/scans/${id}/report`),
reportPdf:async(id:number)=>{
 const res=await fetch(`${BASE}/api/scans/${id}/report.pdf`,{credentials:'include',cache:'no-store'});
 if(!res.ok) throw new Error('Unable to generate PDF report.');
 return res.blob();
},ai:(id:number)=>request<AIResult>(`/api/scans/${id}/ai`),findingAI:(scan:number,finding:number)=>
  request<FindingAIResult>(`/api/scans/${scan}/findings/${finding}/ai`),
updateFinding:(scan:number,finding:number,status:FindingStatus)=>request(`/api/scans/${scan}/findings/${finding}?status=${encodeURIComponent(status)}`,{method:'PATCH'})},
 simulator:{run:(id:number,simulated_config:string)=>request<Simulation>(`/api/simulator/${id}`,{method:'POST',body:JSON.stringify({simulated_config})})}
};
export function errorMessage(e:unknown){return e instanceof Error?e.message:'Something went wrong. Please try again.'}
