import { useEffect, useState, type FormEvent } from 'react';
import { Activity, ArrowRight, BookOpen, Boxes, ChevronDown, ChevronUp, FileBarChart2, GitCompare, History, KeyRound, LogOut, Moon, ShieldCheck, SlidersHorizontal, UserRound, WandSparkles } from 'lucide-react';
import { Link, useNavigate } from 'react-router-dom';
import { api } from '../../api/client';
import { useSession } from '../../app/SessionContext';
import { displayValue, Field, PageHeader, Panel, SuccessNotice } from '../../components/ui';

const moreLinks = [
  { to: '/comparison', title: 'Scan Comparison', subtitle: 'Compare same-device scan results', icon: GitCompare },
  { to: '/policies', title: 'Policy Studio', subtitle: 'Define deterministic control packs', icon: ShieldCheck },
  { to: '/simulator', title: 'Configuration Simulator', subtitle: 'Test a proposed configuration', icon: WandSparkles },
  { to: '/reports', title: 'Reports', subtitle: 'Print and review scan evidence', icon: FileBarChart2 },
  { to: '/history', title: 'History', subtitle: 'Chronological scan records', icon: History },
  { to: '/settings', title: 'Settings', subtitle: 'Appearance and interface controls', icon: SlidersHorizontal },
  { to: '/profile', title: 'Profile', subtitle: 'Identity and session actions', icon: UserRound },
];

export function MorePage() {
  const [helpOpen, setHelpOpen] = useState(false);
  const { signOut } = useSession();
  const navigate = useNavigate();
  return <div className="page-stack"><PageHeader eyebrow="WORKSPACE" title="More" subtitle="Tools and account controls." />
    <div className="more-grid">{moreLinks.map(({ to, title, subtitle, icon: Icon }) => <Link key={to} className="more-card" to={to}><span className="more-card-icon"><Icon size={19} /></span><span><strong>{title}</strong><small>{subtitle}</small></span><ArrowRight size={16} /></Link>)}</div>
    <Panel className="help-card"><button type="button" className="help-toggle" onClick={() => setHelpOpen((value) => !value)} aria-expanded={helpOpen}><span><BookOpen size={18} /><span><strong>Help &amp; Support</strong><small>Connection and workflow guidance</small></span></span>{helpOpen ? <ChevronUp size={17} /> : <ChevronDown size={17} />}</button>{helpOpen && <div className="help-content"><p>NetGuard uses deterministic rules for detection; the AI endpoint explains findings returned by the backend.</p><p>If the API is unavailable, confirm the configured <code>VITE_API_BASE_URL</code> is reachable from this browser and that the backend permits credentialed requests from this app origin. NetGuard does not change router configurations automatically.</p><p>For support, contact your NetGuard project maintainer or network operations team through your approved channel.</p></div>}</Panel>
    <button type="button" className="button button-danger button-wide" onClick={() => { void signOut(); navigate('/login', { replace: true }); }}><LogOut size={16} /> Log Out</button>
  </div>;
}

export function ProfilePage() {
  const { user, signOut } = useSession();
  const [showPassword, setShowPassword] = useState(false);
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [sessionError, setSessionError] = useState<string | null>(null);
  const initials = (user?.full_name || user?.email || 'NG').split(/[\s@._-]+/).filter(Boolean).slice(0, 2).map((part) => part[0]?.toUpperCase()).join('') || 'NG';

  async function changePassword(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setBusy(true); setError(null); setSuccess(null);
    try {
      await api.changePassword({ current_password: currentPassword, new_password: newPassword });
      setCurrentPassword(''); setNewPassword(''); setSuccess('Password change confirmed by the backend.'); setShowPassword(false);
    } catch (cause) { setError(cause instanceof Error ? cause.message : 'The password could not be changed.'); }
    finally { setBusy(false); }
  }

  async function endAllSessions() {
    if (!window.confirm('Log out all active NetGuard sessions?')) return;
    setSessionError(null);
    await signOut(true);
  }

  return <div className="page-stack"><PageHeader eyebrow="OPERATOR ACCOUNT" title="Profile" subtitle="Authenticated by the existing NetGuard backend." />
    <Panel className="profile-card"><div className="profile-identity"><span className="profile-avatar">{initials}</span><div><h2>{displayValue(user?.full_name, 'Full name unavailable')}</h2><p>{displayValue(user?.email, 'Email unavailable')}</p></div><span className="auth-state"><i /> Authenticated</span></div><div className="profile-details"><div><small>FULL NAME</small><strong>{displayValue(user?.full_name)}</strong></div><div><small>EMAIL</small><strong>{displayValue(user?.email)}</strong></div><div><small>USER ID</small><strong className="mono-text">{displayValue(user?.id)}</strong></div></div></Panel>
    <Panel className="settings-card"><button type="button" className="settings-row" onClick={() => setShowPassword((value) => !value)}><span className="settings-icon"><KeyRound size={18} /></span><span><strong>Change Password</strong><small>Update credentials through the backend</small></span><ArrowRight size={16} /></button>{showPassword && <form className="change-password-form" onSubmit={(event) => void changePassword(event)}><Field label="Current password"><input type="password" autoComplete="current-password" required value={currentPassword} onChange={(event) => setCurrentPassword(event.target.value)} /></Field><Field label="New password"><input type="password" autoComplete="new-password" required minLength={8} value={newPassword} onChange={(event) => setNewPassword(event.target.value)} /></Field>{error && <p className="inline-error" role="alert">{error}</p>}<button type="submit" className="button button-primary button-wide" disabled={busy}>{busy ? 'Updating…' : 'Change Password'}</button></form>}</Panel>
    {success && <SuccessNotice>{success}</SuccessNotice>}{sessionError && <p className="inline-error">{sessionError}</p>}
    <Panel className="settings-card"><button type="button" className="settings-row danger-row" onClick={() => void endAllSessions()}><span className="settings-icon danger-icon"><LogOut size={18} /></span><span><strong>Log Out All Sessions</strong><small>End other active sessions for this account</small></span><ArrowRight size={16} /></button></Panel>
  </div>;
}

type Theme = 'dark' | 'light' | 'system';
type Density = 'comfortable' | 'compact';
interface Preferences { theme: Theme; density: Density; reducedMotion: boolean }
const PREF_KEY = 'netguard-ui-preferences-v1';
const DEFAULT_PREFS: Preferences = { theme: 'dark', density: 'comfortable', reducedMotion: false };
function readPrefs(): Preferences {
  try {
    const value = JSON.parse(sessionStorage.getItem(PREF_KEY) || 'null') as Partial<Preferences> | null;
    return { theme: value?.theme === 'light' || value?.theme === 'system' ? value.theme : 'dark', density: value?.density === 'compact' ? 'compact' : 'comfortable', reducedMotion: value?.reducedMotion === true };
  } catch { return DEFAULT_PREFS; }
}

export function SettingsPage() {
  const [prefs, setPrefs] = useState<Preferences>(readPrefs);
  const [providerStatus, setProviderStatus] = useState<any>(null);
  const [providerError, setProviderError] = useState<string>('');

  useEffect(() => {
    const setTheme = () => {
      const resolved = prefs.theme === 'system' ? (window.matchMedia('(prefers-color-scheme: light)').matches ? 'light' : 'dark') : prefs.theme;
      document.documentElement.dataset.theme = resolved;
      document.documentElement.dataset.density = prefs.density;
      document.documentElement.dataset.reducedMotion = String(prefs.reducedMotion);
    };
    setTheme();
    const media = window.matchMedia('(prefers-color-scheme: light)');
    media.addEventListener('change', setTheme);
    sessionStorage.setItem(PREF_KEY, JSON.stringify(prefs));
    return () => media.removeEventListener('change', setTheme);
  }, [prefs]);

  useEffect(() => {
    api.getAiProviders().then(setProviderStatus).catch((cause) => {
      setProviderError(cause instanceof Error ? cause.message : 'AI provider status could not be loaded.');
    });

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
    };
    window.addEventListener('netguard:llama-quota', onQuota as EventListener);
    return () => window.removeEventListener('netguard:llama-quota', onQuota as EventListener);
  }, []);

  const { status } = useSession();
  function update<K extends keyof Preferences>(key: K, value: Preferences[K]) { setPrefs((current) => ({ ...current, [key]: value })); }
  async function refreshAiStatus() {
    setProviderError('');
    try { setProviderStatus(await api.getAiProviders()); }
    catch (cause) { setProviderError(cause instanceof Error ? cause.message : 'AI provider status could not be loaded.'); }
  }

  const llama = providerStatus?.llama_3_2;

  return <div className="page-stack"><PageHeader eyebrow="PREFERENCES" title="Settings" subtitle="Tune the interface for your work session." />
    <Panel className="settings-card"><div className="settings-section-heading"><Moon size={17} /><div><strong>Appearance</strong><small>Dark remains the primary NetGuard experience.</small></div></div><div className="segmented-control">{(['dark', 'light', 'system'] as const).map((theme) => <button type="button" key={theme} className={prefs.theme === theme ? 'selected' : ''} onClick={() => update('theme', theme)}>{theme[0].toUpperCase() + theme.slice(1)}</button>)}</div></Panel>
    <Panel className="settings-card"><div className="settings-section-heading"><Boxes size={17} /><div><strong>Interface density</strong><small>Adjust spacing for the current session.</small></div></div><div className="segmented-control">{(['comfortable', 'compact'] as const).map((density) => <button type="button" key={density} className={prefs.density === density ? 'selected' : ''} onClick={() => update('density', density)}>{density[0].toUpperCase() + density.slice(1)}</button>)}</div></Panel>
    <Panel className="settings-card"><div className="preference-row"><span><Activity size={17} /><span><strong>Reduced motion</strong><small>Limit interface transitions and movement.</small></span></span><button type="button" className={`switch${prefs.reducedMotion ? ' on' : ''}`} role="switch" aria-checked={prefs.reducedMotion} onClick={() => update('reducedMotion', !prefs.reducedMotion)}><i /></button></div></Panel>
    <Panel className="settings-card"><div className="settings-section-heading"><KeyRound size={17} /><div><strong>Llama 3.2</strong><small>Open-source Llama inference through Cloudflare Workers AI.</small></div></div>
      <div className="session-security-status"><span className={`status-dot${llama?.available ? '' : ' status-dot-muted'}`} /> {llama?.available ? 'Available' : llama?.quota_exhausted ? 'Daily quota exhausted' : 'Unavailable'}</div>
      {llama?.detail && <p className="field-hint">{llama.detail}</p>}
      {llama?.disabled_until && <p className="field-hint">Automatically re-enabled after {new Date(llama.disabled_until).toLocaleString()}.</p>}
      {providerError && <p className="inline-error">{providerError}</p>}
      <button type="button" className="button button-secondary" onClick={() => void refreshAiStatus()}>Refresh AI status</button>
    </Panel>
    <Panel className="settings-card"><div className="settings-section-heading"><KeyRound size={17} /><div><strong>Session security</strong><small>Authentication state is held in memory; the backend manages secure HttpOnly cookies.</small></div></div><div className="session-security-status"><span className={`status-dot${status === 'authenticated' ? '' : ' status-dot-muted'}`} /> {status === 'authenticated' ? 'Authenticated session active' : 'Session state unavailable'}</div></Panel>
    <p className="field-hint">Display preferences last for this browser tab. No authentication data is stored in browser storage.</p>
  </div>;
}
