import { Navigate, Outlet, useLocation } from 'react-router-dom';
import { ShieldCheck } from 'lucide-react';
import { useSession } from './SessionContext';

export function SessionGate() {
  const { status } = useSession();
  const location = useLocation();
  if (status === 'checking') return <main className="launch-screen"><span className="brand-mark brand-mark-large"><ShieldCheck size={28} /></span><div className="launch-spinner" /><p>Starting secure session</p><small>Checking authenticated access…</small></main>;
  if (status !== 'authenticated') return <Navigate to="/login" replace state={{ from: location }} />;
  return <Outlet />;
}
