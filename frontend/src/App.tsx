import {useEffect,useRef,useState} from 'react';
import {BrowserRouter,useNavigate,useLocation,useParams,Routes,Route,NavLink,Navigate} from 'react-router-dom';
import {ShieldCheck,LayoutDashboard,UploadCloud,Search,FileText,History,FlaskConical,Brain,Settings,LifeBuoy,UserCircle,LogOut,Menu, X,ArrowUpRight,AlertTriangle,CheckCircle2,ChevronDown,Download,RefreshCw,Eye,EyeOff} from 'lucide-react';
import {api,AIMode,Configuration,Dashboard,Finding,FindingStatus,Report,Scan,FindingAIResult,Simulation,errorMessage,type User} from './lib/api';
import './styles.css';

const fmt=(v?:string|number)=>v===undefined||v===null?'—':typeof v==='number'?v.toLocaleString():new Date(v).toLocaleString([], {dateStyle:'medium',timeStyle:'short'});
 type Theme="dark"|"light"|"system"; function applyTheme(theme:Theme){const resolved=theme==="system"?(window.matchMedia("(prefers-color-scheme: light)").matches?"light":"dark"):theme;document.documentElement.dataset.theme=resolved;document.documentElement.dataset.themePreference=theme}
function Badge({children,tone='neutral'}:{children:React.ReactNode;tone?:string}){return <span className={`badge ${tone.toLowerCase().replace(/ /g,'-')}`}>{children}</span>}
function Score({label,value,accent}:{label:string;value?:number;accent:string}){return <div className="score"><div className="score-ring" style={{'--score':`${value??0}%`,'--accent':accent} as React.CSSProperties}><strong>{value??'—'}</strong><span>/100</span></div><div><b>{label}</b><small>Backend verified metric</small></div></div>}
function Empty({title,body='Nothing to show here yet.'}:{title:string;body?:string}){return <div className="empty"><ShieldCheck size={28}/><h3>{title}</h3><p>{body}</p></div>}
function ErrorBox({message}:{message:string}){return <div className="error"><AlertTriangle size={18}/>{message}</div>}
function Shell({user,onLogout,children}:{user:User;onLogout:()=>Promise<void>;children:React.ReactNode}){const [open,setOpen]=useState(false);const [accountOpen,setAccountOpen]=useState(false);const [logoutOpen,setLogoutOpen]=useState(false);const [logoutError,setLogoutError]=useState('');const accountRef=useRef<HTMLDivElement>(null);const nav=useNavigate();const location=useLocation();const initials=user.full_name.split(' ').map(x=>x[0]).slice(0,2).join('').toUpperCase();useEffect(()=>{const close=(e:MouseEvent)=>{if(accountRef.current&&!accountRef.current.contains(e.target as Node))setAccountOpen(false)};const esc=(e:KeyboardEvent)=>{if(e.key==='Escape'){setAccountOpen(false);setLogoutOpen(false)}};document.addEventListener('mousedown',close);document.addEventListener('keydown',esc);return()=>{document.removeEventListener('mousedown',close);document.removeEventListener('keydown',esc)}},[]);const navItems=[['MAIN','/dashboard','Dashboard',LayoutDashboard],['','/upload','Upload Configuration',UploadCloud],['','/findings','Findings',Search],['','/reports','Reports',FileText],['','/history','History',History],['SECURITY INTELLIGENCE','/simulator','Configuration Simulator',FlaskConical],['','/ai','NetGuard AI',Brain],['ACCOUNT','/settings','Settings',Settings],['','/help','Help & Support',LifeBuoy],['','/profile','Profile',UserCircle]] as const;async function confirmLogout(){try{setLogoutError('');await onLogout();setLogoutOpen(false)}catch(e){setLogoutError(errorMessage(e))}}return <div className="app"><aside className={open?'open':''}><NavLink className="brand" to="/dashboard" aria-label="Go to dashboard"><div className="brand-mark"><ShieldCheck/></div><div><b>NETGUARD</b><small>SECURITY CONSOLE</small></div></NavLink><button className="icon-btn mobile-only" onClick={()=>setOpen(false)} aria-label="Close navigation"><X/></button><nav>{navItems.map(([group,to,label,Icon])=><div key={to}>{group&&<div className="nav-label">{group}</div>}<NavLink onClick={()=>setOpen(false)} className={({isActive})=>isActive?'active':''} to={to}><Icon size={17}/>{label}</NavLink></div>)}</nav><button className="logout" onClick={()=>setLogoutOpen(true)}><LogOut size={17}/>Log out</button></aside><main><header><button className="icon-btn mobile-only" onClick={()=>setOpen(true)} aria-label="Open navigation"><Menu/></button><div><span className="eyebrow">SECURITY OPERATIONS</span><h2>{location.pathname.includes('dashboard')?'Overview':'NetGuard Console'}</h2></div><div className="account-wrap" ref={accountRef}><button className="account-button" aria-expanded={accountOpen} aria-haspopup="menu" onClick={()=>setAccountOpen(x=>!x)}><span className="avatar">{initials}</span><span className="account-name">{user.full_name}</span><ChevronDown size={14} className={accountOpen?'rotate':''}/></button>{accountOpen&&<div className="account-menu" role="menu"><div className="account-menu-head"><b>{user.full_name}</b><small>{user.email}</small></div><NavLink to="/profile" onClick={()=>setAccountOpen(false)} role="menuitem"><UserCircle size={16}/>Profile</NavLink><NavLink to="/settings" onClick={()=>setAccountOpen(false)} role="menuitem"><Settings size={16}/>Settings</NavLink><NavLink to="/help" onClick={()=>setAccountOpen(false)} role="menuitem"><LifeBuoy size={16}/>Help & Support</NavLink><button onClick={()=>{setAccountOpen(false);setLogoutOpen(true)}} role="menuitem"><LogOut size={16}/>Log out</button></div>}</div></header><div className="content">{children}</div></main>{logoutOpen&&<div className="modal-backdrop" role="presentation" onMouseDown={e=>{if(e.target===e.currentTarget){setLogoutOpen(false);setLogoutError('')}}}><div className="modal" role="dialog" aria-modal="true" aria-labelledby="logout-title"><div className="modal-icon"><LogOut/></div><h2 id="logout-title">Log out of NetGuard?</h2><p>You will need to sign in again to access your account.</p>{logoutError&&<ErrorBox message={logoutError}/>}<div className="modal-actions"><button className="secondary" onClick={()=>setLogoutOpen(false)}>Cancel</button><button className="danger" onClick={confirmLogout}>Log out</button></div></div></div>}</div>}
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
function DashboardPage(){const [data,setData]=useState<Dashboard>();const [err,setErr]=useState('');useEffect(()=>{api.scans.dashboard().then(setData).catch(e=>setErr(errorMessage(e)))},[]);return <><PageTitle eyebrow="COMMAND CENTER" title="Operational overview" body="A live view of your configuration security posture." action={<NavLink className="primary" to="/upload"><UploadCloud size={17}/>Upload configuration</NavLink>}/>{err&&<ErrorBox message={err}/>} {!data?<div className="loading"><RefreshCw className="spin"/>Loading dashboard…</div>:<><div className="metric-grid"><div className="metric"><small>TOTAL SCANS</small><strong>{data.total_scans}</strong><span><ArrowUpRight/>All time</span></div><div className="metric"><small>TOTAL FINDINGS</small><strong>{data.total_findings}</strong><span className="warning"><AlertTriangle/>Across all scans</span></div><div className="metric"><small>HIGH FINDINGS</small><strong className="red">{data.high_findings}</strong><span>Prioritize remediation</span></div><div className="metric"><small>LATEST STATUS</small><strong className="green">{data.latest_scan?.status||'—'}</strong><span>{data.latest_scan?fmt(data.latest_scan.completed_at):'No completed scans'}</span></div></div><section className="panel hero-panel"><div><span className="eyebrow">LATEST SECURITY SCAN</span><h2>{data.latest_scan?'Scan #'+data.latest_scan.scan_number:'Your first scan is one upload away'}</h2><p>{data.latest_scan?'Review evidence, resolve findings, and generate an executive-ready report.':'Upload a .cfg, .conf, or .txt file to begin deterministic analysis.'}</p>{data.latest_scan&&<NavLink className="text-link" to={`/scans/${data.latest_scan.scan_id}`}>Open scan details <ArrowUpRight size={15}/></NavLink>}</div><div className="score-row"><Score label="Risk score" value={data.latest_scan?.risk_score} accent="#ef6a5b"/><Score label="Compliance" value={data.latest_scan?.compliance_score} accent="#63d8a4"/></div></section><div className="section-heading"><h2>Operator principles</h2><span>Built for evidence, not noise</span></div><div className="principles"><div><ShieldCheck/><b>Deterministic source of truth</b><p>NetGuard’s compliance engine owns findings and scores.</p></div><div><Search/><b>Evidence-led review</b><p>Every issue connects to evidence, remediation, and a control.</p></div><div><Brain/><b>Explainable intelligence</b><p>AI adds context after detection—never invented findings.</p></div></div></>}</>}
function UploadPage(){const [file,setFile]=useState<File>();const [drag,setDrag]=useState(false);const [result,setResult]=useState<any>();const [mode,setMode]=useState<AIMode>('NVIDIA NIM');const [busy,setBusy]=useState(false);const [err,setErr]=useState('');const nav=useNavigate();function choose(f?:File){if(!f)return;if(!['.txt','.cfg','.conf'].some(x=>f.name.toLowerCase().endsWith(x))){setErr('Use a .txt, .cfg, or .conf file.');return}if(f.size>5*1024*1024){setErr('The file is larger than the 5 MB limit.');return}setErr('');setFile(f)}async function upload(){if(!file)return;setBusy(true);try{setResult(await api.configurations.upload(file))}catch(e){setErr(errorMessage(e))}finally{setBusy(false)}}async function scan(){if(!result)return;setBusy(true);try{const s=await api.scans.create(result.configuration_id,mode);nav(`/scans/${s.scan_id}`)}catch(e){setErr(errorMessage(e))}finally{setBusy(false)}}return <><PageTitle eyebrow="INGEST CONFIGURATION" title="Upload a configuration" body="Bring a device configuration into the evidence pipeline."/><div className="upload-layout"><div className="panel"><div className={`dropzone ${drag?'drag':''}`} onDragOver={e=>{e.preventDefault();setDrag(true)}} onDragLeave={()=>setDrag(false)} onDrop={e=>{e.preventDefault();setDrag(false);choose(e.dataTransfer.files[0])}}><UploadCloud size={36}/><h3>{file?file.name:'Drop configuration here'}</h3><p>{file?`${(file.size/1024).toFixed(1)} KB ready for validation`:'TXT, CFG, or CONF · maximum 5 MB'}</p><label className="secondary">Browse files<input type="file" accept=".txt,.cfg,.conf" hidden onChange={e=>choose(e.target.files?.[0])}/></label></div>{err&&<ErrorBox message={err}/>} {!result&&file&&<button className="primary full" onClick={upload} disabled={busy}>{busy?'Validating and uploading…':'Upload configuration'}</button>}</div>{result&&<div className="panel result-panel"><div className="success-line"><CheckCircle2/>Upload verified</div><h2>{result.filename}</h2><div className="metadata"><span>SIZE<strong>{(result.file_size/1024).toFixed(1)} KB</strong></span><span>VENDOR<strong>{result.detected_vendor||'Unknown'}</strong></span><span>CONFIGURATION ID<strong>#{result.configuration_id}</strong></span><span>SHA-256<strong className="hash">{result.file_hash}</strong></span></div><div className="provider"><span className="eyebrow">EXPLANATION PROVIDER</span>{(['NVIDIA NIM','Local Llama','None'] as AIMode[]).map(x=><button className={mode===x?'selected':''} key={x} onClick={()=>setMode(x)}><span className="radio"/>{x}{x==='NVIDIA NIM'&&<Badge tone="green">Recommended</Badge>}</button>)}</div><button className="primary full" onClick={scan} disabled={busy}>{busy?'Starting scan…':'Start security scan'}<ArrowUpRight size={17}/></button></div>}</div></>}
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
          className="finding"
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
        <div className="loading">
          <RefreshCw className="spin" />
          Loading scan…
        </div>
      ) : (
        <>
          <PageTitle
            eyebrow={`SCAN #${scan.scan_number} · ${scan.status}`}
            title="Security results"
            body={`${scan.configuration?.vendor || 'Configuration'} · ${scan.ai_mode} explanation layer`}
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

          <div className="metric-grid result-metrics">
            <div className="metric">
              <small>RISK SCORE</small>
              <strong className="red">
                {scan.risk_score ?? '—'}
              </strong>
              <span>Lower is safer</span>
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
              <span>{scan.ai_mode} selected</span>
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
  const [scans,setScans]=useState<Scan[]>([]);const [err,setErr]=useState('');useEffect(()=>{api.scans.list().then(setScans).catch(e=>setErr(errorMessage(e)))},[]);return <><PageTitle eyebrow="AUDIT TRAIL" title="Scan history" body="Every completed and in-progress assessment in newest-first order."/>{err&&<ErrorBox message={err}/>}<div className="panel table-wrap"><table><thead><tr><th>SCAN</th><th>CONFIGURATION</th><th>STATUS</th><th>SCORES</th><th>FINDINGS</th><th>COMPLETED</th></tr></thead><tbody>{scans.map(s=><tr key={s.scan_id} onClick={()=>nav(`/scans/${s.scan_id}`)}><td><b>#{s.scan_number}</b><small>{s.ai_mode}</small></td><td>{s.configuration?.vendor||'—'}<small>ID {s.configuration?.configuration_id||'—'}</small></td><td><Badge tone={s.status==='Completed'?'green':s.status==='Failed'?'high':'yellow'}>{s.status}</Badge></td><td>{s.risk_score??'—'} / {s.compliance_score??'—'}<small>Risk / Compliance</small></td><td>{s.total_findings??0}<small>{s.high_findings??0} high</small></td><td>{fmt(s.completed_at)}</td></tr>)}</tbody></table>{!scans.length&&<Empty title="No security scans have been completed yet." body="Upload a configuration to create your first scan."/>}</div></>}
function ReportPage(){const {scanId}=useParams();const [report,setReport]=useState<Report>();const [err,setErr]=useState('');useEffect(()=>{api.scans.report(Number(scanId)).then(setReport).catch(e=>setErr(errorMessage(e)))},[scanId]);if(!report)return <>{err&&<ErrorBox message={err}/>}<div className="loading"><RefreshCw className="spin"/>Generating report…</div></>;return <><PageTitle eyebrow="EXECUTIVE REPORT" title={`Scan #${report.report.scan_number} report`} body={`${report.configuration?.filename||'Configuration'} · generated ${fmt(report.report.generated_at)}`} action={<button className="secondary" onClick={()=>window.print()}><Download size={16}/>Print / save PDF</button>}/><div className="report-head panel"><div><Badge tone="green">{report.report.status}</Badge><h2>{report.configuration?.vendor||'Unknown vendor'}</h2><p>{report.report.ai_mode} explanation layer · Source of truth: deterministic engine</p></div><div className="score-row"><Score label="Risk" value={report.scores.risk_score} accent="#ef6a5b"/><Score label="Compliance" value={report.scores.compliance_score} accent="#63d8a4"/></div></div><div className="metric-grid"><div className="metric"><small>TOTAL FINDINGS</small><strong>{report.summary.total_findings}</strong></div><div className="metric"><small>HIGH</small><strong className="red">{report.summary.high_findings}</strong></div><div className="metric"><small>MEDIUM</small><strong>{report.summary.medium_findings}</strong></div><div className="metric"><small>LOW</small><strong className="green">{report.summary.low_findings}</strong></div></div><div className="section-heading"><h2>Finding register</h2></div><Findings
  scanId={report.report.scan_id}
  findings={report.findings}
/></>}
function Configs({onSelect}:{onSelect:(c:Configuration)=>void}){const [items,setItems]=useState<Configuration[]>([]);useEffect(()=>{api.configurations.list().then(setItems).catch(()=>{})},[]);return <div className="config-list">{items.map(c=><button className="config-item" key={c.id} onClick={()=>onSelect(c)}><FileText size={18}/><span><b>{c.filename}</b><small>{c.detected_vendor||'Unknown'} · {fmt(c.created_at)}</small></span><ArrowUpRight size={15}/></button>)}{!items.length&&<Empty title="No configurations uploaded yet." body="Upload a configuration to use the simulator."/>}</div>}
function SimulatorPage(){const [config,setConfig]=useState<Configuration>();const [text,setText]=useState('');const [result,setResult]=useState<Simulation>();const [busy,setBusy]=useState(false);const [err,setErr]=useState('');async function run(){if(!config?.id)return;setBusy(true);try{setResult(await api.simulator.run(config.id,text))}catch(e){setErr(errorMessage(e))}finally{setBusy(false)}}return <><PageTitle eyebrow="SECURITY INTELLIGENCE" title="Configuration simulator" body="Test a proposed configuration safely. Stored configurations are never modified."/><div className="sim-layout"><div className="panel"><span className="eyebrow">1 · SELECT BASELINE</span><Configs onSelect={c=>{setConfig(c);setText('');setResult(undefined)}}/>{config&&<div className="selected-config"><CheckCircle2/> Baseline: <b>{config.filename}</b></div>}</div><div className="panel editor-panel"><span className="eyebrow">2 · SIMULATE CHANGE</span><textarea value={text} onChange={e=>setText(e.target.value)} placeholder="Paste the proposed configuration here…"/><button className="primary" disabled={!config||!text||busy} onClick={run}>{busy?'Running simulation…':'Run simulation'}<FlaskConical size={16}/></button></div></div>{err&&<ErrorBox message={err}/>} {result&&<div className="simulation-result"><div className="sim-banner"><FlaskConical/><div><b>Simulation result</b><span>This is a what-if analysis. No stored configuration was changed.</span></div></div><div className="metric-grid"><div className="metric"><small>BASELINE RISK</small><strong>{result.baseline.risk_score}</strong><span>Simulated: {result.simulated.risk_score}</span></div><div className="metric"><small>BASELINE COMPLIANCE</small><strong>{result.baseline.compliance_score}</strong><span>Simulated: {result.simulated.compliance_score}</span></div><div className="metric"><small>RESOLVED</small><strong className="green">{result.findings.resolved.length}</strong></div><div className="metric"><small>NEW FINDINGS</small><strong className="red">{result.findings.new.length}</strong></div></div><div className="panel diff"><span className="eyebrow">CONFIGURATION DIFF</span><pre>{result.configuration_diff.unified_diff.join('\n')||'No changes detected.'}</pre></div></div>}</>}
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
function cleanAI(text:string){return text.replace(/^#{1,6}\s*/gm,'').replace(/\*\*(.*?)\*\*/g,'$1').trim()}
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
  const [guideStep, setGuideStep] = useState(1);

  const [err, setErr] = useState('');

  // Load scans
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

  // Load findings for selected scan
  useEffect(() => {
    if (!selected) {
      setFindings([]);
      setSelectedFinding(0);
      setData(undefined);
      setGuideOpen(false);
      return;
    }

    setErr('');
    setData(undefined);
    setSelectedFinding(0);
    setGuideOpen(false);
    setGuideStep(1);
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
      .finally(() =>
        setLoadingFindings(false)
      );
  }, [selected]);

  // Load AI explanation only for selected finding
  useEffect(() => {
    if (!selected || !selectedFinding) {
      setData(undefined);
      return;
    }

    setErr('');
    setData(undefined);
    setGuideOpen(false);
    setGuideStep(1);
    setLoadingAI(true);

    api.scans
      .findingAI(
        selected,
        selectedFinding
      )
      .then(setData)
      .catch((e) => {
        setData(undefined);
        setErr(errorMessage(e));
      })
      .finally(() =>
        setLoadingAI(false)
      );
  }, [selected, selectedFinding]);

  const selectedScan = scans.find(
    (scan) =>
      scan.scan_id === selected
  );

  const selectedFindingData = findings.find(
    (finding) =>
      finding.finding_id === selectedFinding
  );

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

  function openGuide() {
    setGuideStep(1);
    setGuideOpen(true);
  }

  function nextGuideStep() {
    setGuideStep((step) =>
      Math.min(step + 1, 4)
    );
  }

  function previousGuideStep() {
    setGuideStep((step) =>
      Math.max(step - 1, 1)
    );
  }

  return (
    <>
      <PageTitle
        eyebrow="NETGUARD AI"
        title="Explain the evidence"
        body="NetGuard detects findings deterministically. AI explains only the finding you choose."
      />

      <div className="toolbar">
        <select
          value={selected}
          onChange={(e) => {
            setSelected(
              Number(e.target.value)
            );
            setGuideOpen(false);
            setGuideStep(1);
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
              Scan #{scan.scan_number} ·{' '}
              {scan.ai_mode}
            </option>
          ))}
        </select>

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
            setGuideStep(1);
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
              {finding.rule_id} ·{' '}
              {finding.title}
            </option>
          ))}
        </select>

        {selectedScan && (
          <Badge tone="green">
            Provider: {selectedScan.ai_mode}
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
        <div className="loading">
          <RefreshCw className="spin" />
          Generating explanation…
        </div>
      ) : !data ? (
        <Empty
          title="Select a finding to generate an explanation."
        />
      ) : (
        <div className="ai-list">

          {/* AI EXPLANATION */}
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

            <div className="ai-section">
              <span className="eyebrow">
                WHAT IS WRONG
              </span>

              <p>
                {data.analysis.what_is_wrong}
              </p>
            </div>

            <div className="ai-section">
              <span className="eyebrow">
                WHY IT MATTERS
              </span>

              <p>
                {whyItMatters}
              </p>
            </div>

            <div className="ai-section">
              <span className="eyebrow">
                RECOMMENDED FIX
              </span>

              <p>
                {recommendedFix}
              </p>
            </div>

            <div className="ai-section">
              <span className="eyebrow">
                VERIFICATION
              </span>

              <p>
                {verification}
              </p>
            </div>

            {data.analysis.evidence && (
              <div className="ai-section">
                <span className="eyebrow">
                  EVIDENCE
                </span>

                <p>
                  {cleanAI(
                    data.analysis.evidence
                  )}
                </p>
              </div>
            )}

            <button
              className="primary"
              onClick={openGuide}
            >
              Guide Me Through the Fix
              <ArrowUpRight size={17} />
            </button>
          </article>

          {/* GUIDED REMEDIATION */}
          {guideOpen && (
            <article className="panel ai-card">

              <div className="section-heading">
                <div>
                  <span className="eyebrow">
                    GUIDED REMEDIATION
                  </span>

                  <h2>
                    Step {guideStep} of 4
                  </h2>
                </div>

                <Badge tone="neutral">
                  {data.rule_id}
                </Badge>
              </div>

              {guideStep === 1 && (
                <>
                  <div className="ai-section">
                    <span className="eyebrow">
                      STEP 1 · REVIEW THE ISSUE
                    </span>

                    <h3>
                      Understand what NetGuard detected
                    </h3>

                    <p>
                      {data.analysis.what_is_wrong}
                    </p>
                  </div>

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
                </>
              )}

              {guideStep === 2 && (
                <>
                  <div className="ai-section">
                    <span className="eyebrow">
                      STEP 2 · APPLY THE FIX
                    </span>

                    <h3>
                      Recommended remediation
                    </h3>

                    <p>
                      {recommendedFix}
                    </p>
                  </div>

                  {selectedFindingData?.remediation && (
                    <div className="ai-section">
                      <span className="eyebrow">
                        DETERMINISTIC GUIDANCE
                      </span>

                      <p>
                        {selectedFindingData.remediation}
                      </p>
                    </div>
                  )}
                </>
              )}

              {guideStep === 3 && (
                <div className="ai-section">
                  <span className="eyebrow">
                    STEP 3 · VERIFY
                  </span>

                  <h3>
                    Confirm the issue is resolved
                  </h3>

                  <p>
                    {verification}
                  </p>

                  <p className="muted">
                    NetGuard does not assume that a
                    remediation has succeeded. The
                    configuration should be checked
                    again after the proposed change.
                  </p>
                </div>
              )}

              {guideStep === 4 && (
                <>
                  <div className="ai-section">
                    <span className="eyebrow">
                      STEP 4 · TEST SAFELY
                    </span>

                    <h3>
                      Validate before deployment
                    </h3>

                    <p>
                      Test the proposed configuration
                      in NetGuard's Configuration
                      Simulator before applying it to
                      the real device.
                    </p>
                  </div>

                  <button
                    className="primary"
                    onClick={() =>
                      nav('/simulator')
                    }
                  >
                    Open Configuration Simulator
                    <FlaskConical size={17} />
                  </button>
                </>
              )}

              <div className="modal-actions">

                <button
                  className="secondary"
                  onClick={() => {
                    setGuideOpen(false);
                    setGuideStep(1);
                  }}
                >
                  Close
                </button>

                {guideStep > 1 && (
                  <button
                    className="secondary"
                    onClick={
                      previousGuideStep
                    }
                  >
                    Back
                  </button>
                )}

                {guideStep < 4 && (
                  <button
                    className="primary"
                    onClick={nextGuideStep}
                  >
                    Mark Complete & Next
                    <ArrowUpRight size={16} />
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
  const [selectedScan, setSelectedScan] = useState<number>(0);
  const [findings, setFindings] = useState<Finding[]>([]);
  const [statusFilter, setStatusFilter] = useState<string>('All');
  const [severityFilter, setSeverityFilter] = useState<string>('All');
  const [err, setErr] = useState('');


  useEffect(() => {
    api.scans.list()
      .then((data) => {
        setScans(data);

        if (data.length > 0) {
          setSelectedScan(data[0].scan_id);
        }
      })
      .catch((e) => setErr(errorMessage(e)));
  }, []);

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
              Scan {scan.scan_number} · {scan.ai_mode}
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
  const [selectedScan, setSelectedScan] = useState<number>(0);
  const [report, setReport] = useState<Report>();
  const [err, setErr] = useState('');

  useEffect(() => {
    api.scans.list()
      .then((data) => {
        setScans(data);

        if (data.length > 0) {
          setSelectedScan(data[0].scan_id);
        }
      })
      .catch((e) => setErr(errorMessage(e)));
  }, []);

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
              Scan {scan.scan_number} · {scan.ai_mode}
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
                label="Risk"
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
 useEffect(()=>{document.documentElement.dataset.density=density},[density]);
 useEffect(()=>{document.documentElement.dataset.reducedMotion=String(motion)},[motion]);
 function save(){localStorage.setItem('netguard_theme',theme);localStorage.setItem('netguard_density',density);localStorage.setItem('netguard_reduced_motion',String(motion));applyTheme(theme);document.documentElement.dataset.density=density;document.documentElement.dataset.reducedMotion=String(motion);window.dispatchEvent(new Event('netguard-theme-change'));setSaved(true);setTimeout(()=>setSaved(false),2200)}
 function reset(){setTheme('dark');setDensity('comfortable');setMotion(false);localStorage.setItem('netguard_theme','dark');localStorage.removeItem('netguard_density');localStorage.removeItem('netguard_reduced_motion');document.documentElement.dataset.density='comfortable';document.documentElement.dataset.reducedMotion='false'}
 async function allSessions(){setBusy(true);setErr('');try{await api.auth.logoutAll();await onLogout()}catch(e){setErr(errorMessage(e))}finally{setBusy(false)}}
 return <><PageTitle eyebrow="ACCOUNT SETTINGS" title="Settings" body="Control interface preferences locally and manage your authenticated sessions."/><div className="settings-grid"><section className="panel"><div className="section-heading"><div><span className="eyebrow">APPEARANCE</span><h2>Interface preferences</h2></div><Badge tone="neutral">Browser-local</Badge></div><div className="setting-row appearance-select-row"><div><b>Appearance</b><p>Choose how NetGuard should look.</p></div><select aria-label="Appearance theme" value={theme} onChange={e=>setTheme(e.target.value as Theme)}><option value="dark">Dark</option><option value="light">Light</option><option value="system">System</option></select></div><div className="setting-row"><div><b>Interface density</b><p>Adjust spacing across the console.</p></div><select value={density} onChange={e=>setDensity(e.target.value)}><option value="comfortable">Comfortable</option><option value="compact">Compact</option></select></div><div className="setting-row"><div><b>Reduced motion</b><p>Limit non-essential interface animation.</p></div><button className={`toggle ${motion?'on':''}`} aria-pressed={motion} onClick={()=>setMotion(!motion)}><span/></button></div><div className="settings-actions"><button className="secondary" onClick={reset}>Reset preferences</button><button className="primary" onClick={save}>Save preferences</button>{saved&&<span className="saved">Saved locally</span>}</div></section><section className="panel"><div className="section-heading"><div><span className="eyebrow">SECURITY & SESSIONS</span><h2>Account protection</h2></div><Badge tone="green">Authenticated</Badge></div><div className="setting-row"><div><b>Current account</b><p>{user.email}</p></div><span className="account-id">ID {user.id}</span></div><div className="setting-row"><div><b>Session control</b><p>Log out all active sessions using the authenticated backend endpoint.</p></div><button className="secondary" disabled={busy} onClick={allSessions}>{busy?'Signing out…':'Log out all sessions'}</button></div>{err&&<ErrorBox message={err}/>}<div className="security-note"><ShieldCheck size={17}/><span>Session cookies remain HttpOnly and are never read by this interface.</span></div></section></div></>
}
const helpTopics=[['What is NetGuard?','NetGuard is an evidence-led configuration security console. It uses the backend compliance engine as the source of truth for vendor detection, findings, scores, remediation, and reports.'],['How the workflow works','Upload configuration → Vendor detection → Compliance scan → Findings → AI explanation → Report. Each step is backed by the authenticated backend and uses your real configuration data.'],['Severity, risk, and compliance','High, Medium, and Low describe finding severity returned by the compliance engine. Risk score represents exposure according to the engine; compliance score represents the measured compliance posture. Neither is generated in the frontend.'],['Using Findings and status updates','Select a scan in Findings, filter by severity or status, and expand a finding to review what is wrong, evidence, framework, control, and remediation. Change status to Open, In Progress, or Resolved; the update is saved through the backend.'],['Configuration Simulator','Choose an uploaded configuration as the baseline, paste a proposed configuration, and run a what-if analysis. The original stored configuration is never modified.'],['AI providers','None skips explanation generation. Local Llama uses the configured local provider. NVIDIA NIM uses the configured NVIDIA provider. AI explains findings NetGuard has already detected; it does not create or change findings or scores.'],['Common problems','Use a supported file extension, keep files under 5 MB, and ensure the backend is running at the configured API URL. A session-expired message means you should sign in again.'],['Upload limitations and privacy','Only .txt, .cfg, and .conf files up to 5 MB are accepted. Uploaded configurations are processed by the authenticated backend for your account; avoid uploading unrelated secrets or files.']];
function FunctionalHelp(){const [query,setQuery]=useState('');const [open,setOpen]=useState<number|null>(null);const topics=helpTopics.filter(([title,body])=>(title+' '+body).toLowerCase().includes(query.toLowerCase()));return <><PageTitle eyebrow="SUPPORT CENTRE" title="Help & Support" body="Understand the NetGuard workflow, outputs, and safe review practices."/><div className="help-search"><Search size={17}/><input aria-label="Search help" placeholder="Search the NetGuard help centre…" value={query} onChange={e=>setQuery(e.target.value)}/></div><div className="help-grid">{topics.map(([title,body],i)=><article className={`help-card ${open===i?'expanded':''}`} key={title}><button onClick={()=>setOpen(open===i?null:i)} aria-expanded={open===i}><span>{title}</span><ChevronDown size={16}/></button>{open===i&&<p>{body}</p>}</article>)}</div>{!topics.length&&<Empty title="No help topics match your search." body="Try a different term such as upload, score, AI, or simulator."/>}</>}
function FunctionalProfile({user,onLogout}:{user:User;onLogout:()=>Promise<void>}){const [busy,setBusy]=useState(false);const [err,setErr]=useState('');const [passwordOpen,setPasswordOpen]=useState(false);const [passwordBusy,setPasswordBusy]=useState(false);const [passwordSuccess,setPasswordSuccess]=useState('');const [passwordError,setPasswordError]=useState('');const [values,setValues]=useState({current_password:'',new_password:'',confirm_password:''});const [visible,setVisible]=useState({current:false,new:false,confirm:false});async function all(){setBusy(true);setErr('');try{await api.auth.logoutAll();await onLogout()}catch(e){setErr(errorMessage(e))}finally{setBusy(false)}}function closePassword(){if(passwordBusy)return;setPasswordOpen(false);setPasswordError('');setPasswordSuccess('');setValues({current_password:'',new_password:'',confirm_password:''})}async function submitPassword(e:React.FormEvent){e.preventDefault();setPasswordError('');setPasswordSuccess('');if(!values.current_password||!values.new_password||!values.confirm_password){setPasswordError('All password fields are required.');return}if(values.new_password.length<8){setPasswordError('New password must be at least 8 characters.');return}if(values.new_password!==values.confirm_password){setPasswordError('New password and confirmation must match.');return}setPasswordBusy(true);try{await api.auth.changePassword({current_password:values.current_password,new_password:values.new_password});setValues({current_password:'',new_password:'',confirm_password:''});setPasswordSuccess('Password changed successfully.');setTimeout(()=>{setPasswordOpen(false);setPasswordSuccess('')},1600)}catch(e){setPasswordError(errorMessage(e))}finally{setPasswordBusy(false)}}const field=(key:'current_password'|'new_password'|'confirm_password',label:string,showKey:'current'|'new'|'confirm')=><label>{label}<span className="password-field"><input type={visible[showKey]?'text':'password'} value={values[key]} onChange={e=>setValues({...values,[key]:e.target.value})} autoComplete={key==='current_password'?'current-password':'new-password'} disabled={passwordBusy}/><button type="button" aria-label={visible[showKey]?`Hide ${label}`:`Show ${label}`} onClick={()=>setVisible({...visible,[showKey]:!visible[showKey]})}>{visible[showKey]?<EyeOff size={16}/>:<Eye size={16}/>}</button></span></label>;return <><PageTitle eyebrow="OPERATOR PROFILE" title="Profile" body="Your authenticated NetGuard account and session controls."/><div className="panel profile-hero"><div className="profile-header"><div className="profile-icon"><UserCircle size={52}/></div><div><span className="eyebrow">NETGUARD OPERATOR</span><h2>{user.full_name}</h2><p>{user.email}</p></div></div><Badge tone="green">Authenticated</Badge></div><div className="panel"><div className="section-heading"><div><span className="eyebrow">ACCOUNT DETAILS</span><h2>Identity and access</h2></div></div><div className="metadata"><span>FULL NAME<strong>{user.full_name}</strong></span><span>EMAIL ADDRESS<strong>{user.email}</strong></span><span>OPERATOR ID<strong>{user.id}</strong></span><span>AUTHENTICATION<strong>Session active</strong></span></div><div className="profile-actions"><NavLink className="secondary" to="/settings"><Settings size={16}/>Open settings</NavLink><button className="secondary" onClick={()=>{setPasswordOpen(true);setPasswordError('');setPasswordSuccess('')}}>Change password</button><button className="secondary" disabled={busy} onClick={all}>{busy?'Signing out…':'Log out all sessions'}</button></div>{passwordOpen&&<div className="password-panel"><div className="section-heading"><div><span className="eyebrow">ACCOUNT SECURITY</span><h2>Change password</h2></div><button className="icon-btn" onClick={closePassword} aria-label="Close password form">×</button></div><form className="password-form" onSubmit={submitPassword}>{field('current_password','Current password','current')}{field('new_password','New password','new')}{field('confirm_password','Confirm new password','confirm')}{passwordError&&<ErrorBox message={passwordError}/>} {passwordSuccess&&<div className="success-line"><CheckCircle2 size={16}/>{passwordSuccess}</div>}<div className="profile-actions"><button type="button" className="secondary" onClick={closePassword} disabled={passwordBusy}>Cancel</button><button type="submit" className="primary" disabled={passwordBusy}>{passwordBusy?'Changing password…':'Change password'}</button></div></form></div>}{err&&<ErrorBox message={err}/>}</div></>}
function App(){const [theme,setTheme]=useState<Theme>((localStorage.getItem("netguard_theme") as Theme)||"dark");const [user,setUser]=useState<any>();const [checking,setChecking]=useState(true);const nav=useNavigate();useEffect(()=>{applyTheme(theme);const media=window.matchMedia('(prefers-color-scheme: light)');const listener=()=>{if(theme==='system')applyTheme('system')};media.addEventListener('change',listener);return()=>media.removeEventListener('change',listener)},[theme]);useEffect(()=>{api.auth.me().then(setUser).catch(()=>setUser(null)).finally(()=>setChecking(false))},[]);if(checking)return <div className="loading full-page"><RefreshCw className="spin"/>Checking secure session…</div>;if(!user)return <Routes><Route path="/login" element={<Auth mode="login" onAuthenticated={setUser}/>}/><Route path="/register" element={<Auth mode="register"/>}/><Route path="*" element={<Navigate to="/login"/>}/></Routes>;const logout=async()=>{await api.auth.logout();setUser(null);nav('/login')};return <Routes><Route path="*" element={<Shell user={user} onLogout={logout}><Routes><Route path="/" element={<Navigate to="/dashboard"/>}/><Route path="/dashboard" element={<DashboardPage/>}/><Route path="/upload" element={<UploadPage/>}/><Route path="/findings" element={<FindingsPage/>}/><Route path="/reports" element={<ReportsPage/>}/><Route path="/history" element={<HistoryPage/>}/><Route path="/simulator" element={<SimulatorPage/>}/><Route path="/ai" element={<AIPage/>}/><Route path="/scans/:scanId" element={<ScanPage/>}/><Route path="/scans/:scanId/report" element={<ReportPage/>}/><Route path="/scans/:scanId/ai" element={<AIPage/>}/><Route path="/settings" element={<FunctionalSettings user={user} onLogout={logout} theme={theme} setTheme={setTheme}/>}/><Route path="/help" element={<FunctionalHelp/>}/><Route path="/profile" element={<FunctionalProfile user={user} onLogout={logout}/>}/><Route path="*" element={<Navigate to="/dashboard"/>}/></Routes></Shell>}/></Routes>}
export default function Root(){return <BrowserRouter><App/></BrowserRouter>}
