import { Brain, LayoutDashboard, Menu, Search, ShieldCheck, UploadCloud, UserRound } from 'lucide-react';
import { NavLink, Outlet, useNavigate } from 'react-router-dom';
import { useSession } from './SessionContext';

const tabs = [
  { to: '/', label: 'Home', icon: LayoutDashboard, end: true },
  { to: '/scan', label: 'Scan', icon: UploadCloud },
  { to: '/findings', label: 'Findings', icon: Search },
  { to: '/intelligence', label: 'Intelligence', icon: Brain },
  { to: '/more', label: 'More', icon: Menu },
];

export function AppShell() {
  const { user } = useSession();
  const navigate = useNavigate();
  const initials = (user?.full_name || user?.email || 'NG').split(/[\s@._-]+/).filter(Boolean).slice(0, 2).map((part) => part[0]?.toUpperCase()).join('') || 'NG';
  return <div className="app-frame">
    <header className="topbar">
      <NavLink to="/" className="brand-lockup" aria-label="NetGuard home">
        <span className="brand-mark"><ShieldCheck size={19} strokeWidth={2.1} /></span>
        <span className="brand-copy"><strong>NETGUARD</strong><small>SECURITY OPERATIONS</small></span>
      </NavLink>
      <button className="avatar-button" aria-label="Open profile" onClick={() => navigate('/profile')}>
        <span>{initials}</span><UserRound size={14} className="avatar-corner" />
      </button>
    </header>
    <main className="app-content"><Outlet /></main>
    <nav className="bottom-nav" aria-label="Primary navigation">
      {tabs.map(({ to, label, icon: Icon, end }) => <NavLink key={to} to={to} end={end} className={({ isActive }) => `bottom-nav-item${isActive ? ' active' : ''}`}>
        <Icon size={20} strokeWidth={1.9} aria-hidden="true" /><span>{label}</span>
      </NavLink>)}
    </nav>
  </div>;
}
