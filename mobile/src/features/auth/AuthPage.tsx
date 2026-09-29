import { useState, type FormEvent } from 'react';
import { ArrowRight, ShieldCheck } from 'lucide-react';
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom';
import { ApiError, api } from '../../api/client';
import { Field, OfflineNotice } from '../../components/ui';
import { useSession } from '../../app/SessionContext';

export function AuthPage({ register = false }: { register?: boolean }) {
  const { status, error, refresh } = useSession();
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [pending, setPending] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const location = useLocation();
  const navigate = useNavigate();
  const from = (location.state as { from?: { pathname?: string } } | null)?.from?.pathname || '/';

  if (status === 'authenticated') return <Navigate to={from} replace />;

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setPending(true);
    setFormError(null);
    try {
      if (register) {
        await api.register({ full_name: fullName.trim(), email: email.trim(), password });
        navigate('/login', { replace: true, state: { registered: true } });
      } else {
        await api.login({ email: email.trim(), password });
        await refresh();
      }
    } catch (cause) {
      setFormError(cause instanceof ApiError ? cause.message : 'The request could not be completed.');
    } finally {
      setPending(false);
    }
  }

  return <main className="auth-page">
    <div className="auth-orbit auth-orbit-one" aria-hidden="true" />
    <div className="auth-orbit auth-orbit-two" aria-hidden="true" />
    <section className="auth-card">
      <div className="auth-brand"><span className="brand-mark brand-mark-large"><ShieldCheck size={27} /></span><span><strong>NETGUARD</strong><small>SECURITY OPERATIONS</small></span></div>
      <p className="eyebrow">EVIDENCE-BASED NETWORK SECURITY</p>
      <h1>{register ? 'Create your operator account' : 'Welcome back, operator'}</h1>
      <p className="auth-subtitle">{register ? 'Create a secure account to review deterministic configuration findings.' : 'Sign in to review verified findings and network posture.'}</p>
      {(status === 'unavailable' || error) && <OfflineNotice detail={error || 'The API is currently unavailable.'} />}
      {!register && (location.state as { registered?: boolean } | null)?.registered && <div className="success-notice"><span>Account created. Sign in to continue.</span></div>}
      <form className="form-stack" onSubmit={submit}>
        {register && <Field label="Full name"><input autoComplete="name" required value={fullName} onChange={(event) => setFullName(event.target.value)} placeholder="Your name" /></Field>}
        <Field label="Email address"><input type="email" autoComplete="email" required value={email} onChange={(event) => setEmail(event.target.value)} placeholder="operator@organization.com" /></Field>
        <Field label="Password"><input type="password" autoComplete={register ? 'new-password' : 'current-password'} required minLength={register ? 8 : undefined} value={password} onChange={(event) => setPassword(event.target.value)} placeholder={register ? 'At least 8 characters' : 'Enter your password'} /></Field>
        {formError && <p className="inline-error" role="alert">{formError}</p>}
        <button className="button button-primary auth-submit" type="submit" disabled={pending}>
          {pending ? 'Connecting securely…' : register ? 'Create account' : 'Sign in'} <ArrowRight size={17} />
        </button>
      </form>
      <p className="auth-switch">{register ? 'Already have an account?' : 'New to NetGuard?'} <Link to={register ? '/login' : '/register'}>{register ? 'Sign in' : 'Create account'}</Link></p>
      <div className="auth-assurance"><ShieldCheck size={15} /><span>Session protected by secure HttpOnly cookies</span></div>
    </section>
    <p className="auth-footer">RULES DETERMINE <span>·</span> AI EXPLAINS</p>
  </main>;
}
