export type AIMode='None'|'Local Llama'|'NVIDIA NIM';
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
async function request<T>(path:string, init:RequestInit={}):Promise<T>{
 const res=await fetch(`${BASE}${path}`,{...init,credentials:'include',headers:{...(init.body instanceof FormData?{}:{'Content-Type':'application/json'}),...(init.headers||{})}});
 if (!res.ok) {
  let msg = 'Request failed. Please try again.';

  try {
    const d = await res.json();

    if (typeof d.detail === 'string' && d.detail.trim()) {
      msg = d.detail;
    } else if (res.status === 401) {
      msg = 'Your session has expired. Please sign in again.';
    }
  } catch {
    if (res.status === 401) {
      msg = 'Your session has expired. Please sign in again.';
    }
  }

  if (res.status === 413) {
    msg = 'The file is larger than the 5 MB limit.';
  }

  throw new Error(msg);
}
 return res.status===204?undefined as T:res.json();
}
export async function testClientLocalOllama(url?:string):Promise<{ok:boolean;model:string;models:string[]}>{
 const base=(url||localStorage.getItem('netguard_ollama_url')||'http://127.0.0.1:11434').trim().replace(/\/+$/,'');
 let response:Response;
 try{
  response=await fetch(base+'/api/tags',{method:'GET',cache:'no-store'});
 }catch{
  throw new Error('Could not reach Ollama. Start Ollama and allow this NetGuard site in OLLAMA_ORIGINS.');
 }
 if(!response.ok)throw new Error('Ollama returned HTTP '+response.status+'.');
 const data=await response.json();
 const models=(Array.isArray(data?.models)?data.models:[])
  .map((item:any)=>String(item?.model||item?.name||''))
  .filter(Boolean);
 const model='llama3.2:3b';
 const ok=models.some((name:string)=>name===model||name.startsWith('llama3.2:3b'));
 return {ok,model,models};
}

async function runClientLocalOllama(payload:any):Promise<string>{
 const base=(localStorage.getItem('netguard_ollama_url')||'http://127.0.0.1:11434').replace(/\/+$/,'');
 let response:Response;
 try{
  response=await fetch(base+'/api/chat',{
   method:'POST',
   headers:{'Content-Type':'application/json'},
   body:JSON.stringify({
    model:payload.model,
    stream:false,
    messages:[
     {role:'system',content:payload.system_prompt},
     {role:'user',content:payload.user_prompt}
    ],
    options:{temperature:0.2}
   })
  });
 }catch{
  throw new Error('Local Llama could not reach Ollama on this device. Start Ollama, allow the NetGuard origin, and verify the Local Ollama URL in Settings.');
 }
 if(!response.ok)throw new Error('Local Ollama returned HTTP '+response.status+'. Check that the configured model is installed.');
 const data=await response.json();
 const content=data?.message?.content;
 if(typeof content!=='string'||!content.trim())throw new Error('Local Ollama returned an empty explanation.');
 return content;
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
  create:(configuration_ids:number[],ai_mode:AIMode)=>request<ScanBatch>('/api/scan-batches',{method:'POST',body:JSON.stringify({configuration_ids,ai_mode})}),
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
  ),dashboard:()=>request<Dashboard>('/api/scans/dashboard'),create:(configuration_id:number,ai_mode:AIMode)=>request<Scan>(
  `/api/scans?configuration_id=${configuration_id}&ai_mode=${encodeURIComponent(ai_mode)}`,
  {
    method:'POST'
  }
),get:(id:number)=>request<Scan>(`/api/scans/${id}`),findings:(id:number)=>request<{scan_id:number;total_findings:number;findings:Finding[]}>(`/api/scans/${id}/findings`),report:(id:number)=>request<Report>(`/api/scans/${id}/report`),
reportPdf:async(id:number)=>{
 const res=await fetch(`${BASE}/api/scans/${id}/report.pdf`,{credentials:'include',cache:'no-store'});
 if(!res.ok) throw new Error('Unable to generate PDF report.');
 return res.blob();
},ai:(id:number)=>request<AIResult>(`/api/scans/${id}/ai`),findingAI:async(scan:number,finding:number)=>{
  const initial=await request<any>(`/api/scans/${scan}/findings/${finding}/ai`);
  if(initial?.requires_local_ollama&&initial?.local_ollama){
    const content=await runClientLocalOllama(initial.local_ollama);
    return request<FindingAIResult>(
      `/api/scans/${scan}/findings/${finding}/ai/local-result`,
      {method:'POST',body:JSON.stringify({content})}
    );
  }
  return initial as FindingAIResult;
},updateFinding:(scan:number,finding:number,status:FindingStatus)=>request(`/api/scans/${scan}/findings/${finding}?status=${encodeURIComponent(status)}`,{method:'PATCH'})},
 simulator:{run:(id:number,simulated_config:string)=>request<Simulation>(`/api/simulator/${id}`,{method:'POST',body:JSON.stringify({simulated_config})})}
};
export function errorMessage(e:unknown){return e instanceof Error?e.message:'Something went wrong. Please try again.'}
