import {useEffect,useRef,useState} from 'react';
import {BrowserRouter,useNavigate,useLocation,useParams,Routes,Route,NavLink,Navigate} from 'react-router-dom';
import {ShieldCheck,LayoutDashboard,UploadCloud,Search,FileText,History,FlaskConical,Brain,Settings,LifeBuoy,UserCircle,LogOut,Menu, X,ArrowUpRight,AlertTriangle,CheckCircle2,ChevronDown,Download,RefreshCw,Eye,EyeOff,GitCompareArrows,SlidersHorizontal,Pencil,
Trash2} from 'lucide-react';
import {api,AIMode,NewAIMode,Configuration,Dashboard,Finding,FindingStatus,Report,PolicyEvaluation,Scan,ScanBatch,FindingAIResult,Simulation,errorMessage,type User} from './lib/api';
import './styles.css';


const fmt=(v?:string|number)=>v===undefined||v===null?'—':typeof v==='number'?v.toLocaleString():new Date(v).toLocaleString([], {dateStyle:'medium',timeStyle:'short'});
const displayAiMode=(v?:string)=>v==='Local Llama'?'Llama 3.2':v||'—';
async function withMinDelay<T>(promise:Promise<T>,minimumMs=700):Promise<T>{const [result]=await Promise.all([promise,new Promise<void>(resolve=>window.setTimeout(resolve,minimumMs))]);return result}
function readSessionState<T>(key:string):T|undefined{try{const raw=sessionStorage.getItem(key);return raw?JSON.parse(raw) as T:undefined}catch{return undefined}}
function writeSessionState(key:string,value:unknown){try{sessionStorage.setItem(key,JSON.stringify(value))}catch{}}
function clearSessionState(key:string){try{sessionStorage.removeItem(key)}catch{}}
 type Theme="dark"|"light"|"system"; function applyTheme(theme:Theme){const resolved=theme==="system"?(window.matchMedia("(prefers-color-scheme: light)").matches?"light":"dark"):theme;document.documentElement.dataset.theme=resolved;document.documentElement.dataset.themePreference=theme}
function Badge({children,tone='neutral'}:{children:React.ReactNode;tone?:string}){return <span className={`badge ${tone.toLowerCase().replace(/ /g,'-')}`}>{children}</span>}
function Score({label,value,accent}:{label:string;value?:number;accent:string}){return <div className="score"><div className="score-ring" style={{'--score':`${value??0}%`,'--accent':accent} as React.CSSProperties}><strong>{value??'—'}</strong><span>/100</span></div><div><b>{label}</b><small>Backend verified metric</small></div></div>}
function Empty({title,body='Nothing to show here yet.'}:{title:string;body?:string}){return <div className="empty"><ShieldCheck size={28}/><h3>{title}</h3><p>{body}</p></div>}
function ErrorBox({message}:{message:string}){return <div className="error"><AlertTriangle size={18}/>{message}</div>}
function Shell({user,onLogout,children}:{user:User;onLogout:()=>Promise<void>;children:React.ReactNode}){const [open,setOpen]=useState(false);const [accountOpen,setAccountOpen]=useState(false);const [logoutOpen,setLogoutOpen]=useState(false);const [logoutError,setLogoutError]=useState('');const accountRef=useRef<HTMLDivElement>(null);const nav=useNavigate();const location=useLocation();const initials=user.full_name.split(' ').map(x=>x[0]).slice(0,2).join('').toUpperCase();useEffect(()=>{const close=(e:MouseEvent)=>{if(accountRef.current&&!accountRef.current.contains(e.target as Node))setAccountOpen(false)};const esc=(e:KeyboardEvent)=>{if(e.key==='Escape'){setAccountOpen(false);setLogoutOpen(false)}};document.addEventListener('mousedown',close);document.addEventListener('keydown',esc);return()=>{document.removeEventListener('mousedown',close);document.removeEventListener('keydown',esc)}},[]);const navItems=[['MAIN','/dashboard','Dashboard',LayoutDashboard],['','/upload','Upload Configuration',UploadCloud],['','/findings','Findings',Search],['','/reports','Reports',FileText],['','/history','History',History],
['','/policies','Policy Studio',SlidersHorizontal]
,['SECURITY INTELLIGENCE','/compare','Scan Comparison',GitCompareArrows],
['','/simulator','Configuration Simulator',FlaskConical],
['','/ai','NetGuard AI',Brain],['ACCOUNT','/settings','Settings',Settings],['','/help','Help & Support',LifeBuoy],['','/profile','Profile',UserCircle]] as const;async function confirmLogout(){try{setLogoutError('');await onLogout();setLogoutOpen(false)}catch(e){setLogoutError(errorMessage(e))}}return <div className="app"><aside className={open?'open':''}><NavLink className="brand" to="/dashboard" aria-label="Go to dashboard"><div className="brand-mark"><ShieldCheck/></div><div><b>NETGUARD</b><small>SECURITY CONSOLE</small></div></NavLink><button className="icon-btn mobile-only" onClick={()=>setOpen(false)} aria-label="Close navigation"><X/></button><nav>{navItems.map(([group,to,label,Icon])=><div key={to}>{group&&<div className="nav-label">{group}</div>}<NavLink onClick={()=>setOpen(false)} className={({isActive})=>isActive?'active':''} to={to}><Icon size={17}/>{label}</NavLink></div>)}</nav><button className="logout" onClick={()=>setLogoutOpen(true)}><LogOut size={17}/>Log out</button></aside><main><header><button className="icon-btn mobile-only" onClick={()=>setOpen(true)} aria-label="Open navigation"><Menu/></button><div><span className="eyebrow">SECURITY OPERATIONS</span><h2>{location.pathname.includes('dashboard')?'Overview':'NetGuard Console'}</h2></div><div className="account-wrap" ref={accountRef}><button className="account-button" aria-expanded={accountOpen} aria-haspopup="menu" onClick={()=>setAccountOpen(x=>!x)}><span className="avatar">{initials}</span><span className="account-name">{user.full_name}</span><ChevronDown size={14} className={accountOpen?'rotate':''}/></button>{accountOpen&&<div className="account-menu" role="menu"><div className="account-menu-head"><b>{user.full_name}</b><small>{user.email}</small></div><NavLink to="/profile" onClick={()=>setAccountOpen(false)} role="menuitem"><UserCircle size={16}/>Profile</NavLink><NavLink to="/settings" onClick={()=>setAccountOpen(false)} role="menuitem"><Settings size={16}/>Settings</NavLink><NavLink to="/help" onClick={()=>setAccountOpen(false)} role="menuitem"><LifeBuoy size={16}/>Help & Support</NavLink><button onClick={()=>{setAccountOpen(false);setLogoutOpen(true)}} role="menuitem"><LogOut size={16}/>Log out</button></div>}</div></header><div className="content">{children}</div></main>{logoutOpen&&<div className="modal-backdrop" role="presentation" onMouseDown={e=>{if(e.target===e.currentTarget){setLogoutOpen(false);setLogoutError('')}}}><div className="modal" role="dialog" aria-modal="true" aria-labelledby="logout-title"><div className="modal-icon"><LogOut/></div><h2 id="logout-title">Log out of NetGuard?</h2><p>You will need to sign in again to access your account.</p>{logoutError&&<ErrorBox message={logoutError}/>}<div className="modal-actions"><button className="secondary" onClick={()=>setLogoutOpen(false)}>Cancel</button><button className="danger" onClick={confirmLogout}>Log out</button></div></div></div>}</div>}
function Auth({
  mode,
  onAuthenticated
}: {
  mode: 'login' | 'register';
  onAuthenticated?: (user: User) => void;
}) {
  const nav = useNavigate();

  const [form, setForm] = useState({
    full_name: '',
    email: '',
    password: ''
  });

  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');

  async function submit(e: React.FormEvent) {
    e.preventDefault();

    setBusy(true);
    setErr('');

    try {
      if (mode === 'login') {
        await api.auth.login({
          email: form.email,
          password: form.password
        });

        const currentUser = await api.auth.me();

        onAuthenticated?.(currentUser);

        nav('/dashboard');
      } else {
        await api.auth.register(form);
        nav('/login');
      }
    } catch (e) {
      setErr(errorMessage(e));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="auth-page">
      <div className="auth-art">
        <div className="brand">
          <div className="brand-mark">
            <ShieldCheck />
          </div>

          <div>
            <b>NETGUARD</b>
            <small>SECURITY CONSOLE</small>
          </div>
        </div>

        <div>
          <span className="eyebrow">CONFIGURATION SECURITY</span>

          <h1>
            See the signal.
            <br />
            <em>Secure the network.</em>
          </h1>

          <p>
            Evidence-led configuration assurance for modern infrastructure
            teams.
          </p>
        </div>

        <div className="auth-quote">
          “NetGuard detected this finding”
          <small>— the source of truth stays deterministic.</small>
        </div>
      </div>

      <div className="auth-form">
        <div className="auth-card">
          <span className="eyebrow">
            {mode === 'login' ? 'WELCOME BACK' : 'NEW OPERATOR'}
          </span>

          <h1>
            {mode === 'login'
              ? 'Sign in to NetGuard'
              : 'Create your account'}
          </h1>

          <p className="muted">
            {mode === 'login'
              ? 'Access your security operations workspace.'
              : 'Start reviewing configuration risk with evidence.'}
          </p>

          {err && <ErrorBox message={err} />}

          <form onSubmit={submit}>
            {mode === 'register' && (
              <label>
                Full name
                <input
                  required
                  value={form.full_name}
                  onChange={(e) =>
                    setForm({
                      ...form,
                      full_name: e.target.value
                    })
                  }
                  placeholder="Alex Morgan"
                />
              </label>
            )}

            <label>
              Email address
              <input
                required
                type="email"
                value={form.email}
                onChange={(e) =>
                  setForm({
                    ...form,
                    email: e.target.value
                  })
                }
                placeholder="you@company.com"
              />
            </label>

            <label>
              Password
              <input
                required
                minLength={8}
                type="password"
                value={form.password}
                onChange={(e) =>
                  setForm({
                    ...form,
                    password: e.target.value
                  })
                }
                placeholder="••••••••"
              />
            </label>

            <button className="primary full" disabled={busy}>
              {busy
                ? 'Authenticating…'
                : mode === 'login'
                  ? 'Enter console'
                  : 'Create account'}
            </button>
          </form>

          <p className="switch">
            {mode === 'login'
              ? "Don't have an account? "
              : 'Already registered? '}

            <button
              onClick={() =>
                nav(mode === 'login' ? '/register' : '/login')
              }
            >
              {mode === 'login' ? 'Create one' : 'Sign in'}
            </button>
          </p>
        </div>
      </div>
    </div>
  );
}
function PageTitle({eyebrow,title,body,action}:{eyebrow?:string;title:string;body?:string;action?:React.ReactNode}){return <div className="page-title"><div>{eyebrow&&<span className="eyebrow">{eyebrow}</span>}<h1>{title}</h1>{body&&<p>{body}</p>}</div>{action}</div>}
function DashboardPage(){
  const [data,setData]=useState<Dashboard>();
  const [err,setErr]=useState('');
  const [loading,setLoading]=useState(true);

  async function loadDashboard(){
    setLoading(true);setErr('');
    try{setData(await api.scans.dashboard())}
    catch(e){setData(undefined);setErr(errorMessage(e))}
    finally{setLoading(false)}
  }

  useEffect(()=>{
    let cancelled=false;
    const run=async()=>{
      try{const value=await api.scans.dashboard();if(!cancelled){setData(value);setErr('');setLoading(false)}}
      catch{await new Promise(resolve=>window.setTimeout(resolve,900));if(cancelled)return;try{setData(await api.scans.dashboard());setErr('')}catch(e){setData(undefined);setErr(errorMessage(e))}finally{setLoading(false)}}
    };
    void run();
    return()=>{cancelled=true};
  },[]);

  const latest=data?.latest_scan;

  return <>
    <PageTitle
      eyebrow="COMMAND CENTER"
      title="Operational overview"
      body="Current view of your configuration security posture."
      action={<NavLink className="primary" to="/upload"><UploadCloud size={17}/>New security scan</NavLink>}
    />

    {err&&<div className="panel"><ErrorBox message={err}/><button className="secondary" onClick={()=>void loadDashboard()}><RefreshCw size={14}/>Retry dashboard</button></div>}

    {loading&&!err
      ? <div className="loading operation-loading"><RefreshCw className="spin"/><div><b>Loading security posture</b><span>Preparing your latest verified metrics…</span></div></div>
      : data ? <>
        <div className="metric-grid dashboard-metrics">
          <div className="metric dashboard-metric">
            <div className="metric-top"><small>TOTAL SCANS</small><div className="metric-icon"><LayoutDashboard size={15}/></div></div>
            <strong>{data.total_scans}</strong>
            <span><ArrowUpRight/>Completed security analyses</span>
          </div>

          <div className="metric dashboard-metric">
            <div className="metric-top"><small>TOTAL FINDINGS</small><div className="metric-icon blue"><Search size={15}/></div></div>
            <strong>{data.total_findings}</strong>
            <span>Across all completed scans</span>
          </div>

          <div className="metric dashboard-metric high-metric">
            <div className="metric-top"><small>HIGH SEVERITY</small><div className="metric-icon danger"><AlertTriangle size={15}/></div></div>
            <strong className="red">{data.high_findings}</strong>
            <span className="warning">Prioritize remediation</span>
          </div>

          <div className="metric dashboard-metric">
            <div className="metric-top"><small>LATEST SCAN</small><div className="metric-icon success"><CheckCircle2 size={15}/></div></div>
            <strong className={latest?.status==='Completed'?'green status-value':'status-value'}>{latest?.status||'—'}</strong>
            <span>{latest?fmt(latest.completed_at):'No completed scans'}</span>
          </div>
        </div>

        <section className="panel hero-panel dashboard-hero">
          <div className="dashboard-hero-copy">
            <div className="dashboard-hero-kicker">
              <span className="eyebrow">LATEST SECURITY SCAN</span>
              {latest&&<Badge tone="green">{latest.status}</Badge>}
            </div>

            <h2>{latest?`Scan #${latest.scan_number}`:'Your first scan is one upload away'}</h2>

            <p>{latest
              ? 'Review deterministic findings, inspect evidence, and continue remediation from the latest completed analysis.'
              : 'Upload a .cfg, .conf, or .txt configuration file to begin deterministic security analysis.'}</p>

            {latest&&<div className="dashboard-scan-meta">
              <span>FINDINGS<b>{latest.total_findings??0}</b></span>
              <span>HIGH<b className="red">{latest.high_findings??0}</b></span>
              <span>ENGINE<b>Deterministic</b></span>
            </div>}

            <NavLink className="dashboard-open-scan" to={latest?`/scans/${latest.scan_id}`:'/upload'}>
              {latest?'Open scan details':'Start first scan'} <ArrowUpRight size={15}/>
            </NavLink>
          </div>

          <div className="dashboard-score-zone">
            <div className="score-zone-label"><span>SECURITY POSTURE</span><small>Backend verified metrics</small></div>
            <div className="score-row">
              <Score label="Security score" value={latest?.risk_score} accent="#63d8a4"/>
              <Score label="Compliance" value={latest?.compliance_score} accent="#62a7ff"/>
            </div>
          </div>
        </section>

        {data.enterprise&&<section className="panel dashboard-enterprise">
          <div className="section-heading">
            <div><span className="eyebrow">ENTERPRISE AUDITS</span><h2>Batch operations</h2></div>
            <NavLink className="secondary" to="/history">Open batch history</NavLink>
          </div>
          <div className="metric-grid">
            <div className="metric"><small>TOTAL BATCHES</small><strong>{data.enterprise.total_batches}</strong><span>Persistent enterprise audits</span></div>
            <div className="metric"><small>ACTIVE BATCHES</small><strong>{data.enterprise.active_batches}</strong><span>{data.enterprise.active_batches?'Processing continues in background':'No queued or running batches'}</span></div>
            <div className="metric"><small>DEVICES QUEUED</small><strong>{data.enterprise.total_devices_queued}</strong><span>Across all enterprise batches</span></div>
            <div className="metric"><small>AVERAGE SECURITY</small><strong>{data.average_security_score??'—'}</strong><span>Across scored device scans</span></div>
          </div>
          {data.enterprise.latest_batch&&<div className="operation-progress">
            <div><b>Latest batch #{data.enterprise.latest_batch.batch_id} · {data.enterprise.latest_batch.status}</b><small>{data.enterprise.latest_batch.completed_items??0} completed · {data.enterprise.latest_batch.failed_items??0} failed · {data.enterprise.latest_batch.total_items} total</small></div>
            <NavLink className="secondary" to="/history">View results</NavLink>
          </div>}
        </section>}

        <div className="dashboard-principle-heading">
          <div>
            <span className="eyebrow">NETGUARD PRINCIPLE</span>
            <h2>Rules determine.<span> AI explains.</span></h2>
          </div>
          <p>Detection stays deterministic while AI provides context only after evidence exists.</p>
        </div>

        <div className="principles dashboard-principles">
          <div><ShieldCheck/><b>Deterministic detection</b><p>Compliance rules determine findings, severity, evidence, and security scores.</p></div>
          <div><Search/><b>Evidence-led review</b><p>Every finding connects directly to configuration evidence and a security control.</p></div>
          <div><Brain/><b>Explainable intelligence</b><p>AI explains detected issues and remediation after the deterministic engine finishes.</p></div>
        </div>
      </> : null}
  </>;
}
function UploadPage(){
  const workspaceKey='netguard.upload.workspace.v3';
  const restored=readSessionState<any>(workspaceKey);
  const [files,setFiles]=useState<File[]>([]);
  const [drag,setDrag]=useState(false);
  const [result,setResult]=useState<any>(restored?.result);
  const [batch,setBatch]=useState<ScanBatch|undefined>(restored?.batch);
  const [mode,setMode]=useState<NewAIMode>(restored?.mode==='Llama 3.2'||restored?.mode==='None'||restored?.mode==='NVIDIA NIM'?restored.mode:'NVIDIA NIM');
  const [phase,setPhase]=useState<'idle'|'uploading'|'scanning'>('idle');
  const [err,setErr]=useState('');
  const [providerStatus,setProviderStatus]=useState<any>();
  const nav=useNavigate();

  useEffect(()=>{
    api.aiProviders().then(status=>{
      setProviderStatus(status);
      if(mode==='Llama 3.2' && status?.llama_3_2?.available===false)setMode('None');
    }).catch(()=>setProviderStatus(undefined));

    const onQuota=(event:Event)=>{
      const detail=(event as CustomEvent).detail||{};
      setProviderStatus((current:any)=>({
        ...(current||{}),
        llama_3_2:{
          ...(current?.llama_3_2||{}),
          configured:true,
          available:false,
          quota_exhausted:true,
          disabled_until:detail.disabled_until||null,
          detail:detail.message||'Daily Cloudflare Workers AI quota is exhausted.'
        }
      }));
      setMode(current=>current==='Llama 3.2'?'None':current);
      setErr(detail.message||'Llama 3.2 is disabled until the daily Cloudflare quota resets.');
    };
    window.addEventListener('netguard:llama-quota',onQuota as EventListener);

    if(!restored?.batch){
      api.scanBatches.list().then(rows=>{
        const active=rows.find(item=>item.status==='Queued'||item.status==='Running');
        if(active)setBatch(active);
      }).catch(()=>{});
    }

    return()=>window.removeEventListener('netguard:llama-quota',onQuota as EventListener);
  },[]);

  useEffect(()=>{
    writeSessionState(workspaceKey,{result,batch,mode});
  },[result,batch,mode]);

  useEffect(()=>{
    if(!batch||!['Queued','Running'].includes(batch.status))return;
    let cancelled=false;
    const poll=async()=>{
      try{
        const current=await api.scanBatches.get(batch.batch_id);
        if(!cancelled)setBatch(current);
      }catch{}
    };
    void poll();
    const timer=window.setInterval(()=>void poll(),3000);
    return()=>{cancelled=true;window.clearInterval(timer)};
  },[batch?.batch_id,batch?.status]);

  function resetWorkspace(){
    setFiles([]);
    setResult(undefined);
    setBatch(undefined);
    setErr('');
    clearSessionState(workspaceKey);
  }

  function chooseMany(input:FileList|File[]){
    const selected=Array.from(input);
    if(!selected.length)return;
    if(selected.length>500){setErr('A bulk upload can contain at most 500 configuration files.');return}
    const invalid=selected.find(f=>!['.txt','.cfg','.conf'].some(x=>f.name.toLowerCase().endsWith(x)));
    if(invalid){setErr(invalid.name+': use a .txt, .cfg, or .conf file.');return}
    const oversized=selected.length===1
      ? selected.find(f=>f.size>100*1024*1024)
      : selected.find(f=>f.size>5*1024*1024);
    if(oversized){setErr(selected.length===1?oversized.name+': single bundle file is larger than the 100 MB limit.':oversized.name+': file is larger than the 5 MB per-file limit.');return}
    const total=selected.reduce((sum,f)=>sum+f.size,0);
    if(total>100*1024*1024){setErr('The selected batch is larger than the 100 MB total limit.');return}
    setErr('');
    setResult(undefined);
    setFiles(selected);
  }

  async function upload(){
    if(!files.length)return;
    setPhase('uploading');
    setErr('');
    try{
      if(files.length===1){
        const data=await withMinDelay(api.configurations.upload(files[0]),650);
        if(data.bundle_detected && data.configurations && data.configurations.length>1){
          setResult({kind:'bulk',data:{
            uploaded:data.bundle_size||data.configurations.length,
            total_bytes:data.configurations.reduce((sum,item)=>sum+(item.file_size||0),0),
            configurations:data.configurations,
            source:'bundle'
          }});
        }else{
          setResult({kind:'single',data});
        }
      }else{
        const data=await withMinDelay(api.configurations.bulkUpload(files),650);
        setResult({kind:'bulk',data});
      }
    }catch(e){setErr(errorMessage(e))}
    finally{setPhase('idle')}
  }

  async function resumeBatch(){
    if(!batch)return;
    setErr('');
    try{
      await api.scanBatches.resume(batch.batch_id);
      setBatch(await api.scanBatches.get(batch.batch_id));
    }catch(e){setErr(errorMessage(e))}
  }

  async function scan(){
    if(!result)return;
    setPhase('scanning');
    setErr('');
    try{
      if(result.kind==='single'){
        const s=await withMinDelay(api.scans.create(result.data.configuration_id,mode),700);
        setPhase('idle');
        nav('/scans/'+s.scan_id);
        return;
      }

      const ids=(result.data.configurations||[]).map((item:any)=>item.configuration_id).filter(Boolean);
      const current=await api.scanBatches.create(ids,mode);
      setBatch(current);
      setPhase('idle');
    }catch(e){
      setErr(errorMessage(e));
      setPhase('idle');
    }
  }

  const busy=phase!=='idle';
  const totalBytes=files.reduce((sum,f)=>sum+f.size,0);
  const bulk=result?.kind==='bulk'?result.data:undefined;
  const single=result?.kind==='single'?result.data:undefined;
  const vendorSummary=bulk?Array.from(new Set((bulk.configurations||[]).map((item:any)=>item.detected_vendor||'Unknown'))).join(', '):'';
  const activeBatch=batch&&['Queued','Running'].includes(batch.status);

  return <>
    <PageTitle eyebrow="INGEST CONFIGURATION" title="Upload configurations" body="Validate one configuration or a batch of up to 500 files, then run deterministic security checks."/>

    {batch&&<div className="panel operation-progress" role="status">
      <div className={activeBatch?'operation-progress-bar':''}>{activeBatch&&<span/>}</div>
      <div><b>Enterprise batch #{batch.batch_id} · {batch.status}</b><small>{batch.completed_items||0} completed · {batch.failed_items||0} failed · {batch.total_items} total</small></div>
      <div className="toolbar">
        <button className="secondary" onClick={()=>nav('/history')}>Open history</button>
        {activeBatch&&<button className="secondary" onClick={()=>void resumeBatch()}><RefreshCw size={14}/>Resume processing</button>}
        {!activeBatch&&<button className="secondary" onClick={resetWorkspace}>Start new workspace</button>}
      </div>
    </div>}

    <div className="upload-layout">
      <div className="panel upload-panel">
        <div className={'dropzone '+(drag?'drag ':'')+(files.length?'has-file':'')}
          onDragOver={e=>{e.preventDefault();setDrag(true)}}
          onDragLeave={()=>setDrag(false)}
          onDrop={e=>{e.preventDefault();setDrag(false);chooseMany(e.dataTransfer.files)}}>
          {files.length?<CheckCircle2 size={36}/>:<UploadCloud size={36}/>}
          <span className="eyebrow">{files.length?'CONFIGURATIONS READY':'STEP 1 · CONFIGURATION'}</span>
          <h3>{files.length===1?files[0].name:files.length>1?files.length+' configuration files selected':result?'Uploaded workspace restored':'Drop configuration files here'}</h3>
          <p>{files.length?(totalBytes/1024).toFixed(1)+' KB total · ready for encrypted upload':result?'Your validated upload state was restored after navigation.':'TXT, CFG, or CONF · up to 500 files, or one multi-device bundle up to 100 MB'}</p>
          {!files.length&&!result&&<small className="provider-note">For arbitrary multi-device exports, separate devices with: ===== NETGUARD DEVICE: device-name =====</small>}
          <label className="secondary">{files.length?'Choose different files':'Browse files'}<input type="file" multiple accept=".txt,.cfg,.conf" hidden onChange={e=>e.target.files&&chooseMany(e.target.files)}/></label>
        </div>
        {err&&<ErrorBox message={err}/>}
        {!result&&files.length>0&&<button className="primary full" onClick={upload} disabled={busy}>
          {phase==='uploading'?<><RefreshCw className="spin" size={16}/>Encrypting & validating…</>:'Validate & upload '+(files.length>1?files.length+' configurations':'configuration')}
        </button>}
      </div>

      <div className={'panel result-panel '+(!result?'result-panel-pending':'')}>
        {!result?<div className="upload-awaiting"><ShieldCheck size={30}/><span className="eyebrow">STEP 2 · SECURITY SCAN</span><h2>{activeBatch?'Batch is running in the background':'Waiting for validated configuration data'}</h2><p>{activeBatch?'You can leave this page. NetGuard will restore this batch when you return.':'Vendor detection and scan controls will appear after upload verification.'}</p></div>:<>
          <div className="success-line"><CheckCircle2/>{bulk?(bulk.source==='bundle'?bulk.uploaded+' device configurations detected in one file':bulk.uploaded+' configurations verified'):'Configuration verified'}</div>
          <h2>{bulk?(bulk.source==='bundle'?'Multi-device bundle ready':'Enterprise batch ready'):single.filename}</h2>
          <div className="metadata">
            {bulk?<>
              <span>FILES<strong>{bulk.uploaded}</strong></span>
              <span>TOTAL SIZE<strong>{(bulk.total_bytes/1024/1024).toFixed(2)} MB</strong></span>
              <span>VENDORS<strong>{vendorSummary||'Unknown'}</strong></span>
              <span>PROCESSING<strong>Persistent background batch</strong></span>
            </>:<>
              <span>SIZE<strong>{(single.file_size/1024).toFixed(1)} KB</strong></span>
              <span>VENDOR<strong>{single.detected_vendor||'Unknown'}</strong></span>
              <span>CONFIGURATION ID<strong>#{single.configuration_id}</strong></span>
              <span>SHA-256<strong className="hash">{single.file_hash}</strong></span>
            </>}
          </div>
          <div className="provider">
            <span className="eyebrow">STEP 2 · EXPLANATION PROVIDER</span>
            <p className="provider-note">Findings are determined by NetGuard rules. AI is used only to explain detected evidence.</p>
            {(['NVIDIA NIM','Llama 3.2','None'] as NewAIMode[]).map(x=>{
              const unavailable=x==='Llama 3.2' && providerStatus?.llama_3_2?.available===false;
              return <button className={mode===x?'selected':''} key={x} onClick={()=>!unavailable&&setMode(x)} disabled={busy||unavailable||Boolean(activeBatch)}><span className="radio"/>{x}{x==='NVIDIA NIM'&&<Badge tone="green">Recommended</Badge>}{unavailable&&<Badge tone="neutral">{providerStatus?.llama_3_2?.quota_exhausted?'Daily quota used':'Unavailable'}</Badge>}</button>
            })}
          </div>
          <button className="primary full scan-button" onClick={scan} disabled={busy||Boolean(activeBatch)}>
            {phase==='scanning'?<><RefreshCw className="spin" size={16}/>Starting persistent scan…</>:activeBatch?<>Batch #{batch?.batch_id} is already running</>:<>Start {bulk?bulk.uploaded+'-configuration batch scan':'security scan'}<ArrowUpRight size={17}/></>}
          </button>
        </>}
      </div>
    </div>
  </>;
}
function Findings({
  scanId,
  findings
}: {
  scanId: number;
  findings: Finding[];
}) {
  const [open, setOpen] = useState<number>();
  const [items, setItems] = useState<Finding[]>(findings);
  const [updating, setUpdating] = useState<number | null>(null);
  const [err, setErr] = useState('');

  useEffect(() => {
    setItems(findings);
  }, [findings]);

  async function handleStatusChange(
    finding: Finding,
    status: FindingStatus
  ) {
    setUpdating(finding.finding_id);
    setErr('');

    try {
      await api.scans.updateFinding(
        scanId,
        finding.finding_id,
        status
      );

      setItems((current) =>
  current.map((item) =>
    item.finding_id === finding.finding_id
      ? { ...item, status }
      : item
  )
);
    } catch (e) {
      setErr(errorMessage(e));
    } finally {
      setUpdating(null);
    }
  }

  return (
    <div className="findings">
      {err && <ErrorBox message={err} />}

      {items.map((f) => (
        <article
          className={`finding severity-${f.severity.toLowerCase()}`}
          key={f.finding_id}
        >
          <div
            className="finding-head"
            onClick={() =>
              setOpen(
                open === f.finding_id
                  ? undefined
                  : f.finding_id
              )
            }
          >
            <div className="finding-id">
              <Badge tone={f.severity}>
                {f.severity}
              </Badge>

              <div>
                <b>{f.title}</b>
                <small>
                  {f.rule_id} · {f.category || 'Compliance control'}
                </small>
              </div>
            </div>

            <div className="finding-actions">
              <select
                value={f.status}
                disabled={
                  updating === f.finding_id
                }
                onClick={(e) =>
                  e.stopPropagation()
                }
                onChange={(e) => {
                  e.stopPropagation();

                  handleStatusChange(
                    f,
                    e.target.value as FindingStatus
                  );
                }}
              >
                <option value="Open">
                  Open
                </option>

                <option value="In Progress">
                  In Progress
                </option>

                <option value="Resolved">
                  Resolved
                </option>
              </select>

              <ChevronDown
                className={
                  open === f.finding_id
                    ? 'rotate'
                    : ''
                }
              />
            </div>
          </div>

          {open === f.finding_id && (
            <div className="finding-body">
              <div>
                <span>WHAT IS WRONG</span>
                <p>
                  {f.description ||
                    'The rule was not satisfied by the configuration.'}
                </p>
              </div>

              <div>
                <span>EVIDENCE</span>
                <pre>
                  {f.evidence ||
                    'No evidence supplied.'}
                </pre>
              </div>

              <div>
                <span>HOW TO FIX</span>
                <p>
                  {f.remediation ||
                    'Review the associated control and apply the recommended remediation.'}
                </p>
              </div>

              <div className="finding-meta">
                <span>
                  FRAMEWORK{' '}
                  <b>{f.framework || '—'}</b>
                </span>

                <span>
                  CONTROL{' '}
                  <b>{f.control || '—'}</b>
                </span>
              </div>
            </div>
          )}
        </article>
      ))}
    </div>
  );
}
function ScanPage() {
  const { scanId } = useParams();
  const id = Number(scanId);

  const [scan, setScan] = useState<Scan>();
  const [findings, setFindings] = useState<Finding[]>([]);
  const [err, setErr] = useState('');

  useEffect(() => {
    Promise.all([
      api.scans.get(id),
      api.scans.findings(id)
    ])
      .then(([s, f]) => {
        setScan(s);
        setFindings(f.findings);
      })
      .catch((e) => setErr(errorMessage(e)));
  }, [id]);

  return (
    <>
      {err && <ErrorBox message={err} />}

      {!scan ? (
        <div className="loading operation-loading">
          <RefreshCw className="spin" />
          <div>
            <b>Loading verified scan results</b>
            <span>Preparing scores, evidence, and deterministic findings…</span>
          </div>
        </div>
      ) : (
        <>
          <PageTitle
            eyebrow={`SCAN #${scan.scan_number} · ${scan.status}`}
            title="Security results"
            body={`${scan.configuration?.vendor || 'Configuration'} · ${displayAiMode(scan.ai_mode)} explanation layer`}
            action={
              <NavLink
                className="secondary"
                to={`/scans/${id}/report`}
              >
                <FileText size={16} />
                View report
              </NavLink>
            }
          />

          <div className="metric-grid result-metrics scan-result-metrics">
            <div className="metric">
              <small>SECURITY SCORE</small>
              <strong className="green">
                {scan.risk_score ?? '—'}
              </strong>
              <span>Higher is safer</span>
            </div>

            <div className="metric">
              <small>COMPLIANCE SCORE</small>
              <strong className="green">
                {scan.compliance_score ?? '—'}
              </strong>
              <span>Higher is better</span>
            </div>

            <div className="metric">
              <small>TOTAL FINDINGS</small>
              <strong>
                {scan.total_findings ?? 0}
              </strong>
              <span>{displayAiMode(scan.ai_mode)} selected</span>
            </div>

            <div className="metric">
              <small>SEVERITY MIX</small>
              <strong>
                {scan.high_findings ?? 0}
                <small> high</small>
              </strong>
              <span>
                {scan.medium_findings ?? 0} medium ·{' '}
                {scan.low_findings ?? 0} low
              </span>
            </div>
          </div>

          <div className="section-heading">
            <h2>Findings</h2>
            <span>
              {findings.length} items · expandable evidence
            </span>
          </div>

          {findings.length ? (
            <Findings
              scanId={id}
              findings={findings}
            />
          ) : (
            <Empty
              title="No compliance findings were detected for this scan."
            />
          )}
        </>
      )}
    </>
  );
}
function HistoryPage(){
  const nav = useNavigate();
  const [scans,setScans]=useState<Scan[]>([]);
  const [batches,setBatches]=useState<ScanBatch[]>([]);
  const [expandedBatch,setExpandedBatch]=useState<number|undefined>();
  const [batchDetail,setBatchDetail]=useState<ScanBatch|undefined>();
  const [batchBusy,setBatchBusy]=useState(false);
  const [err,setErr]=useState('');

  useEffect(()=>{
    Promise.all([api.scans.list(),api.scanBatches.list()])
      .then(([scanRows,batchRows])=>{setScans(scanRows);setBatches(batchRows)})
      .catch(e=>setErr(errorMessage(e)))
  },[]);

  async function toggleBatch(batch:ScanBatch){
    if(expandedBatch===batch.batch_id){
      setExpandedBatch(undefined);
      setBatchDetail(undefined);
      return;
    }
    setExpandedBatch(batch.batch_id);
    setBatchBusy(true);
    setErr('');
    try{setBatchDetail(await api.scanBatches.get(batch.batch_id))}
    catch(e){setErr(errorMessage(e));setBatchDetail(undefined)}
    finally{setBatchBusy(false)}
  }

  async function downloadBatch(batch:ScanBatch){
    try{
      const blob=await api.scanBatches.reportPdf(batch.batch_id);
      const url=URL.createObjectURL(blob);
      const a=document.createElement('a');
      a.href=url;
      a.download='netguard-batch-'+batch.batch_id+'-report.pdf';
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
    }catch(e){setErr(errorMessage(e))}
  }

  return <>
    <PageTitle eyebrow="AUDIT TRAIL" title="Scan history" body="Every completed, in-progress, and enterprise batch assessment in newest-first order."/>
    {err&&<ErrorBox message={err}/>}

    {batches.length>0&&<>
      <div className="section-heading"><div><span className="eyebrow">ENTERPRISE AUDITS</span><h2>Batch history</h2></div></div>
      <div className="panel table-wrap"><table><thead><tr><th>BATCH</th><th>STATUS</th><th>DEVICES</th><th>AI MODE</th><th>COMPLETED</th><th>ACTIONS</th></tr></thead><tbody>{batches.map(b=><tr key={b.batch_id}><td><b>Batch #{b.batch_id}</b><small>{fmt(b.created_at)}</small></td><td><Badge tone={b.status==='Completed'?'green':b.status==='Failed'?'high':'yellow'}>{b.status}</Badge></td><td>{b.completed_items??0} / {b.total_items}<small>{b.failed_items??0} failed</small></td><td>{displayAiMode(b.ai_mode)}</td><td>{fmt(b.completed_at)}</td><td><div className="toolbar"><button className="secondary" onClick={()=>void toggleBatch(b)}>{expandedBatch===b.batch_id?'Hide':'Results'}</button><button className="secondary" disabled={!['Completed','Partial','Failed'].includes(b.status)} onClick={()=>void downloadBatch(b)}><Download size={14}/>PDF</button></div></td></tr>)}</tbody></table></div>

      {expandedBatch&&<div className="panel table-wrap batch-results-panel">
        <div className="section-heading"><div><span className="eyebrow">BATCH #{expandedBatch}</span><h2>Device results</h2></div>{batchDetail?.average_security_score!==undefined&&<Badge tone="green">Avg security {batchDetail.average_security_score??'—'}</Badge>}</div>
        {batchBusy?<div className="loading"><RefreshCw className="spin"/>Loading batch results…</div>:batchDetail?.items?.length?<table><thead><tr><th>DEVICE</th><th>VENDOR</th><th>STATUS</th><th>SECURITY</th><th>COMPLIANCE</th><th>FINDINGS</th><th>SCAN</th></tr></thead><tbody>{batchDetail.items.map((item,index)=><tr key={item.configuration_id+'-'+index}><td><b>{item.device_name||item.filename||'Unnamed device'}</b><small>Config #{item.configuration_id}</small></td><td>{item.vendor||'Unknown'}</td><td><Badge tone={item.status==='Completed'?'green':item.status==='Failed'?'high':'yellow'}>{item.status}</Badge></td><td>{item.security_score??'—'}</td><td>{item.compliance_score??'—'}</td><td>{item.total_findings??'—'}<small>{item.high_findings??0} high</small></td><td>{item.scan_id?<button className="secondary" onClick={()=>nav('/scans/'+item.scan_id)}>Open</button>:'—'}</td></tr>)}</tbody></table>:<Empty title="No device results are available for this batch yet."/>}
      </div>}
    </>}

    <div className="section-heading"><div><span className="eyebrow">DEVICE AUDITS</span><h2>Individual scans</h2></div></div>
    <div className="panel table-wrap"><table><thead><tr><th>SCAN</th><th>CONFIGURATION</th><th>STATUS</th><th>SCORES</th><th>FINDINGS</th><th>COMPLETED</th></tr></thead><tbody>{scans.map(s=><tr key={s.scan_id} onClick={()=>nav('/scans/'+s.scan_id)}><td><b>#{s.scan_number}</b><small>{displayAiMode(s.ai_mode)}</small></td><td>{s.configuration?.vendor||'—'}<small>ID {s.configuration?.configuration_id||'—'}</small></td><td><Badge tone={s.status==='Completed'?'green':s.status==='Failed'?'high':'yellow'}>{s.status}</Badge></td><td>{s.risk_score??'—'} / {s.compliance_score??'—'}<small>Security / Compliance</small></td><td>{s.total_findings??0}<small>{s.high_findings??0} high</small></td><td>{fmt(s.completed_at)}</td></tr>)}</tbody></table>{!scans.length&&<Empty title="No security scans have been completed yet." body="Upload a configuration to create your first scan."/>}</div>
  </>
}
function ReportPage(){const {scanId}=useParams();const [report,setReport]=useState<Report>();const [err,setErr]=useState('');useEffect(()=>{api.scans.report(Number(scanId)).then(setReport).catch(e=>setErr(errorMessage(e)))},[scanId]);if(!report)return <>{err&&<ErrorBox message={err}/>}<div className="loading operation-loading"><RefreshCw className="spin"/><div><b>Preparing report</b><span>Assembling verified scores, severity summaries, and evidence…</span></div></div></>;return <><PageTitle eyebrow="EXECUTIVE REPORT" title={`Scan #${report.report.scan_number} report`} body={`${report.configuration?.filename||'Configuration'} · generated ${fmt(report.report.generated_at)}`} action={<button className="secondary" onClick={async()=>{try{const blob=await api.scans.reportPdf(Number(scanId));const url=URL.createObjectURL(blob);const a=document.createElement('a');a.href=url;a.download=`netguard-scan-${report.report.scan_number}-report.pdf`;document.body.appendChild(a);a.click();a.remove();URL.revokeObjectURL(url)}catch(e){setErr(errorMessage(e))}}}><Download size={16}/>Download PDF report</button>}/><div className="report-head panel"><div><Badge tone="green">{report.report.status}</Badge><h2>{report.configuration?.vendor||'Unknown vendor'}</h2><p>{report.report.ai_mode} explanation layer · Source of truth: deterministic engine</p></div><div className="score-row"><Score label="Security" value={report.scores.risk_score} accent="#ef6a5b"/><Score label="Compliance" value={report.scores.compliance_score} accent="#63d8a4"/></div></div><div className="metric-grid"><div className="metric"><small>TOTAL FINDINGS</small><strong>{report.summary.total_findings}</strong></div><div className="metric"><small>HIGH</small><strong className="red">{report.summary.high_findings}</strong></div><div className="metric"><small>MEDIUM</small><strong>{report.summary.medium_findings}</strong></div><div className="metric"><small>LOW</small><strong className="green">{report.summary.low_findings}</strong></div></div><div className="section-heading"><h2>Finding register</h2></div><Findings
  scanId={report.report.scan_id}
  findings={report.findings}
/></>}
function Configs({onSelect}:{onSelect:(c:Configuration)=>void}){const [items,setItems]=useState<Configuration[]>([]);useEffect(()=>{api.configurations.list().then(setItems).catch(()=>{})},[]);return <div className="config-list">{items.map(c=><button className="config-item" key={c.id} onClick={()=>onSelect(c)}><FileText size={18}/><span><b>{c.filename}</b><small>{c.detected_vendor||'Unknown'} · {fmt(c.created_at)}</small></span><ArrowUpRight size={15}/></button>)}{!items.length&&<Empty title="No configurations uploaded yet." body="Upload a configuration to use the simulator."/>}</div>}
function SimulatorPage(){
  const restored=readSessionState<{configId?:number;text?:string;result?:Simulation}>('netguard.simulator.workspace.v2')||{};
  const [config,setConfig]=useState<Configuration>();
  const [text,setText]=useState(restored.text||'');
  const [result,setResult]=useState<Simulation|undefined>(restored.result);
  const [busy,setBusy]=useState(false);
  const [err,setErr]=useState('');

  useEffect(()=>{
    if(restored.configId){
      api.configurations.get(restored.configId).then(setConfig).catch(()=>{});
    }
  },[]);

  useEffect(()=>{
    writeSessionState('netguard.simulator.workspace.v2',{configId:config?.id,text,result});
  },[config,text,result]);

  async function run(){
    if(!config?.id)return;
    setBusy(true);setErr('');setResult(undefined);
    try{setResult(await withMinDelay(api.simulator.run(config.id,text),850))}
    catch(e){setErr(errorMessage(e))}
    finally{setBusy(false)}
  }

  return <>
    <PageTitle eyebrow="SECURITY INTELLIGENCE" title="Configuration simulator" body="Test a proposed configuration safely. Stored configurations are never modified."/>
    <div className="sim-layout">
      <div className="panel">
        <span className="eyebrow">1 · SELECT BASELINE</span>
        <Configs onSelect={item=>{setConfig(item);setText('');setResult(undefined)}}/>
        {config&&<div className="selected-config"><CheckCircle2/> Baseline: <b>{config.filename}</b><small> Restored across navigation</small></div>}
      </div>
      <div className="panel editor-panel">
        <span className="eyebrow">2 · SIMULATE CHANGE</span>
        <textarea value={text} onChange={e=>{setText(e.target.value);setResult(undefined)}} placeholder="Paste the proposed configuration here…"/>
        <button className="primary" disabled={!config||!text||busy} onClick={run}>{busy?<><RefreshCw className="spin" size={16}/>Evaluating simulated configuration…</>:<>Run simulation<FlaskConical size={16}/></>}</button>
      </div>
    </div>
    {err&&<ErrorBox message={err}/>}
    {result&&<div className="simulation-result">
      <div className="sim-banner"><FlaskConical/><div><b>Simulation result</b><span>This is a what-if analysis. No stored configuration was changed.</span></div></div>
      <div className="metric-grid">
        <div className="metric"><small>BASELINE SECURITY</small><strong>{result.baseline.risk_score}</strong><span>Simulated: {result.simulated.risk_score}</span></div>
        <div className="metric"><small>BASELINE COMPLIANCE</small><strong>{result.baseline.compliance_score}</strong><span>Simulated: {result.simulated.compliance_score}</span></div>
        <div className="metric"><small>RESOLVED</small><strong className="green">{result.findings.resolved.length}</strong></div>
        <div className="metric"><small>NEW FINDINGS</small><strong className="red">{result.findings.new.length}</strong></div>
      </div>
      <div className="panel diff"><span className="eyebrow">CONFIGURATION DIFF</span><pre>{result.configuration_diff.unified_diff.join('\n')||'No changes detected.'}</pre></div>
    </div>}
  </>
}
function extractAISection(
  text: string,
  section: string
): string {
  const marker = `${section}:`;

  const start = text.indexOf(marker);

  if (start === -1) {
    return 'No explanation was provided for this section.';
  }

  const contentStart = start + marker.length;

  const nextSections = [
    'WHAT IS WRONG:',
    'WHY IT MATTERS:',
    'HOW TO FIX:',
    'VERIFICATION:'
  ];

  const nextPositions = nextSections
    .filter((name) => name !== marker)
    .map((name) => text.indexOf(name, contentStart))
    .filter((position) => position !== -1);

  const end =
    nextPositions.length > 0
      ? Math.min(...nextPositions)
      : text.length;

  return text
    .slice(contentStart, end)
    .trim();
}
function scansAreComparable(a?:Scan,b?:Scan){
  if(!a||!b)return false;
  const aDevice=a.configuration?.device_name?.trim().toLowerCase();
  const bDevice=b.configuration?.device_name?.trim().toLowerCase();
  if(aDevice&&bDevice)return aDevice===bDevice;
  const aConfig=a.configuration?.configuration_id;
  const bConfig=b.configuration?.configuration_id;
  return aConfig!==undefined&&bConfig!==undefined&&aConfig===bConfig;
}
function comparisonFindingKey(finding:Finding){
  const evidence=(finding.evidence||'').trim();
  return evidence?`${finding.rule_id}::${evidence}`:finding.rule_id;
}
function compareFindingOccurrences(previous:Finding[],current:Finding[]){
  const previousBuckets=new Map<string,Finding[]>();
  const currentBuckets=new Map<string,Finding[]>();
  for(const finding of previous){
    const key=comparisonFindingKey(finding);
    previousBuckets.set(key,[...(previousBuckets.get(key)||[]),finding]);
  }
  for(const finding of current){
    const key=comparisonFindingKey(finding);
    currentBuckets.set(key,[...(currentBuckets.get(key)||[]),finding]);
  }
  const newFindings:Finding[]=[];
  const resolvedFindings:Finding[]=[];
  const persistentFindings:Finding[]=[];
  const keys=new Set([...previousBuckets.keys(),...currentBuckets.keys()]);
  for(const key of keys){
    const before=previousBuckets.get(key)||[];
    const after=currentBuckets.get(key)||[];
    const common=Math.min(before.length,after.length);
    persistentFindings.push(...after.slice(0,common));
    resolvedFindings.push(...before.slice(common));
    newFindings.push(...after.slice(common));
  }
  return {newFindings,resolvedFindings,persistentFindings};
}
function ScanComparisonPage() {
  const [scans, setScans] = useState<Scan[]>([]);
  const [baseScanId, setBaseScanId] = useState<number>(()=>Number(sessionStorage.getItem('netguard.compare.base')||0));
  const [currentScanId, setCurrentScanId] = useState<number>(()=>Number(sessionStorage.getItem('netguard.compare.current')||0));

  const [baseFindings, setBaseFindings] = useState<Finding[]>([]);
  const [currentFindings, setCurrentFindings] = useState<Finding[]>([]);

  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');

  useEffect(() => {
    api.scans
      .list()
      .then((result) => {
        const completed = result.filter(
          (scan) => scan.status === 'Completed'
        );

        setScans(completed);

        if (completed[0]) {
          setCurrentScanId(current => current && completed.some(scan=>scan.scan_id===current) ? current : completed[0].scan_id);
        }

        if (completed[1]) {
          setBaseScanId(current => current && completed.some(scan=>scan.scan_id===current) ? current : completed[1].scan_id);
        }
      })
      .catch((e) =>
        setErr(errorMessage(e))
      );
  }, []);

  useEffect(()=>{if(baseScanId)sessionStorage.setItem('netguard.compare.base',String(baseScanId));if(currentScanId)sessionStorage.setItem('netguard.compare.current',String(currentScanId))},[baseScanId,currentScanId]);

  useEffect(() => {
    const baseCandidate=scans.find(scan=>scan.scan_id===baseScanId);
    const currentCandidate=scans.find(scan=>scan.scan_id===currentScanId);
    if (
      !baseScanId ||
      !currentScanId ||
      baseScanId === currentScanId ||
      !scansAreComparable(baseCandidate,currentCandidate)
    ) {
      setBaseFindings([]);
      setCurrentFindings([]);
      return;
    }

    setBusy(true);
    setErr('');

    withMinDelay(
      Promise.all([
        api.scans.findings(baseScanId),
        api.scans.findings(currentScanId)
      ]),
      700
    )
      .then(([base, current]) => {
        setBaseFindings(base.findings);
        setCurrentFindings(current.findings);
      })
      .catch((e) => {
        setBaseFindings([]);
        setCurrentFindings([]);
        setErr(errorMessage(e));
      })
      .finally(() => setBusy(false));
  }, [baseScanId, currentScanId]);

  const baseScan = scans.find(
    (scan) => scan.scan_id === baseScanId
  );

  const currentScan = scans.find(
    (scan) => scan.scan_id === currentScanId
  );

  const {newFindings,resolvedFindings,persistentFindings}=compareFindingOccurrences(
    baseFindings,
    currentFindings
  );

  const riskDelta =
    (currentScan?.risk_score ?? 0) -
    (baseScan?.risk_score ?? 0);

  const complianceDelta =
    (currentScan?.compliance_score ?? 0) -
    (baseScan?.compliance_score ?? 0);

  const signed = (value: number) =>
    `${value > 0 ? '+' : ''}${value}`;

  function FindingTable({
    title,
    findings,
    emptyText
  }: {
    title: string;
    findings: Finding[];
    emptyText: string;
  }) {
    return (
      <div className="panel table-wrap">
        <div className="section-heading">
          <div>
            <span className="eyebrow">
              SCAN DIFFERENCE
            </span>
            <h2>{title}</h2>
          </div>

          <Badge tone="neutral">
            {findings.length}
          </Badge>
        </div>

        {findings.length === 0 ? (
          <Empty title={emptyText} />
        ) : (
          <table>
            <thead>
              <tr>
                <th>RULE</th>
                <th>FINDING</th>
                <th>SEVERITY</th>
                <th>STATUS</th>
              </tr>
            </thead>

            <tbody>
              {findings.map((finding) => (
                <tr key={finding.finding_id}>
                  <td>
                    <b>{finding.rule_id}</b>
                  </td>

                  <td>
                    {finding.title}
                  </td>

                  <td>
                    <Badge tone={finding.severity}>
                      {finding.severity}
                    </Badge>
                  </td>

                  <td>
                    {finding.status}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    );
  }

  return (
    <>
      <PageTitle
        eyebrow="SECURITY INTELLIGENCE"
        title="Scan comparison"
        body="Compare two completed scans to identify new, resolved, and persistent security findings."
      />

      <div className="toolbar">
        <select
          value={baseScanId}
          onChange={(e) =>
            setBaseScanId(
              Number(e.target.value)
            )
          }
        >
          <option value={0}>
            Select previous scan
          </option>

          {scans.map((scan) => (
            <option
              key={scan.scan_id}
              value={scan.scan_id}
              disabled={
                scan.scan_id === currentScanId
              }
            >
              Previous: Scan #{scan.scan_number}
            </option>
          ))}
        </select>

        <select
          value={currentScanId}
          onChange={(e) =>
            setCurrentScanId(
              Number(e.target.value)
            )
          }
        >
          <option value={0}>
            Select current scan
          </option>

          {scans.map((scan) => (
            <option
              key={scan.scan_id}
              value={scan.scan_id}
              disabled={
                scan.scan_id === baseScanId
              }
            >
              Current: Scan #{scan.scan_number}
            </option>
          ))}
        </select>
      </div>

      {err && (
        <ErrorBox message={err} />
      )}

      {!baseScanId || !currentScanId ? (
        <Empty
          title="Select two scans to compare."
          body="Choose an earlier scan and a newer scan from your completed assessments."
        />
      ) : baseScanId === currentScanId ? (
        <ErrorBox
          message="Select two different scans."
        />
      ) : !scansAreComparable(baseScan,currentScan) ? (
        <ErrorBox
          message="Select two scans for the same device. NetGuard will not compare unrelated device configurations."
        />
      ) : busy ? (
        <div className="loading operation-loading">
          <RefreshCw className="spin" />
          <div>
            <b>Comparing deterministic results</b>
            <span>Classifying new, resolved, and persistent findings…</span>
          </div>
        </div>
      ) : (
        <>
          <div className="panel">
            <div className="section-heading">
              <div>
                <span className="eyebrow">
                  COMPARISON
                </span>

                <h2>
                  Scan #{baseScan?.scan_number}
                  {' → '}
                  Scan #{currentScan?.scan_number}
                </h2>
              </div>

              <Badge tone="green">
                Deterministic comparison
              </Badge>
            </div>

            <div className="metric-grid">
              <div className="metric">
                <small>
                  SECURITY SCORE CHANGE
                </small>

                <strong
                  className={
                    riskDelta > 0
                      ? 'green'
                      : riskDelta < 0
                        ? 'red'
                        : ''
                  }
                >
                  {signed(riskDelta)}
                </strong>

                <span>
                  {baseScan?.risk_score ?? '—'}
                  {' → '}
                  {currentScan?.risk_score ?? '—'}
                </span>
              </div>

              <div className="metric">
                <small>
                  COMPLIANCE CHANGE
                </small>

                <strong
                  className={
                    complianceDelta > 0
                      ? 'green'
                      : complianceDelta < 0
                        ? 'red'
                        : ''
                  }
                >
                  {signed(complianceDelta)}
                </strong>

                <span>
                  {baseScan?.compliance_score ?? '—'}
                  {' → '}
                  {currentScan?.compliance_score ?? '—'}
                </span>
              </div>

              <div className="metric">
                <small>
                  NEW FINDINGS
                </small>

                <strong className="red">
                  {newFindings.length}
                </strong>

                <span>
                  Introduced since previous scan
                </span>
              </div>

              <div className="metric">
                <small>
                  RESOLVED
                </small>

                <strong className="green">
                  {resolvedFindings.length}
                </strong>

                <span>
                  No longer detected
                </span>
              </div>
            </div>
          </div>

          <FindingTable
            title="New findings"
            findings={newFindings}
            emptyText="No new findings were introduced."
          />

          <FindingTable
            title="Resolved findings"
            findings={resolvedFindings}
            emptyText="No findings were resolved between these scans."
          />

          <FindingTable
            title="Persistent findings"
            findings={persistentFindings}
            emptyText="No findings persisted across both scans."
          />
        </>
      )}
    </>
  );
}
function cleanAI(text:string){return text.replace(/^#{1,6}\s*/gm,'').replace(/\*\*(.*?)\*\*/g,'$1').trim()}
type RemediationStep = {
  title: string;
  where: string;
  action: string;
  commands?: string[];
  expected?: string;
  note?: string;
};

type RemediationGuide = {
  title: string;
  caution?: string;
  steps: RemediationStep[];
};

const REMEDIATION_GUIDES: Record<string, RemediationGuide> = {
  'TELNET-001': {
    title: 'Disable Telnet management access',
    caution:
      'Do not remove Telnet until SSH access is confirmed. Otherwise you could lock yourself out of remote management.',
    steps: [
      {
        title: 'Check whether SSH is already available',
        where: 'Cisco device CLI · privileged EXEC mode',
        action:
          'Before disabling Telnet, confirm that the device already has working SSH support.',
        commands: [
          'show ip ssh'
        ],
        expected:
          'SSH should be enabled. If SSH is disabled, fix SSH-001 before continuing.'
      },
      {
        title: 'Enter global configuration mode',
        where: 'Cisco device CLI',
        action:
          'Enter privileged EXEC mode if necessary, then enter configuration mode.',
        commands: [
          'enable',
          'configure terminal'
        ],
        expected:
          'The prompt should end with (config)#.'
      },
      {
        title: 'Open the VTY configuration',
        where: 'Global configuration mode',
        action:
          'Enter the virtual terminal lines used for remote management.',
        commands: [
          'line vty 0 4'
        ],
        expected:
          'The prompt should change to (config-line)#.'
      },
      {
        title: 'Allow SSH only',
        where: 'VTY line configuration',
        action:
          'Remove Telnet from the accepted remote management transports.',
        commands: [
          'transport input ssh'
        ],
        expected:
          'The VTY lines should now accept SSH instead of Telnet.'
      },
      {
        title: 'Exit and verify',
        where: 'Privileged EXEC mode',
        action:
          'Leave configuration mode and inspect the VTY configuration.',
        commands: [
          'end',
          'show running-config | section line vty'
        ],
        expected:
          'You should see "transport input ssh" and should not see Telnet enabled on the VTY lines.'
      }
    ]
  },

  'SSH-001': {
    title: 'Enable secure SSH management',
    caution:
      'Use organization-approved usernames, secrets, domain names, and key sizes. Do not paste real credentials into NetGuard.',
    steps: [
      {
        title: 'Enter configuration mode',
        where: 'Cisco device CLI',
        action:
          'Enter privileged EXEC mode and open global configuration.',
        commands: [
          'enable',
          'configure terminal'
        ],
        expected:
          'The prompt should end with (config)#.'
      },
      {
        title: 'Confirm hostname and domain configuration',
        where: 'Global configuration mode',
        action:
          'SSH key generation requires a hostname and domain name. Configure them only if they are not already present.',
        commands: [
          'hostname <DEVICE_NAME>',
          'ip domain-name <YOUR_DOMAIN>'
        ],
        note:
          'Replace placeholders before running these commands. Do not unnecessarily change an existing production hostname.',
        expected:
          'The device should now have both a hostname and domain name.'
      },
      {
        title: 'Generate an RSA key',
        where: 'Global configuration mode',
        action:
          'Generate the RSA key pair used by SSH.',
        commands: [
          'crypto key generate rsa modulus 2048'
        ],
        expected:
          'The device should report that RSA keys were generated.'
      },
      {
        title: 'Require SSH version 2',
        where: 'Global configuration mode',
        action:
          'Configure the device to use SSH version 2.',
        commands: [
          'ip ssh version 2'
        ],
        expected:
          'SSH version 2 should become the configured SSH version.'
      },
      {
        title: 'Configure authentication',
        where: 'Global configuration mode',
        action:
          'If the device does not already use AAA, create an approved local account for SSH authentication.',
        commands: [
          'username <ADMIN_USER> privilege 15 secret <STRONG_SECRET>'
        ],
        note:
          'If your organization uses TACACS+, RADIUS, or another AAA system, use that approved authentication method instead.',
        expected:
          'An authentication method should now be available for SSH login.'
      },
      {
        title: 'Enable SSH on the VTY lines',
        where: 'Global configuration mode',
        action:
          'Configure VTY lines to authenticate users and accept SSH.',
        commands: [
          'line vty 0 4',
          'login local',
          'transport input ssh'
        ],
        expected:
          'The VTY configuration should permit authenticated SSH access.'
      },
      {
        title: 'Verify SSH',
        where: 'Privileged EXEC mode',
        action:
          'Exit configuration mode and verify the SSH service.',
        commands: [
          'end',
          'show ip ssh',
          'show running-config | section line vty'
        ],
        expected:
          'SSH should show as enabled and the VTY lines should show "transport input ssh".'
      }
    ]
  },

  'AUTH-001': {
    title: 'Enable password encryption',
    steps: [
      {
        title: 'Enter configuration mode',
        where: 'Cisco device CLI',
        action:
          'Enter privileged mode and then global configuration mode.',
        commands: [
          'enable',
          'configure terminal'
        ],
        expected:
          'The prompt should end with (config)#.'
      },
      {
        title: 'Enable password encryption',
        where: 'Global configuration mode',
        action:
          'Enable Cisco password encryption for supported plaintext passwords stored in the configuration.',
        commands: [
          'service password-encryption'
        ],
        expected:
          'Password encryption should now be enabled.'
      },
      {
        title: 'Verify the configuration',
        where: 'Privileged EXEC mode',
        action:
          'Exit configuration mode and confirm that the setting exists.',
        commands: [
          'end',
          'show running-config | include service password-encryption'
        ],
        expected:
          'The output should contain "service password-encryption".'
      }
    ]
  },

  'AUTH-002': {
    title: 'Enable VTY authentication',
    caution:
      'Use your organization’s AAA configuration when available. Local authentication is shown as a straightforward fallback.',
    steps: [
      {
        title: 'Enter configuration mode',
        where: 'Cisco device CLI',
        action:
          'Enter privileged EXEC mode and global configuration.',
        commands: [
          'enable',
          'configure terminal'
        ],
        expected:
          'The prompt should end with (config)#.'
      },
      {
        title: 'Ensure an authentication source exists',
        where: 'Global configuration mode',
        action:
          'If AAA is not already configured, create an approved local user.',
        commands: [
          'username <ADMIN_USER> privilege 15 secret <STRONG_SECRET>'
        ],
        note:
          'Skip this command when the device already uses approved TACACS+, RADIUS, or another AAA configuration.',
        expected:
          'The device should have a valid authentication source.'
      },
      {
        title: 'Open VTY configuration',
        where: 'Global configuration mode',
        action:
          'Enter the virtual terminal configuration.',
        commands: [
          'line vty 0 4'
        ],
        expected:
          'The prompt should end with (config-line)#.'
      },
      {
        title: 'Require authentication',
        where: 'VTY line configuration',
        action:
          'Require users to authenticate before remote access is granted.',
        commands: [
          'login local'
        ],
        expected:
          'VTY sessions should now require authentication.'
      },
      {
        title: 'Verify VTY configuration',
        where: 'Privileged EXEC mode',
        action:
          'Exit configuration mode and inspect the VTY lines.',
        commands: [
          'end',
          'show running-config | section line vty'
        ],
        expected:
          'The VTY configuration should contain an approved login method and should no longer explicitly disable authentication.'
      }
    ]
  },

  'AUTH-003': {
    title: 'Configure an enable secret',
    caution:
      'Never use the example placeholder as an actual password.',
    steps: [
      {
        title: 'Enter configuration mode',
        where: 'Cisco device CLI',
        action:
          'Enter privileged EXEC mode and global configuration.',
        commands: [
          'enable',
          'configure terminal'
        ],
        expected:
          'The prompt should end with (config)#.'
      },
      {
        title: 'Configure the enable secret',
        where: 'Global configuration mode',
        action:
          'Set a strong organization-approved secret for privileged EXEC access.',
        commands: [
          'enable secret <STRONG_SECRET>'
        ],
        expected:
          'The enable secret should be stored in the running configuration.'
      },
      {
        title: 'Verify without exposing the secret',
        where: 'Privileged EXEC mode',
        action:
          'Exit configuration mode and confirm that an enable secret entry exists.',
        commands: [
          'end',
          'show running-config | include ^enable secret'
        ],
        expected:
          'An "enable secret" configuration line should be present.'
      }
    ]
  },

  'HTTP-001': {
    title: 'Disable insecure HTTP management',
    steps: [
      {
        title: 'Enter configuration mode',
        where: 'Cisco device CLI',
        action:
          'Enter privileged EXEC mode and global configuration.',
        commands: [
          'enable',
          'configure terminal'
        ],
        expected:
          'The prompt should end with (config)#.'
      },
      {
        title: 'Disable the HTTP server',
        where: 'Global configuration mode',
        action:
          'Disable unencrypted HTTP management access.',
        commands: [
          'no ip http server'
        ],
        expected:
          'The plain HTTP management service should be disabled.'
      },
      {
        title: 'Enable HTTPS only if required',
        where: 'Global configuration mode',
        action:
          'If browser-based management is required by your organization, use HTTPS instead of HTTP.',
        commands: [
          'ip http secure-server'
        ],
        note:
          'Skip this step if web management is not required.'
      },
      {
        title: 'Verify management services',
        where: 'Privileged EXEC mode',
        action:
          'Exit configuration mode and inspect HTTP-related configuration.',
        commands: [
          'end',
          'show running-config | include ^ip http'
        ],
        expected:
          '"ip http server" should not be present. HTTPS may remain if intentionally enabled.'
      }
    ]
  },

  'LOG-001': {
    title: 'Enable system logging',
    steps: [
      {
        title: 'Enter configuration mode',
        where: 'Cisco device CLI',
        action:
          'Enter privileged EXEC mode and global configuration.',
        commands: [
          'enable',
          'configure terminal'
        ],
        expected:
          'The prompt should end with (config)#.'
      },
      {
        title: 'Enable logging',
        where: 'Global configuration mode',
        action:
          'Enable Cisco IOS system logging.',
        commands: [
          'logging on'
        ],
        expected:
          'System logging should now be enabled.'
      },
      {
        title: 'Verify logging status',
        where: 'Privileged EXEC mode',
        action:
          'Exit configuration mode and inspect the current logging state.',
        commands: [
          'end',
          'show logging'
        ],
        expected:
          'The output should show that system logging is enabled.'
      }
    ]
  },

  'LOG-002': {
    title: 'Configure centralized system logging',
    caution:
      'Use the approved syslog server address for your environment.',
    steps: [
      {
        title: 'Identify the approved syslog server',
        where: 'Network/security operations documentation',
        action:
          'Obtain the IP address or hostname of the organization-approved centralized logging server.',
        expected:
          'You should have the approved syslog destination before changing the device.'
      },
      {
        title: 'Enter configuration mode',
        where: 'Cisco device CLI',
        action:
          'Enter privileged EXEC mode and global configuration.',
        commands: [
          'enable',
          'configure terminal'
        ],
        expected:
          'The prompt should end with (config)#.'
      },
      {
        title: 'Configure the remote logging destination',
        where: 'Global configuration mode',
        action:
          'Send system logs to the approved centralized syslog server.',
        commands: [
          'logging host <SYSLOG_SERVER_IP>'
        ],
        note:
          'Replace <SYSLOG_SERVER_IP> with the approved destination.',
        expected:
          'The logging host should be added to the running configuration.'
      },
      {
        title: 'Verify centralized logging',
        where: 'Privileged EXEC mode',
        action:
          'Exit configuration mode and inspect the logging configuration.',
        commands: [
          'end',
          'show logging',
          'show running-config | include ^logging'
        ],
        expected:
          'The approved logging host should appear in the configuration and logging status.'
      }
    ]
  },

  'CDP-001': {
    title: 'Disable CDP on the affected interface',
    caution:
      'Disable CDP only where neighbor discovery is not operationally required.',
    steps: [
      {
        title: 'Identify the affected interface',
        where: 'NetGuard finding evidence',
        action:
          'Use the evidence shown above to determine which interface triggered this finding.',
        expected:
          'You should know the exact interface name, such as GigabitEthernet0/1.'
      },
      {
        title: 'Enter interface configuration',
        where: 'Cisco device CLI',
        action:
          'Open global configuration and then the affected interface.',
        commands: [
          'enable',
          'configure terminal',
          'interface <INTERFACE_NAME>'
        ],
        expected:
          'The prompt should end with (config-if)#.'
      },
      {
        title: 'Disable CDP on the interface',
        where: 'Interface configuration mode',
        action:
          'Disable Cisco Discovery Protocol only on this interface.',
        commands: [
          'no cdp enable'
        ],
        expected:
          'CDP should no longer operate on the selected interface.'
      },
      {
        title: 'Verify',
        where: 'Privileged EXEC mode',
        action:
          'Exit configuration mode and inspect CDP state.',
        commands: [
          'end',
          'show cdp interface'
        ],
        expected:
          'The affected interface should no longer appear as CDP-enabled.'
      }
    ]
  },

  'INT-001': {
    title: 'Enable an administratively disabled interface',
    caution:
      'Only enable the interface if it is intended to be active. Unused interfaces are often intentionally shut down.',
    steps: [
      {
        title: 'Confirm the interface should be active',
        where: 'NetGuard evidence and network design',
        action:
          'Check the finding evidence and confirm that the interface is actually required for normal network operation.',
        expected:
          'Continue only if the interface should be operational.'
      },
      {
        title: 'Open interface configuration',
        where: 'Cisco device CLI',
        action:
          'Enter configuration mode and select the affected interface.',
        commands: [
          'enable',
          'configure terminal',
          'interface <INTERFACE_NAME>'
        ],
        expected:
          'The prompt should end with (config-if)#.'
      },
      {
        title: 'Enable the interface',
        where: 'Interface configuration mode',
        action:
          'Remove the administrative shutdown state.',
        commands: [
          'no shutdown'
        ],
        expected:
          'The interface should transition toward an operational state if the physical/link conditions are valid.'
      },
      {
        title: 'Verify interface state',
        where: 'Privileged EXEC mode',
        action:
          'Exit configuration mode and inspect interface status.',
        commands: [
          'end',
          'show ip interface brief'
        ],
        expected:
          'The interface should no longer show an administratively down state.'
      }
    ]
  },

  'INT-002': {
    title: 'Configure an interface IP address',
    caution:
      'Only configure an IP address when the interface is intended to provide Layer 3 connectivity. Do not assign an IP to a Layer 2 switchport without confirming the design.',
    steps: [
      {
        title: 'Confirm Layer 3 requirements',
        where: 'Network design / addressing plan',
        action:
          'Confirm that the affected interface requires Layer 3 connectivity and obtain its approved IP address and subnet mask.',
        expected:
          'You should have an approved interface name, IP address, and subnet mask.'
      },
      {
        title: 'Open interface configuration',
        where: 'Cisco device CLI',
        action:
          'Enter global configuration and select the affected interface.',
        commands: [
          'enable',
          'configure terminal',
          'interface <INTERFACE_NAME>'
        ],
        expected:
          'The prompt should end with (config-if)#.'
      },
      {
        title: 'Configure the approved address',
        where: 'Interface configuration mode',
        action:
          'Assign the approved Layer 3 address.',
        commands: [
          'ip address <IP_ADDRESS> <SUBNET_MASK>'
        ],
        expected:
          'The interface should now contain the configured IP address.'
      },
      {
        title: 'Ensure the interface is enabled',
        where: 'Interface configuration mode',
        action:
          'If the interface is supposed to be active, remove the administrative shutdown state.',
        commands: [
          'no shutdown'
        ],
        expected:
          'The interface should be allowed to transition to an operational state.'
      },
      {
        title: 'Verify addressing',
        where: 'Privileged EXEC mode',
        action:
          'Exit configuration mode and verify the interface address and status.',
        commands: [
          'end',
          'show ip interface brief'
        ],
        expected:
          'The affected interface should show the approved IP address.'
      }
    ]
  }
};

type FindingHistory = {
  scope: string;
  previousScansChecked: number;
  previousAppearances: number;
  firstDetectedScan: number;
  consecutiveScans: number;
  reappeared: boolean;
  absentBeforeReappearing: number;
  timeline: {
    scan_number: number;
    present: boolean;
  }[];
};

function AIPage() {
  const { scanId } = useParams();
  const nav = useNavigate();

  const [scans, setScans] = useState<Scan[]>([]);
  const [selected, setSelected] = useState<number>(
    Number(scanId) || 0
  );

  const [findings, setFindings] = useState<Finding[]>([]);
  const [selectedFinding, setSelectedFinding] = useState<number>(0);

  const [data, setData] = useState<FindingAIResult>();
  const [loadingFindings, setLoadingFindings] = useState(false);
  const [loadingAI, setLoadingAI] = useState(false);

  const [guideOpen, setGuideOpen] = useState(false);
  const [guideStep, setGuideStep] = useState(0);

  const [copiedCommand, setCopiedCommand] = useState('');
  const [err, setErr] = useState('');

  const [history, setHistory] = useState<FindingHistory>();
  const [historyLoading, setHistoryLoading] = useState(false);

  const historyFindingsCache =
    useRef<Map<number, Finding[]>>(new Map());

  // --------------------------------------------------
  // LOAD SCANS
  // --------------------------------------------------

  useEffect(() => {
    api.scans
      .list()
      .then((result) => {
        setScans(result);

        if (!selected && result[0]) {
          setSelected(result[0].scan_id);
        }
      })
      .catch((e) => setErr(errorMessage(e)));
  }, []);

  // --------------------------------------------------
  // LOAD FINDINGS FOR SELECTED SCAN
  // --------------------------------------------------

  useEffect(() => {
    if (!selected) {
      setFindings([]);
      setSelectedFinding(0);
      setData(undefined);
      setHistory(undefined);
      setGuideOpen(false);
      return;
    }

    setErr('');
    setData(undefined);
    setHistory(undefined);
    setSelectedFinding(0);
    setGuideOpen(false);
    setGuideStep(0);
    setLoadingFindings(true);

    api.scans
      .findings(selected)
      .then((result) => {
        setFindings(result.findings);

        if (result.findings[0]) {
          setSelectedFinding(
            result.findings[0].finding_id
          );
        }
      })
      .catch((e) => {
        setFindings([]);
        setErr(errorMessage(e));
      })
      .finally(() => {
        setLoadingFindings(false);
      });
  }, [selected]);

  // --------------------------------------------------
  // LOAD AI EXPLANATION FOR ONE FINDING
  // --------------------------------------------------

  useEffect(() => {
    if (!selected || !selectedFinding) {
      setData(undefined);
      return;
    }

    setErr('');
    setData(undefined);
    setHistory(undefined);
    setGuideOpen(false);
    setGuideStep(0);
    setLoadingAI(true);

    withMinDelay(
      api.scans.findingAI(
        selected,
        selectedFinding
      ),
      900
    )
      .then(setData)
      .catch((e) => {
        setData(undefined);
        setErr(errorMessage(e));
      })
      .finally(() => {
        setLoadingAI(false);
      });
  }, [selected, selectedFinding]);

  // --------------------------------------------------
  // CURRENT SCAN / FINDING
  // --------------------------------------------------

  const selectedScan = scans.find(
    (scan) =>
      scan.scan_id === selected
  );

  const selectedFindingData = findings.find(
    (finding) =>
      finding.finding_id === selectedFinding
  );

  // --------------------------------------------------
  // HISTORICAL CONTEXT
  // --------------------------------------------------

  useEffect(() => {
    if (
      !selected ||
      !selectedFinding ||
      !selectedScan ||
      !data
    ) {
      setHistory(undefined);
      setHistoryLoading(false);
      return;
    }

    const activeRuleId = data.rule_id;
    const activeScanNumber = selectedScan.scan_number;

    const currentDevice =
      selectedScan.configuration?.device_name
        ?.trim()
        .toLowerCase();

    const currentConfigurationId =
      selectedScan.configuration?.configuration_id;

    const previousScans = scans
      .filter((scan) => {
        if (
          scan.status !== 'Completed' ||
          scan.scan_id === selectedScan.scan_id ||
          scan.scan_number >= selectedScan.scan_number
        ) {
          return false;
        }

        const scanDevice =
          scan.configuration?.device_name
            ?.trim()
            .toLowerCase();

        // Prefer device identity when hostname is available.
        if (currentDevice) {
          return scanDevice === currentDevice;
        }

        // Conservative fallback:
        // compare only scans tied to the same configuration.
        return (
          currentConfigurationId !== undefined &&
          scan.configuration?.configuration_id ===
            currentConfigurationId
        );
      })
      .sort(
        (a, b) =>
          a.scan_number - b.scan_number
      );

    const scope = currentDevice
      ? `Device: ${
          selectedScan.configuration?.device_name
        }`
      : `Configuration #${
          currentConfigurationId ?? 'Unknown'
        }`;

    if (previousScans.length === 0) {
      setHistoryLoading(false);

      setHistory({
        scope,
        previousScansChecked: 0,
        previousAppearances: 0,
        firstDetectedScan:
          selectedScan.scan_number,
        consecutiveScans: 1,
        reappeared: false,
        absentBeforeReappearing: 0,
        timeline: []
      });

      return;
    }

    let cancelled = false;

    async function loadHistory() {
      setHistoryLoading(true);

      try {
        const timeline = await Promise.all(
          previousScans.map(async (scan) => {
            let scanFindings =
              historyFindingsCache.current.get(
                scan.scan_id
              );

            if (!scanFindings) {
              const result =
                await api.scans.findings(
                  scan.scan_id
                );

              scanFindings = result.findings;

              historyFindingsCache.current.set(
                scan.scan_id,
                scanFindings
              );
            }

            return {
              scan_number: scan.scan_number,
              present: scanFindings.some(
                (finding) =>
                  finding.rule_id ===
                  activeRuleId
              )
            };
          })
        );

        if (cancelled) {
          return;
        }

        const previousAppearances =
          timeline.filter(
            (item) => item.present
          );

        const firstPreviousAppearance =
          previousAppearances[0];

        const firstDetectedScan =
          firstPreviousAppearance
          ? firstPreviousAppearance.scan_number
          : activeScanNumber;

        // Current scan counts as one.
        let consecutiveScans = 1;

        // Walk backwards through comparable scans until
        // we reach a scan where the rule was absent.
        for (
          let index = timeline.length - 1;
          index >= 0;
          index--
        ) {
          if (!timeline[index].present) {
            break;
          }

          consecutiveScans++;
        }

        // Used to explain findings that disappeared
        // and then came back.
        let absentBeforeReappearing = 0;

        for (
          let index = timeline.length - 1;
          index >= 0;
          index--
        ) {
          if (timeline[index].present) {
            break;
          }

          absentBeforeReappearing++;
        }

        const appearedEarlier =
          previousAppearances.length > 0;

        const latestPrevious =
          timeline[timeline.length - 1];

        const reappeared =
          appearedEarlier &&
          latestPrevious !== undefined &&
          !latestPrevious.present;

        setHistory({
          scope,
          previousScansChecked:
            timeline.length,
          previousAppearances:
            previousAppearances.length,
          firstDetectedScan,
          consecutiveScans,
          reappeared,
          absentBeforeReappearing,
          timeline
        });
      } catch {
        if (!cancelled) {
          setHistory(undefined);
        }
      } finally {
        if (!cancelled) {
          setHistoryLoading(false);
        }
      }
    }

    loadHistory();

    return () => {
      cancelled = true;
    };
  }, [
    selected,
    selectedFinding,
    data,
    scans
  ]);

  // --------------------------------------------------
  // AI SECTIONS
  // --------------------------------------------------

  const recommendedFix = data
    ? cleanAI(
        extractAISection(
          data.analysis.ai_explanation,
          'HOW TO FIX'
        )
      )
    : '';

  const verification = data
    ? cleanAI(
        extractAISection(
          data.analysis.ai_explanation,
          'VERIFICATION'
        )
      )
    : '';

  const whyItMatters = data
    ? cleanAI(
        extractAISection(
          data.analysis.ai_explanation,
          'WHY IT MATTERS'
        )
      )
    : '';

  // --------------------------------------------------
  // REMEDIATION GUIDE
  // --------------------------------------------------

  const remediationGuide =
    data && selectedScan?.configuration?.vendor === 'Cisco'
      ? REMEDIATION_GUIDES[data.rule_id]
      : undefined;

  const currentGuideStep =
    remediationGuide?.steps[guideStep];

  async function copyCommand(
    command: string
  ) {
    try {
      await navigator.clipboard.writeText(
        command
      );

      setCopiedCommand(command);

      setTimeout(() => {
        setCopiedCommand('');
      }, 1200);
    } catch {
      setErr(
        'Could not copy the command automatically.'
      );
    }
  }

  function openGuide() {
    setGuideStep(0);
    setGuideOpen(true);
  }

  function closeGuide() {
    setGuideOpen(false);
    setGuideStep(0);
  }

  function previousGuideStep() {
    setGuideStep((step) =>
      Math.max(step - 1, 0)
    );
  }

  function nextGuideStep() {
    if (!remediationGuide) {
      return;
    }

    setGuideStep((step) =>
      Math.min(
        step + 1,
        remediationGuide.steps.length - 1
      )
    );
  }

  // --------------------------------------------------
  // UI
  // --------------------------------------------------

  return (
    <>
      <PageTitle
        eyebrow="NETGUARD AI"
        title="Explain the evidence"
        body="NetGuard detects findings deterministically. AI explains the issue while historical context and guided remediation help the operator act on it."
      />

      <div className="toolbar">

        {/* SCAN SELECTOR */}
        <select
          value={selected}
          onChange={(e) => {
            setSelected(
              Number(e.target.value)
            );

            setGuideOpen(false);
            setGuideStep(0);
            setHistory(undefined);
          }}
        >
          <option value={0}>
            Select a scan
          </option>

          {scans.map((scan) => (
            <option
              key={scan.scan_id}
              value={scan.scan_id}
            >
              Scan #{scan.scan_number}
              {' · '}
              {displayAiMode(scan.ai_mode)}
            </option>
          ))}
        </select>

        {/* FINDING SELECTOR */}
        <select
          value={selectedFinding}
          disabled={
            !selected ||
            loadingFindings ||
            findings.length === 0
          }
          onChange={(e) => {
            setSelectedFinding(
              Number(e.target.value)
            );

            setGuideOpen(false);
            setGuideStep(0);
            setHistory(undefined);
          }}
        >
          <option value={0}>
            {loadingFindings
              ? 'Loading findings...'
              : 'Select a finding'}
          </option>

          {findings.map((finding) => (
            <option
              key={finding.finding_id}
              value={finding.finding_id}
            >
              {finding.rule_id}
              {' · '}
              {finding.title}
            </option>
          ))}
        </select>

        {selectedScan && (
          <Badge tone="green">
            Provider: {displayAiMode(selectedScan.ai_mode)}
          </Badge>
        )}

        {data && (
          <Badge tone={data.cached ? 'neutral' : 'green'}>
            {data.cached
              ? `Cached · ${data.cache_source || 'saved analysis'}`
              : `Generated · ${data.ai_mode}`}
          </Badge>
        )}
      </div>

      {err && (
        <ErrorBox message={err} />
      )}

      {!selected ? (
        <Empty
          title="Select a scan to view explanations."
        />
      ) : loadingFindings ? (
        <div className="loading">
          <RefreshCw className="spin" />
          Loading findings…
        </div>
      ) : findings.length === 0 ? (
        <Empty
          title="No findings are available for this scan."
        />
      ) : loadingAI ? (
        <div className="loading operation-loading ai-loading">
          <div className="ai-orbit"><Brain size={20}/><span/><span/></div>
          <div><b>Preparing explanation</b><span>Grounding the explanation in the deterministic finding and its evidence…</span></div>
        </div>
      ) : !data ? (
        <Empty
          title="Select a finding to generate an explanation."
        />
      ) : (
        <div className="ai-list">

          {/* ==========================================
              AI EXPLANATION
          ========================================== */}

          <article className="panel ai-card">

            <div>
              <Badge tone="neutral">
                {data.rule_id}
              </Badge>

              <span className="eyebrow">
                NETGUARD DETECTED THIS FINDING
              </span>
            </div>

            <h2>
              {data.analysis.title}
            </h2>

            <Badge tone="neutral">
              {data.analysis.severity}
            </Badge>

            {/* WHAT IS WRONG */}
            <div className="ai-section">
              <span className="eyebrow">
                WHAT IS WRONG
              </span>

              <p>
                {data.analysis.what_is_wrong}
              </p>
            </div>

            {/* WHY IT MATTERS */}
            <div className="ai-section">
              <span className="eyebrow">
                WHY IT MATTERS
              </span>

              <p>
                {whyItMatters}
              </p>
            </div>

            {/* RECOMMENDED FIX */}
            <div className="ai-section">
              <span className="eyebrow">
                RECOMMENDED FIX
              </span>

              <p>
                {recommendedFix}
              </p>
            </div>

            {/* VERIFICATION */}
            <div className="ai-section">
              <span className="eyebrow">
                VERIFICATION
              </span>

              <p>
                {verification}
              </p>
            </div>

            {/* EVIDENCE */}
            {data.analysis.evidence && (
              <div className="ai-section">
                <span className="eyebrow">
                  EVIDENCE
                </span>

                <pre>
                  {cleanAI(
                    data.analysis.evidence
                  )}
                </pre>
              </div>
            )}

            {/* ======================================
                HISTORICAL CONTEXT
            ====================================== */}

            <div className="ai-section">

              <span className="eyebrow">
                HISTORICAL CONTEXT
              </span>

              {historyLoading ? (
                <div className="loading">
                  <RefreshCw className="spin" />
                  Checking previous scans…
                </div>
              ) : history ? (
                <>
                  <div className="metadata">

                    <span>
                      HISTORY SCOPE
                      <strong>
                        {history.scope}
                      </strong>
                    </span>

                    <span>
                      FIRST DETECTED
                      <strong>
                        Scan #
                        {history.firstDetectedScan}
                      </strong>
                    </span>

                    <span>
                      PRIOR APPEARANCES
                      <strong>
                        {history.previousAppearances}
                        {' / '}
                        {history.previousScansChecked}
                      </strong>
                    </span>

                    <span>
                      CURRENT STREAK
                      <strong>
                        {history.consecutiveScans}
                        {' '}
                        scan
                        {history.consecutiveScans !== 1
                          ? 's'
                          : ''}
                      </strong>
                    </span>

                  </div>

                  <p>
                    {history.previousScansChecked === 0
                      ? 'This is the first available comparable scan, so there is no earlier history for this finding.'

                      : history.previousAppearances === 0
                        ? `This finding was not detected in the previous ${
                            history.previousScansChecked
                          } comparable scan${
                            history.previousScansChecked !== 1
                              ? 's'
                              : ''
                          }.`

                        : history.reappeared
                          ? `This finding has reappeared. It was previously detected, then was not detected for ${
                              history.absentBeforeReappearing
                            } scan${
                              history.absentBeforeReappearing !== 1
                                ? 's'
                                : ''
                            } before appearing again.`

                          : history.consecutiveScans > 1
                            ? `This finding is persistent and has been detected in ${
                                history.consecutiveScans
                              } consecutive comparable scans.`

                            : 'This finding has appeared previously in the available scan history.'}
                  </p>

                  {/* SCAN TIMELINE */}
                  {history.timeline.length > 0 && (
                    <div className="metadata">

                      {history.timeline.map(
                        (item) => (
                          <span
                            key={
                              item.scan_number
                            }
                          >
                            SCAN #
                            {item.scan_number}

                            <strong>
                              {item.present
                                ? 'Detected'
                                : 'Not detected'}
                            </strong>
                          </span>
                        )
                      )}

                      <span>
                        SCAN #
                        {selectedScan?.scan_number}

                        <strong>
                          Detected
                        </strong>
                      </span>

                    </div>
                  )}

                </>
              ) : (
                <p>
                  Historical context is unavailable
                  for this finding.
                </p>
              )}
            </div>

            {/* GUIDE BUTTON */}
            {remediationGuide && (
              <button
                className="primary"
                onClick={openGuide}
              >
                Guide Me Through the Fix
                <ArrowUpRight size={17} />
              </button>
            )}

          </article>

          {/* ==========================================
              DETERMINISTIC REMEDIATION RUNBOOK
          ========================================== */}

          {guideOpen &&
            remediationGuide &&
            currentGuideStep && (
              <article className="panel ai-card remediation-card">

                <div className="section-heading">

                  <div>
                    <span className="eyebrow">
                      GUIDED REMEDIATION
                    </span>

                    <h2>
                      {remediationGuide.title}
                    </h2>
                  </div>

                  <Badge tone="green">
                    Deterministic runbook
                  </Badge>

                </div>

                {/* GUIDE METADATA */}
                <div className="metadata">

                  <span>
                    RULE
                    <strong>
                      {data.rule_id}
                    </strong>
                  </span>

                  <span>
                    STEP
                    <strong>
                      {guideStep + 1}
                      {' / '}
                      {
                        remediationGuide
                          .steps.length
                      }
                    </strong>
                  </span>

                  <span className="remediation-progress-meta">
                    PROGRESS
                    <strong>
                      {Math.round(((guideStep + 1) / remediationGuide.steps.length) * 100)}%
                    </strong>
                  </span>

                  <span>
                    SEVERITY
                    <strong>
                      {data.analysis.severity}
                    </strong>
                  </span>

                </div>

                <div className="remediation-progress" aria-hidden="true">
                  <span style={{width: `${((guideStep + 1) / remediationGuide.steps.length) * 100}%`}} />
                </div>

                {/* CAUTION */}
                {remediationGuide.caution && (
                  <div className="error">
                    <AlertTriangle size={18} />

                    <span>
                      {
                        remediationGuide
                          .caution
                      }
                    </span>
                  </div>
                )}

                {/* RULE REMEDIATION */}
                {guideStep === 0 &&
                  selectedFindingData?.remediation && (
                    <div className="ai-section">

                      <span className="eyebrow">
                        RULE REMEDIATION
                      </span>

                      <p>
                        {
                          selectedFindingData
                            .remediation
                        }
                      </p>

                    </div>
                  )}

                {/* STEP TITLE */}
                <div className="ai-section">

                  <span className="eyebrow">
                    STEP {guideStep + 1}
                  </span>

                  <h2>
                    {currentGuideStep.title}
                  </h2>

                </div>

                {/* WHERE */}
                <div className="ai-section">

                  <span className="eyebrow">
                    WHERE
                  </span>

                  <p>
                    {currentGuideStep.where}
                  </p>

                </div>

                {/* ACTION */}
                <div className="ai-section">

                  <span className="eyebrow">
                    WHAT TO DO
                  </span>

                  <p>
                    {currentGuideStep.action}
                  </p>

                </div>

                {/* COMMANDS */}
                {currentGuideStep.commands &&
                  currentGuideStep.commands.length >
                    0 && (
                    <div className="ai-section">

                      <span className="eyebrow">
                        COMMANDS
                      </span>

                      {currentGuideStep.commands.map(
                        (
                          command,
                          index
                        ) => (
                          <div
                            key={`${command}-${index}`}
                          >

                            <pre>
                              {command}
                            </pre>

                            <button
                              className="secondary"
                              onClick={() =>
                                copyCommand(
                                  command
                                )
                              }
                            >
                              {copiedCommand ===
                              command
                                ? 'Copied ✓'
                                : 'Copy command'}
                            </button>

                          </div>
                        )
                      )}

                    </div>
                  )}

                {/* IMPORTANT NOTE */}
                {currentGuideStep.note && (
                  <div className="ai-section">

                    <span className="eyebrow">
                      IMPORTANT
                    </span>

                    <p>
                      {currentGuideStep.note}
                    </p>

                  </div>
                )}

                {/* EXPECTED RESULT */}
                {currentGuideStep.expected && (
                  <div className="ai-section">

                    <span className="eyebrow">
                      EXPECTED RESULT
                    </span>

                    <p>
                      {
                        currentGuideStep
                          .expected
                      }
                    </p>

                  </div>
                )}

                {/* CONTROLS */}
                <div className="modal-actions">

                  <button
                    className="secondary"
                    onClick={closeGuide}
                  >
                    Close Guide
                  </button>

                  {guideStep > 0 && (
                    <button
                      className="secondary"
                      onClick={
                        previousGuideStep
                      }
                    >
                      ← Previous
                    </button>
                  )}

                  {guideStep <
                  remediationGuide.steps.length -
                    1 ? (
                    <button
                      className="primary"
                      onClick={nextGuideStep}
                    >
                      Mark Complete & Next
                      <ArrowUpRight
                        size={16}
                      />
                    </button>
                  ) : (
                    <button
                      className="primary"
                      onClick={() =>
                        nav('/simulator')
                      }
                    >
                      Test in Configuration
                      Simulator
                      <FlaskConical
                        size={17}
                      />
                    </button>
                  )}

                </div>

              </article>
            )}

        </div>
      )}
    </>
  );
}
function FindingsPage() {
  const [scans, setScans] = useState<Scan[]>([]);
  const [selectedScan, setSelectedScan] = useState<number>(()=>Number(sessionStorage.getItem('netguard.findings.scan')||0));
  const [findings, setFindings] = useState<Finding[]>([]);
  const [statusFilter, setStatusFilter] = useState<string>(()=>sessionStorage.getItem('netguard.findings.status')||'All');
  const [severityFilter, setSeverityFilter] = useState<string>(()=>sessionStorage.getItem('netguard.findings.severity')||'All');
  const [err, setErr] = useState('');


  useEffect(() => {
    api.scans.list()
      .then((data) => {
        setScans(data);

        if (data.length > 0) {
          setSelectedScan(current => current && data.some(scan=>scan.scan_id===current) ? current : data[0].scan_id);
        }
      })
      .catch((e) => setErr(errorMessage(e)));
  }, []);

  useEffect(()=>{if(selectedScan)sessionStorage.setItem('netguard.findings.scan',String(selectedScan));sessionStorage.setItem('netguard.findings.status',statusFilter);sessionStorage.setItem('netguard.findings.severity',severityFilter)},[selectedScan,statusFilter,severityFilter]);

  useEffect(() => {
    if (!selectedScan) {
      setFindings([]);
      return;
    }

    setErr('');

    api.scans.findings(selectedScan)
      .then((data) => setFindings(data.findings))
      .catch((e) => setErr(errorMessage(e)));
  }, [selectedScan]);

  const filteredFindings = findings.filter((finding) => {
    const statusMatches =
      statusFilter === 'All' || finding.status === statusFilter;

    const severityMatches =
      severityFilter === 'All' || finding.severity === severityFilter;

    return statusMatches && severityMatches;
  });

  return (
    <>
      <PageTitle
        eyebrow="FINDINGS"
        title="Security findings"
        body="Review compliance findings detected by the NetGuard deterministic engine."
      />

      <div className={`toolbar ${statusFilter !== 'All' || severityFilter !== 'All' ? 'has-filters' : ''}`}>
        <select
          value={selectedScan}
          onChange={(e) => setSelectedScan(Number(e.target.value))}
        >
          <option value={0}>Select a scan</option>

          {scans.map((scan) => (
            <option key={scan.scan_id} value={scan.scan_id}>
              Scan {scan.scan_number} · {displayAiMode(scan.ai_mode)}
            </option>
          ))}
        </select>

        <select
          value={severityFilter}
          onChange={(e) => setSeverityFilter(e.target.value)}
        >
          <option value="All">All severities</option>
          <option value="High">High</option>
          <option value="Medium">Medium</option>
          <option value="Low">Low</option>
        </select>

        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
        >
          <option value="All">All statuses</option>
          <option value="Open">Open</option>
          <option value="In Progress">In Progress</option>
          <option value="Resolved">Resolved</option>
        </select>
        {(statusFilter !== 'All' || severityFilter !== 'All') && <span className="filter-active">Filters active · {filteredFindings.length} shown</span>}
      </div>

      {err && <ErrorBox message={err} />}

      {!selectedScan ? (
        <Empty title="Select a scan to view its findings." />
      ) : filteredFindings.length === 0 ? (
        <Empty title="No findings match the selected filters." />
      ) : (
        <Findings
          scanId={selectedScan}
          findings={filteredFindings}
        />
      )}
    </>
  );
}
function ReportsPage() {
  const [scans, setScans] = useState<Scan[]>([]);
  const [selectedScan, setSelectedScan] = useState<number>(()=>Number(sessionStorage.getItem('netguard.reports.scan')||0));
  const [report, setReport] = useState<Report>();
  const [err, setErr] = useState('');

  useEffect(() => {
    api.scans.list()
      .then((data) => {
        setScans(data);

        if (data.length > 0) {
          setSelectedScan(current => current && data.some(scan=>scan.scan_id===current) ? current : data[0].scan_id);
        }
      })
      .catch((e) => setErr(errorMessage(e)));
  }, []);

  useEffect(()=>{if(selectedScan)sessionStorage.setItem('netguard.reports.scan',String(selectedScan))},[selectedScan]);

  useEffect(() => {
    if (!selectedScan) {
      setReport(undefined);
      return;
    }

    setErr('');

    api.scans.report(selectedScan)
      .then(setReport)
      .catch((e) => {
        setReport(undefined);
        setErr(errorMessage(e));
      });
  }, [selectedScan]);

  if (!selectedScan) {
    return (
      <>
        <PageTitle
          eyebrow="REPORTS"
          title="Security reports"
          body="Review complete security and compliance reports for your scans."
        />
        <Empty title="No scans available yet." />
      </>
    );
  }

  return (
    <>
      <PageTitle
        eyebrow="REPORTS"
        title="Security reports"
        body="Review complete security and compliance reports for your scans."
      />

      <div className="toolbar">
        <select
          value={selectedScan}
          onChange={(e) => setSelectedScan(Number(e.target.value))}
        >
          {scans.map((scan) => (
            <option key={scan.scan_id} value={scan.scan_id}>
              Scan {scan.scan_number} · {displayAiMode(scan.ai_mode)}
            </option>
          ))}
        </select>

        {report && (
          <button
            className="secondary"
            onClick={() => window.print()}
          >
            Print / Save PDF
          </button>
        )}
      </div>

      {err && <ErrorBox message={err} />}

      {!report ? (
        <div className="loading">
          <RefreshCw className="spin" />
          Loading report…
        </div>
      ) : (
        <>
          <div className="report-head panel">
            <div>
              <Badge tone="green">
                {report.report.status}
              </Badge>

              <h2>
                {report.configuration?.vendor || 'Unknown vendor'}
              </h2>

              <p>
                {report.configuration?.filename || 'Configuration'}
                {' · '}
                Scan #{report.report.scan_number}
              </p>

              <p>
                AI mode: {report.report.ai_mode}
              </p>
            </div>

            <div className="score-row">
              <Score
                label="Security"
                value={report.scores.risk_score}
                accent="#ef6a5b"
              />

              <Score
                label="Compliance"
                value={report.scores.compliance_score}
                accent="#63d8a4"
              />
            </div>
          </div>

          <div className="metric-grid">
            <div className="metric">
              <small>TOTAL FINDINGS</small>
              <strong>
                {report.summary.total_findings}
              </strong>
            </div>

            <div className="metric">
              <small>HIGH</small>
              <strong className="red">
                {report.summary.high_findings}
              </strong>
            </div>

            <div className="metric">
              <small>MEDIUM</small>
              <strong>
                {report.summary.medium_findings}
              </strong>
            </div>

            <div className="metric">
              <small>LOW</small>
              <strong className="green">
                {report.summary.low_findings}
              </strong>
            </div>
          </div>

          <div className="panel">
            <div className="section-heading">
              <div>
                <span className="eyebrow">
                  FINDING DISTRIBUTION
                </span>
                <h2>Severity summary</h2>
              </div>
            </div>

            <div className="metric-grid">
              {Object.entries(report.severity_summary).map(
                ([severity, count]) => (
                  <div className="metric" key={severity}>
                    <small>{severity.toUpperCase()}</small>
                    <strong>{count}</strong>
                  </div>
                )
              )}
            </div>
          </div>

          <div className="panel">
            <div className="section-heading">
              <div>
                <span className="eyebrow">
                  FINDING CATEGORIES
                </span>
                <h2>Category summary</h2>
              </div>
            </div>

            <div className="metric-grid">
              {Object.entries(report.category_summary).map(
                ([category, count]) => (
                  <div className="metric" key={category}>
                    <small>{category.toUpperCase()}</small>
                    <strong>{count}</strong>
                  </div>
                )
              )}
            </div>
          </div>

          <div className="section-heading">
            <div>
              <span className="eyebrow">
                SECURITY FINDINGS
              </span>
              <h2>Finding register</h2>
            </div>
          </div>

          <Findings
            scanId={report.report.scan_id}
            findings={report.findings}
          />
        </>
      )}
    </>
  );
}
function SettingsPage({user}:{user:User}) {
  return (
    <>
      <PageTitle
        eyebrow="ACCOUNT SETTINGS"
        title="Settings"
        body="Manage your NetGuard workspace and account preferences."
      />

      <div className="panel">
        <div className="section-heading">
          <div>
            <span className="eyebrow">ACCOUNT</span>
            <h2>Account information</h2>
          </div>
        </div>

        <div className="metadata">
          <span>
            FULL NAME
            <strong>{user.full_name}</strong>
          </span>

          <span>
            EMAIL
            <strong>{user.email}</strong>
          </span>

          <span>
            ACCOUNT ID
            <strong>#{user.id}</strong>
          </span>
        </div>
      </div>

      <div className="panel">
        <div className="section-heading">
          <div>
            <span className="eyebrow">SECURITY</span>
            <h2>Security model</h2>
          </div>
        </div>

        <div className="principles">
          <div>
            <ShieldCheck/>
            <b>Authenticated workspace</b>
            <p>
              Your configurations, scans, findings, and reports are tied to
              your authenticated account.
            </p>
          </div>

          <div>
            <Brain/>
            <b>Deterministic source of truth</b>
            <p>
              Security findings and scores are generated by the NetGuard
              compliance engine.
            </p>
          </div>

          <div>
            <CheckCircle2/>
            <b>Protected configuration handling</b>
            <p>
              Uploaded configuration files are processed through the
              authenticated backend pipeline.
            </p>
          </div>
        </div>
      </div>
    </>
  );
}

function HelpPage() {
  return (
    <>
      <PageTitle
        eyebrow="SUPPORT"
        title="Help & Support"
        body="Guidance for using the NetGuard security console."
      />

      <div className="principles">
        <div className="panel">
          <ShieldCheck/>
          <b>1. Upload a configuration</b>
          <p>
            Upload a supported .txt, .cfg, or .conf configuration file from
            the Upload Configuration page.
          </p>
        </div>

        <div className="panel">
          <Search/>
          <b>2. Review findings</b>
          <p>
            Open the Findings page or a scan's results to inspect evidence,
            severity, controls, and remediation guidance.
          </p>
        </div>

        <div className="panel">
          <Brain/>
          <b>3. Use NetGuard AI</b>
          <p>
            AI explains detected findings and adds context without replacing
            the deterministic compliance engine.
          </p>
        </div>

        <div className="panel">
          <FlaskConical/>
          <b>4. Test changes safely</b>
          <p>
            Use Configuration Simulator to compare a proposed configuration
            against a stored baseline without modifying the original.
          </p>
        </div>
      </div>

      <div className="panel">
        <div className="section-heading">
          <div>
            <span className="eyebrow">WORKFLOW</span>
            <h2>Recommended review flow</h2>
          </div>
        </div>

        <p>
          Upload → Scan → Review Findings → Update Finding Status →
          Review Report → Use AI explanations → Simulate proposed changes.
        </p>
      </div>
    </>
  );
}

function ProfilePage({user}:{user:User}) {
  return (
    <>
      <PageTitle
        eyebrow="OPERATOR PROFILE"
        title="Profile"
        body="Your authenticated NetGuard operator profile."
      />

      <div className="panel">
        <div className="profile-header">
          <div className="profile-icon">
            <UserCircle size={52}/>
          </div>

          <div>
            <span className="eyebrow">NETGUARD OPERATOR</span>
            <h2>{user.full_name}</h2>
            <p>{user.email}</p>
          </div>
        </div>
      </div>

      <div className="panel">
        <div className="section-heading">
          <div>
            <span className="eyebrow">ACCOUNT DETAILS</span>
            <h2>Profile information</h2>
          </div>
        </div>

        <div className="metadata">
          <span>
            FULL NAME
            <strong>{user.full_name}</strong>
          </span>

          <span>
            EMAIL ADDRESS
            <strong>{user.email}</strong>
          </span>

          <span>
            OPERATOR ID
            <strong>#{user.id}</strong>
          </span>

          <span>
            ACCESS
            <strong>Authenticated</strong>
          </span>
        </div>
      </div>
    </>
  );
}
function FunctionalSettings({user,onLogout,theme,setTheme}:{user:User;onLogout:()=>Promise<void>;theme:Theme;setTheme:(theme:Theme)=>void}){
 const [density,setDensity]=useState(localStorage.getItem('netguard_density')||'comfortable');
 const [motion,setMotion]=useState(localStorage.getItem('netguard_reduced_motion')==='true');
 const [saved,setSaved]=useState(false);const [busy,setBusy]=useState(false);const [err,setErr]=useState('');
 const [providerStatus,setProviderStatus]=useState<any>();
 useEffect(()=>{document.documentElement.dataset.density=density},[density]);
 useEffect(()=>{document.documentElement.dataset.reducedMotion=String(motion)},[motion]);
 useEffect(()=>{api.aiProviders().then(setProviderStatus).catch(()=>setProviderStatus(undefined))},[]);
 function save(){localStorage.setItem('netguard_theme',theme);localStorage.setItem('netguard_density',density);localStorage.setItem('netguard_reduced_motion',String(motion));applyTheme(theme);document.documentElement.dataset.density=density;document.documentElement.dataset.reducedMotion=String(motion);window.dispatchEvent(new Event('netguard-theme-change'));setSaved(true);setTimeout(()=>setSaved(false),2200)}
 function reset(){setTheme('dark');setDensity('comfortable');setMotion(false);localStorage.setItem('netguard_theme','dark');localStorage.removeItem('netguard_density');localStorage.removeItem('netguard_reduced_motion');document.documentElement.dataset.density='comfortable';document.documentElement.dataset.reducedMotion='false'}
 async function refreshProviders(){setErr('');try{setProviderStatus(await api.aiProviders())}catch(e){setErr(errorMessage(e))}}
 async function allSessions(){setBusy(true);setErr('');try{await api.auth.logoutAll();await onLogout()}catch(e){setErr(errorMessage(e))}finally{setBusy(false)}}
 const llama=providerStatus?.llama_3_2;
 return <><PageTitle eyebrow="ACCOUNT SETTINGS" title="Settings" body="Control interface preferences locally and review AI-provider availability."/><div className="settings-grid"><section className="panel"><div className="section-heading"><div><span className="eyebrow">APPEARANCE</span><h2>Interface preferences</h2></div><Badge tone="neutral">Browser-local</Badge></div><div className="setting-row appearance-select-row"><div><b>Appearance</b><p>Choose how NetGuard should look.</p></div><select aria-label="Appearance theme" value={theme} onChange={e=>setTheme(e.target.value as Theme)}><option value="dark">Dark</option><option value="light">Light</option><option value="system">System</option></select></div><div className="setting-row"><div><b>Interface density</b><p>Adjust spacing across the console.</p></div><select value={density} onChange={e=>setDensity(e.target.value)}><option value="comfortable">Comfortable</option><option value="compact">Compact</option></select></div><div className="setting-row"><div><b>Reduced motion</b><p>Limit non-essential interface animation.</p></div><button className={`toggle ${motion?'on':''}`} aria-pressed={motion} onClick={()=>setMotion(!motion)}><span/></button></div><div className="setting-row"><div><b>Llama 3.2</b><p>Open-source Llama inference via Cloudflare Workers AI. When the daily free allocation is exhausted, NetGuard disables this provider automatically until the 00:00 UTC reset.</p>{llama?.detail&&<small className={llama.available?'saved':'field-hint'}>{llama.detail}</small>}{llama?.disabled_until&&<small className="field-hint">Available again after {fmt(llama.disabled_until)}</small>}</div><div className="toolbar"><Badge tone={llama?.available?'green':'neutral'}>{llama?.available?'Available':llama?.quota_exhausted?'Daily quota used':'Unavailable'}</Badge><button className="secondary" onClick={()=>void refreshProviders()}>Refresh status</button></div></div><div className="settings-actions"><button className="secondary" onClick={reset}>Reset preferences</button><button className="primary" onClick={save}>Save preferences</button>{saved&&<span className="saved">Saved locally</span>}</div></section><section className="panel"><div className="section-heading"><div><span className="eyebrow">SECURITY & SESSIONS</span><h2>Account protection</h2></div><Badge tone="green">Authenticated</Badge></div><div className="setting-row"><div><b>Current account</b><p>{user.email}</p></div><span className="account-id">ID {user.id}</span></div><div className="setting-row"><div><b>Session control</b><p>Log out all active sessions using the authenticated backend endpoint.</p></div><button className="secondary" disabled={busy} onClick={allSessions}>{busy?'Signing out…':'Log out all sessions'}</button></div>{err&&<ErrorBox message={err}/>}<div className="security-note"><ShieldCheck size={17}/><span>Session cookies remain HttpOnly and are never read by this interface.</span></div></section></div></>
}
const helpTopics=[['What is NetGuard?','NetGuard is an evidence-led configuration security console. It uses the backend compliance engine as the source of truth for vendor detection, findings, scores, remediation, and reports.'],['How the workflow works','Upload configuration → Vendor detection → Compliance scan → Findings → AI explanation → Report. Each step is backed by the authenticated backend and uses your real configuration data.'],['Severity, security score, and compliance','High, Medium, and Low describe deterministic finding severity. Security Score is a 0–100 weighted posture score where higher is safer; the current general compliance score uses the same weighted heuristic. Neither is generated in the frontend.'],['Using Findings and status updates','Select a scan in Findings, filter by severity or status, and expand a finding to review what is wrong, evidence, framework, control, and remediation. Change status to Open, In Progress, or Resolved; the update is saved through the backend.'],['Configuration Simulator','Choose an uploaded configuration as the baseline, paste a proposed configuration, and run a what-if analysis. The original stored configuration is never modified.'],['AI providers','None skips explanation generation. Llama 3.2 uses Cloudflare Workers AI and is automatically disabled for the rest of the UTC day if the free daily neuron allocation is exhausted. NVIDIA NIM uses hosted inference. AI explains findings NetGuard has already detected; it does not create or change findings or scores.'],['Common problems','Use a supported file extension. Single-device configs are limited to 5 MB; a detectable single-file multi-device bundle or multi-file batch may total up to 100 MB. A session-expired message means you should sign in again.'],['Upload limitations and privacy','Only .txt, .cfg, and .conf files are accepted. New uploads are encrypted before persistent storage; hosted AI receives only finding-level data and NetGuard redacts recognized secret patterns before hosted inference.']];
function FunctionalHelp(){const [query,setQuery]=useState('');const [open,setOpen]=useState<number|null>(null);const topics=helpTopics.filter(([title,body])=>(title+' '+body).toLowerCase().includes(query.toLowerCase()));return <><PageTitle eyebrow="SUPPORT CENTRE" title="Help & Support" body="Understand the NetGuard workflow, outputs, and safe review practices."/><div className="help-search"><Search size={17}/><input aria-label="Search help" placeholder="Search the NetGuard help centre…" value={query} onChange={e=>setQuery(e.target.value)}/></div><div className="help-grid">{topics.map(([title,body],i)=><article className={`help-card ${open===i?'expanded':''}`} key={title}><button onClick={()=>setOpen(open===i?null:i)} aria-expanded={open===i}><span>{title}</span><ChevronDown size={16}/></button>{open===i&&<p>{body}</p>}</article>)}</div>{!topics.length&&<Empty title="No help topics match your search." body="Try a different term such as upload, score, AI, or simulator."/>}</>}
function FunctionalProfile({user,onLogout}:{user:User;onLogout:()=>Promise<void>}){const [busy,setBusy]=useState(false);const [err,setErr]=useState('');const [passwordOpen,setPasswordOpen]=useState(false);const [passwordBusy,setPasswordBusy]=useState(false);const [passwordSuccess,setPasswordSuccess]=useState('');const [passwordError,setPasswordError]=useState('');const [values,setValues]=useState({current_password:'',new_password:'',confirm_password:''});const [visible,setVisible]=useState({current:false,new:false,confirm:false});async function all(){setBusy(true);setErr('');try{await api.auth.logoutAll();await onLogout()}catch(e){setErr(errorMessage(e))}finally{setBusy(false)}}function closePassword(){if(passwordBusy)return;setPasswordOpen(false);setPasswordError('');setPasswordSuccess('');setValues({current_password:'',new_password:'',confirm_password:''})}async function submitPassword(e:React.FormEvent){e.preventDefault();setPasswordError('');setPasswordSuccess('');if(!values.current_password||!values.new_password||!values.confirm_password){setPasswordError('All password fields are required.');return}if(values.new_password.length<8){setPasswordError('New password must be at least 8 characters.');return}if(values.new_password!==values.confirm_password){setPasswordError('New password and confirmation must match.');return}setPasswordBusy(true);try{await api.auth.changePassword({current_password:values.current_password,new_password:values.new_password});setValues({current_password:'',new_password:'',confirm_password:''});setPasswordSuccess('Password changed successfully.');setTimeout(()=>{setPasswordOpen(false);setPasswordSuccess('')},1600)}catch(e){setPasswordError(errorMessage(e))}finally{setPasswordBusy(false)}}const field=(key:'current_password'|'new_password'|'confirm_password',label:string,showKey:'current'|'new'|'confirm')=><label>{label}<span className="password-field"><input type={visible[showKey]?'text':'password'} value={values[key]} onChange={e=>setValues({...values,[key]:e.target.value})} autoComplete={key==='current_password'?'current-password':'new-password'} disabled={passwordBusy}/><button type="button" aria-label={visible[showKey]?`Hide ${label}`:`Show ${label}`} onClick={()=>setVisible({...visible,[showKey]:!visible[showKey]})}>{visible[showKey]?<EyeOff size={16}/>:<Eye size={16}/>}</button></span></label>;return <><PageTitle eyebrow="OPERATOR PROFILE" title="Profile" body="Your authenticated NetGuard account and session controls."/><div className="panel profile-hero"><div className="profile-header"><div className="profile-icon"><UserCircle size={52}/></div><div><span className="eyebrow">NETGUARD OPERATOR</span><h2>{user.full_name}</h2><p>{user.email}</p></div></div><Badge tone="green">Authenticated</Badge></div><div className="panel"><div className="section-heading"><div><span className="eyebrow">ACCOUNT DETAILS</span><h2>Identity and access</h2></div></div><div className="metadata"><span>FULL NAME<strong>{user.full_name}</strong></span><span>EMAIL ADDRESS<strong>{user.email}</strong></span><span>OPERATOR ID<strong>{user.id}</strong></span><span>AUTHENTICATION<strong>Session active</strong></span></div><div className="profile-actions"><NavLink className="secondary" to="/settings"><Settings size={16}/>Open settings</NavLink><button className="secondary" onClick={()=>{setPasswordOpen(true);setPasswordError('');setPasswordSuccess('')}}>Change password</button><button className="secondary" disabled={busy} onClick={all}>{busy?'Signing out…':'Log out all sessions'}</button></div>{passwordOpen&&<div className="password-panel"><div className="section-heading"><div><span className="eyebrow">ACCOUNT SECURITY</span><h2>Change password</h2></div><button className="icon-btn" onClick={closePassword} aria-label="Close password form">×</button></div><form className="password-form" onSubmit={submitPassword}>{field('current_password','Current password','current')}{field('new_password','New password','new')}{field('confirm_password','Confirm new password','confirm')}{passwordError&&<ErrorBox message={passwordError}/>} {passwordSuccess&&<div className="success-line"><CheckCircle2 size={16}/>{passwordSuccess}</div>}<div className="profile-actions"><button type="button" className="secondary" onClick={closePassword} disabled={passwordBusy}>Cancel</button><button type="submit" className="primary" disabled={passwordBusy}>{passwordBusy?'Changing password…':'Change password'}</button></div></form></div>}{err&&<ErrorBox message={err}/>}</div></>}
type PolicyPack = {
  id: string;
  name: string;
  description: string;
  rule_ids: string[];
};

const POLICY_CONTROLS = [
  ['TELNET-001', 'Telnet prohibited', 'Management Access', 'High'],
  ['SSH-001', 'SSH management required', 'Management Access', 'Medium'],
  ['HTTP-001', 'HTTP management prohibited', 'Management Access', 'High'],
  ['AUTH-001', 'Password encryption required', 'Authentication', 'Medium'],
  ['AUTH-002', 'VTY authentication required', 'Authentication', 'High'],
  ['AUTH-003', 'Enable secret required', 'Authentication', 'High'],
  ['LOG-001', 'System logging required', 'Logging', 'Medium'],
  ['LOG-002', 'Centralized logging required', 'Logging', 'Medium'],
  ['CDP-001', 'CDP restricted', 'Network Discovery', 'Medium'],
  ['INT-001', 'Required interfaces enabled', 'Interfaces', 'Low']
] as const;

function PolicyStudioPage() {
  const [policies, setPolicies] =
    useState<PolicyPack[]>(() => {
      try {
        return JSON.parse(
          localStorage.getItem(
            'netguard_policy_packs'
          ) || '[]'
        );
      } catch {
        return [];
      }
    });

  const [name, setName] = useState('');

  const [description, setDescription] =
    useState('');

  const [selectedRules, setSelectedRules] =
    useState<string[]>([]);

  const [selectedPolicyId, setSelectedPolicyId] =
    useState(()=>sessionStorage.getItem('netguard.policy.selected')||'');

  const [editingPolicyId, setEditingPolicyId] =
    useState('');

  const [scans, setScans] =
    useState<Scan[]>([]);

  const [selectedScan, setSelectedScan] =
    useState(()=>Number(sessionStorage.getItem('netguard.policy.scan')||0));

  const [evaluation, setEvaluation] =
    useState<PolicyEvaluation|undefined>(()=>readSessionState<PolicyEvaluation>('netguard.policy.evaluation'));

  const [busy, setBusy] =
    useState(false);

  const [err, setErr] =
    useState('');

  // --------------------------------------------------
  // LOAD COMPLETED SCANS
  // --------------------------------------------------

  useEffect(() => {
    api.scans
      .list()
      .then((result) => {
        const completed = result.filter(
          (scan) =>
            scan.status === 'Completed'
        );

        setScans(completed);

        if (completed[0]) {
          setSelectedScan(current => current && completed.some(scan=>scan.scan_id===current) ? current : completed[0].scan_id);
        }
      })
      .catch((e) =>
        setErr(errorMessage(e))
      );
  }, []);

  useEffect(()=>{if(selectedPolicyId)sessionStorage.setItem('netguard.policy.selected',selectedPolicyId);if(selectedScan)sessionStorage.setItem('netguard.policy.scan',String(selectedScan));writeSessionState('netguard.policy.evaluation',evaluation)},[selectedPolicyId,selectedScan,evaluation]);

  // --------------------------------------------------
  // SAVE POLICIES TO LOCAL STORAGE
  // --------------------------------------------------

  function persist(
    next: PolicyPack[]
  ) {
    setPolicies(next);

    localStorage.setItem(
      'netguard_policy_packs',
      JSON.stringify(next)
    );
  }

  // --------------------------------------------------
  // RULE SELECTION
  // --------------------------------------------------

  function toggleRule(
    ruleId: string
  ) {
    setSelectedRules((current) =>
      current.includes(ruleId)
        ? current.filter(
            (id) => id !== ruleId
          )
        : [...current, ruleId]
    );
  }

  // --------------------------------------------------
  // CREATE / UPDATE POLICY
  // --------------------------------------------------

  function savePolicy() {
    const cleanName =
      name.trim();

    if (!cleanName) {
      setErr(
        'Give the policy pack a name.'
      );
      return;
    }

    if (
      selectedRules.length === 0
    ) {
      setErr(
        'Select at least one deterministic control.'
      );
      return;
    }

    // EDIT EXISTING POLICY
    if (editingPolicyId) {
      const next =
        policies.map(
          (policy) =>
            policy.id ===
            editingPolicyId
              ? {
                  ...policy,
                  name:
                    cleanName,
                  description:
                    description.trim(),
                  rule_ids:
                    [...selectedRules]
                }
              : policy
        );

      persist(next);

      setSelectedPolicyId(
        editingPolicyId
      );

      setEditingPolicyId('');
    }

    // CREATE NEW POLICY
    else {
      const policy: PolicyPack = {
        id: `${Date.now()}`,
        name: cleanName,
        description:
          description.trim(),
        rule_ids:
          [...selectedRules]
      };

      const next = [
        ...policies,
        policy
      ];

      persist(next);

      setSelectedPolicyId(
        policy.id
      );
    }

    setName('');
    setDescription('');
    setSelectedRules([]);
    setEvaluation(undefined);
    setErr('');
  }

  // --------------------------------------------------
  // EDIT POLICY
  // --------------------------------------------------

  function editPolicy(
    policy: PolicyPack
  ) {
    setEditingPolicyId(
      policy.id
    );

    setSelectedPolicyId(
      policy.id
    );

    setName(
      policy.name
    );

    setDescription(
      policy.description
    );

    setSelectedRules(
      [...policy.rule_ids]
    );

    setEvaluation(undefined);
    setErr('');

    window.scrollTo({
      top: 0,
      behavior: 'smooth'
    });
  }

  function cancelEdit() {
    setEditingPolicyId('');
    setName('');
    setDescription('');
    setSelectedRules([]);
    setErr('');
  }

  // --------------------------------------------------
  // DELETE POLICY
  // --------------------------------------------------

  function deletePolicy(
    id: string
  ) {
    const next =
      policies.filter(
        (policy) =>
          policy.id !== id
      );

    persist(next);

    if (
      selectedPolicyId === id
    ) {
      setSelectedPolicyId('');
      setEvaluation(undefined);
    }

    if (
      editingPolicyId === id
    ) {
      setEditingPolicyId('');
      setName('');
      setDescription('');
      setSelectedRules([]);
    }
  }

  const selectedPolicy =
    policies.find(
      (policy) =>
        policy.id ===
        selectedPolicyId
    );

  // --------------------------------------------------
  // EVALUATE POLICY
  // --------------------------------------------------

  async function evaluate() {
    if (!selectedPolicy || !selectedScan) {
      return;
    }

    setBusy(true);
    setErr('');
    setEvaluation(undefined);

    try {
      const result = await withMinDelay(
        api.scans.evaluatePolicy(
          selectedScan,
          {
            policy_name: selectedPolicy.name,
            rule_ids: selectedPolicy.rule_ids
          }
        ),
        700
      );

      setEvaluation(result);
    } catch (e) {
      setErr(errorMessage(e));
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <PageTitle
        eyebrow="POLICY STUDIO"
        title="Custom compliance policies"
        body="Define organization-specific policy packs using NetGuard's deterministic security controls, then evaluate real scans against them."
      />

      {err && (
        <ErrorBox message={err} />
      )}

      <div className="sim-layout">

        {/* ==========================================
            CREATE / EDIT POLICY
        ========================================== */}

        <section className="panel">

          <div className="section-heading">

            <div>
              <span className="eyebrow">
                DEFINE ONCE
              </span>

              <h2>
                {editingPolicyId
                  ? 'Edit policy pack'
                  : 'Create policy pack'}
              </h2>
            </div>

            <Badge
              tone={
                editingPolicyId
                  ? 'green'
                  : 'neutral'
              }
            >
              {editingPolicyId
                ? 'Editing policy'
                : 'Browser-local MVP'}
            </Badge>

          </div>

          <label>
            Policy name

            <input
              value={name}
              onChange={(e) =>
                setName(
                  e.target.value
                )
              }
              placeholder="Organization Security Baseline"
            />
          </label>

          <label>
            Description

            <input
              value={description}
              onChange={(e) =>
                setDescription(
                  e.target.value
                )
              }
              placeholder="Required controls for managed routers"
            />
          </label>

          <div className="section-heading">

            <div>
              <span className="eyebrow">
                DETERMINISTIC CONTROLS
              </span>

              <h3>
                Select requirements
              </h3>
            </div>

            <Badge tone="neutral">
              {selectedRules.length}
              {' '}
              selected
            </Badge>

          </div>

          <div className="findings">

            {POLICY_CONTROLS.map(
              ([
                ruleId,
                title,
                category,
                severity
              ]) => {
                const active =
                  selectedRules.includes(
                    ruleId
                  );

                return (
                  <article
                    className="finding"
                    key={ruleId}
                  >

                    <div className="finding-head">

                      <div className="finding-id">

                        <input
                          className="policy-checkbox"
                          type="checkbox"
                          checked={active}
                          onChange={() =>
                            toggleRule(
                              ruleId
                            )
                          }
                        />

                        <div>
                          <b>
                            {title}
                          </b>

                          <small>
                            {ruleId}
                            {' · '}
                            {category}
                          </small>
                        </div>

                      </div>

                      <Badge
                        tone={severity}
                      >
                        {severity}
                      </Badge>

                    </div>

                  </article>
                );
              }
            )}

          </div>

          <div className="policy-form-actions">

            {editingPolicyId && (
              <button
                type="button"
                className="secondary"
                onClick={
                  cancelEdit
                }
              >
                Cancel Edit
              </button>
            )}

            <button
              type="button"
              className="primary"
              onClick={
                savePolicy
              }
            >
              <CheckCircle2
                size={16}
              />

              {editingPolicyId
                ? 'Update Policy Pack'
                : 'Save Policy Pack'}
            </button>

          </div>

        </section>

        {/* ==========================================
            POLICY LIBRARY
        ========================================== */}

        <section className="panel">

          <div className="section-heading">

            <div>
              <span className="eyebrow">
                POLICY LIBRARY
              </span>

              <h2>
                Saved policies
              </h2>
            </div>

            <Badge tone="neutral">
              {policies.length}
            </Badge>

          </div>

          {policies.length === 0 ? (
            <Empty
              title="No custom policies yet."
              body="Create your first organization policy pack."
            />
          ) : (
            <div className="policy-library">

              {policies.map(
                (policy) => {
                  const isSelected =
                    selectedPolicyId ===
                    policy.id;

                  return (
                    <article
                      key={
                        policy.id
                      }
                      className={
                        `policy-card ${
                          isSelected
                            ? 'policy-card-selected'
                            : ''
                        }`
                      }
                    >

                      <button
                        type="button"
                        className="policy-card-main"
                        onClick={() => {
                          setSelectedPolicyId(
                            policy.id
                          );

                          setEvaluation(
                            undefined
                          );
                        }}
                      >

                        <div className="policy-card-icon">
                          <ShieldCheck
                            size={21}
                          />
                        </div>

                        <div className="policy-card-content">

                          <div className="policy-card-title">

                            <div>

                              <b>
                                {
                                  policy.name
                                }
                              </b>

                              {policy.description && (
                                <p>
                                  {
                                    policy.description
                                  }
                                </p>
                              )}

                            </div>

                            {isSelected && (
                              <Badge tone="green">
                                Selected
                              </Badge>
                            )}

                          </div>

                          <div className="policy-card-meta">

                            <span>
                              {
                                policy
                                  .rule_ids
                                  .length
                              }
                              {' '}
                              deterministic
                              {' '}
                              control
                              {policy.rule_ids.length !==
                              1
                                ? 's'
                                : ''}
                            </span>

                            <span>
                              Custom policy
                            </span>

                          </div>

                          <div className="policy-rule-preview">

                            {policy.rule_ids
                              .slice(
                                0,
                                4
                              )
                              .map(
                                (
                                  ruleId
                                ) => (
                                  <span
                                    key={
                                      ruleId
                                    }
                                  >
                                    {
                                      ruleId
                                    }
                                  </span>
                                )
                              )}

                            {policy.rule_ids.length >
                              4 && (
                              <span>
                                +
                                {
                                  policy
                                    .rule_ids
                                    .length -
                                  4
                                }
                                {' '}
                                more
                              </span>
                            )}

                          </div>

                        </div>

                      </button>

                      <div className="policy-card-actions">

                        <button
                          type="button"
                          className="policy-action-button"
                          onClick={() =>
                            editPolicy(
                              policy
                            )
                          }
                        >
                          Edit
                        </button>

                        <button
                          type="button"
                          className="policy-delete-button"
                          onClick={() =>
                            deletePolicy(
                              policy.id
                            )
                          }
                        >
                          Delete
                        </button>

                      </div>

                    </article>
                  );
                }
              )}

            </div>
          )}

        </section>

      </div>

      {/* ==========================================
          POLICY EVALUATION
      ========================================== */}

      {selectedPolicy && (
        <section className="panel policy-evaluation-panel">

          <div className="section-heading">

            <div>
              <span className="eyebrow">
                ENFORCE
              </span>

              <h2>
                Evaluate{' '}
                {selectedPolicy.name}
              </h2>
            </div>

            <Badge tone="green">
              Backend verified
            </Badge>

          </div>

          {selectedPolicy.description && (
            <p className="muted">
              {
                selectedPolicy.description
              }
            </p>
          )}

          <div className="toolbar">

            <select
              value={
                selectedScan
              }
              onChange={(e) => {
                setSelectedScan(
                  Number(
                    e.target.value
                  )
                );

                setEvaluation(
                  undefined
                );
              }}
            >

              <option value={0}>
                Select scan
              </option>

              {scans.map(
                (scan) => (
                  <option
                    key={
                      scan.scan_id
                    }
                    value={
                      scan.scan_id
                    }
                  >
                    Scan #
                    {
                      scan.scan_number
                    }
                    {' · '}
                    {
                      scan
                        .configuration
                        ?.vendor ||
                      'Unknown'
                    }
                  </option>
                )
              )}

            </select>

            <button
              className="primary"
              disabled={
                !selectedScan ||
                busy
              }
              onClick={
                evaluate
              }
            >
              {busy
                ? <><RefreshCw className="spin" size={15}/>Evaluating policy…</>
                : 'Evaluate Policy'}
            </button>

          </div>

        </section>
      )}

      {/* ==========================================
          EVALUATION RESULT
      ========================================== */}

      {evaluation && (
        <>

          <section className="panel">

            <div className="section-heading">

              <div>
                <span className="eyebrow">
                  POLICY RESULT
                </span>

                <h2>
                  {
                    evaluation
                      .policy_name
                  }
                  {' · '}
                  Scan #
                  {
                    evaluation
                      .scan_number
                  }
                </h2>
              </div>

              <Badge tone="green">
                Deterministic evaluation
              </Badge>

            </div>

            <div className="metric-grid">

              <div className="metric">

                <small>
                  POLICY COMPLIANCE
                </small>

                <strong>
                  {evaluation.compliance_score === null ? '—' : evaluation.compliance_score + '%'}
                </strong>
                <small>{evaluation.score_basis}</small>

              </div>

              <div className="metric">

                <small>
                  CONTROLS
                </small>

                <strong>
                  {
                    evaluation
                      .total_controls
                  }
                </strong>

              </div>

              <div className="metric">

                <small>
                  PASSED
                </small>

                <strong className="green">
                  {
                    evaluation
                      .passed_controls
                  }
                </strong>

              </div>

              <div className="metric">

                <small>
                  FAILED
                </small>

                <strong className="red">
                  {evaluation.failed_controls}
                </strong>

              </div>

              <div className="metric">
                <small>UNKNOWN</small>
                <strong>{evaluation.unknown_controls}</strong>
              </div>

              <div className="metric">
                <small>NOT APPLICABLE</small>
                <strong>{evaluation.not_applicable_controls}</strong>
              </div>

            </div>

          </section>

          <section className="panel table-wrap">

            <table>

              <thead>
                <tr>
                  <th>
                    CONTROL
                  </th>

                  <th>
                    RULE
                  </th>

                  <th>
                    SEVERITY
                  </th>

                  <th>
                    RESULT
                  </th>

                  <th>
                    FINDINGS
                  </th>
                </tr>
              </thead>

              <tbody>

                {evaluation.results.map(
                  (result) => (
                    <tr
                      key={
                        result.rule_id
                      }
                    >

                      <td>
                        <b>
                          {
                            result.title
                          }
                        </b>

                        <small>{result.control}</small>
                        {result.reason && <small>{result.reason}</small>}
                      </td>

                      <td>
                        {
                          result.rule_id
                        }
                      </td>

                      <td>
                        <Badge
                          tone={
                            result.severity
                          }
                        >
                          {
                            result.severity
                          }
                        </Badge>
                      </td>

                      <td>
                        <Badge
                          tone={
                            result.status === 'Pass'
                              ? 'green'
                              : result.status === 'Fail'
                                ? 'high'
                                : 'neutral'
                          }
                        >
                          {
                            result.status
                          }
                        </Badge>
                      </td>

                      <td>
                        {
                          result.occurrences
                        }
                      </td>

                    </tr>
                  )
                )}

              </tbody>

            </table>

          </section>

        </>
      )}
    </>
  );
}
function App(){const [theme,setTheme]=useState<Theme>((localStorage.getItem("netguard_theme") as Theme)||"dark");const [user,setUser]=useState<any>();const [checking,setChecking]=useState(true);const nav=useNavigate();useEffect(()=>{applyTheme(theme);const media=window.matchMedia('(prefers-color-scheme: light)');const listener=()=>{if(theme==='system')applyTheme('system')};media.addEventListener('change',listener);return()=>media.removeEventListener('change',listener)},[theme]);useEffect(()=>{api.auth.me().then(setUser).catch(()=>setUser(null)).finally(()=>setChecking(false))},[]);if(checking)return <div className="loading full-page"><RefreshCw className="spin"/>Checking secure session…</div>;if(!user)return <Routes><Route path="/login" element={<Auth mode="login" onAuthenticated={setUser}/>}/><Route path="/register" element={<Auth mode="register"/>}/><Route path="*" element={<Navigate to="/login"/>}/></Routes>;const logout=async()=>{await api.auth.logout();for(let i=sessionStorage.length-1;i>=0;i--){const key=sessionStorage.key(i);if(key?.startsWith('netguard.'))sessionStorage.removeItem(key)}setUser(null);nav('/login')};return <Routes><Route path="*" element={<Shell user={user} onLogout={logout}><Routes><Route path="/" element={<Navigate to="/dashboard"/>}/><Route path="/dashboard" element={<DashboardPage/>}/><Route path="/upload" element={<UploadPage/>}/><Route path="/findings" element={<FindingsPage/>}/><Route path="/reports" element={<ReportsPage/>}/><Route path="/history" element={<HistoryPage/>}/><Route path="/simulator" element={<SimulatorPage/>}/><Route
  path="/policies"
  element={<PolicyStudioPage/>}
/><Route
  path="/compare"
  element={<ScanComparisonPage/>}
/><Route path="/ai" element={<AIPage/>}/><Route path="/scans/:scanId" element={<ScanPage/>}/><Route path="/scans/:scanId/report" element={<ReportPage/>}/><Route path="/scans/:scanId/ai" element={<AIPage/>}/><Route path="/settings" element={<FunctionalSettings user={user} onLogout={logout} theme={theme} setTheme={setTheme}/>}/><Route path="/help" element={<FunctionalHelp/>}/><Route path="/profile" element={<FunctionalProfile user={user} onLogout={logout}/>}/><Route path="*" element={<Navigate to="/dashboard"/>}/></Routes></Shell>}/></Routes>}
export default function Root(){return <BrowserRouter><App/></BrowserRouter>}
