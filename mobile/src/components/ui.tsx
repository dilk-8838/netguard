import type { ReactNode } from 'react';
import { AlertTriangle, Check, CircleHelp, LoaderCircle, WifiOff } from 'lucide-react';
import type { Severity } from '../api/types';

export function PageHeader({ eyebrow, title, subtitle, trailing }: { eyebrow?: string; title: string; subtitle?: string; trailing?: ReactNode }) {
  return <header className="page-header">
    <div className="page-header-copy">
      {eyebrow && <p className="eyebrow">{eyebrow}</p>}
      <h1>{title}</h1>
      {subtitle && <p className="page-subtitle">{subtitle}</p>}
    </div>
    {trailing && <div className="page-header-trailing">{trailing}</div>}
  </header>;
}

export function Panel({ children, className = '' }: { children: ReactNode; className?: string }) {
  return <section className={`panel ${className}`.trim()}>{children}</section>;
}

export function SectionTitle({ children, trailing }: { children: ReactNode; trailing?: ReactNode }) {
  return <div className="section-title"><h2>{children}</h2>{trailing}</div>;
}

export function SeverityBadge({ severity }: { severity?: Severity | string }) {
  const normalized = severity?.toLowerCase() ?? 'unknown';
  const label = severity || 'Unrated';
  return <span className={`severity-badge severity-${normalized}`}>{label}</span>;
}

export function StatusBadge({ status }: { status?: string }) {
  const normalized = status?.toLowerCase().replaceAll(' ', '-') ?? 'unknown';
  return <span className={`status-badge status-${normalized}`}>{status || 'Unknown status'}</span>;
}

export function LoadingState({ label = 'Loading security data' }: { label?: string }) {
  return <div className="state-card state-loading" role="status"><LoaderCircle size={18} className="spin" /><span>{label}</span></div>;
}

export function EmptyState({ title, detail, action }: { title: string; detail: string; action?: ReactNode }) {
  return <div className="state-card empty-state"><span className="state-icon"><CircleHelp size={20} /></span><div><strong>{title}</strong><p>{detail}</p>{action}</div></div>;
}

export function ErrorState({ title = 'Could not load this view', detail, onRetry }: { title?: string; detail: string; onRetry?: () => void }) {
  return <div className="state-card error-state" role="alert"><span className="state-icon"><AlertTriangle size={20} /></span><div><strong>{title}</strong><p>{detail}</p>{onRetry && <button type="button" className="button button-secondary button-small" onClick={onRetry}>Try again</button>}</div></div>;
}

export function OfflineNotice({ detail }: { detail: string }) {
  return <div className="offline-notice"><WifiOff size={16} /><span>{detail}</span></div>;
}

export function SuccessNotice({ children }: { children: ReactNode }) {
  return <div className="success-notice"><Check size={16} /><span>{children}</span></div>;
}

export function MetricCard({ label, value, footnote, tone = 'neutral' }: { label: string; value: ReactNode; footnote?: string; tone?: 'neutral' | 'teal' | 'amber' | 'red' }) {
  return <div className={`metric-card metric-${tone}`}><span className="metric-label">{label}</span><strong className="metric-value">{value}</strong>{footnote && <span className="metric-footnote">{footnote}</span>}</div>;
}

export function Field({ label, hint, children }: { label: string; hint?: string; children: ReactNode }) {
  return <label className="field"><span className="field-label">{label}</span>{children}{hint && <span className="field-hint">{hint}</span>}</label>;
}

export function formatTimestamp(value?: string): string {
  if (!value) return 'Time unavailable';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return new Intl.DateTimeFormat(undefined, { dateStyle: 'medium', timeStyle: 'short' }).format(date);
}

export function formatScore(value: unknown): string {
  if (typeof value === 'number' && Number.isFinite(value)) return `${Math.round(value)}%`;
  if (typeof value === 'string' && value.trim()) return value;
  return '—';
}

export function displayValue(value: unknown, empty = '—'): string {
  if (typeof value === 'string' && value.trim()) return value;
  if (typeof value === 'number' && Number.isFinite(value)) return String(value);
  if (typeof value === 'boolean') return value ? 'Yes' : 'No';
  return empty;
}


export async function withMinDelay<T>(promise: Promise<T>, minimumMs = 700): Promise<T> {
  const [result] = await Promise.all([
    promise,
    new Promise<void>((resolve) => window.setTimeout(resolve, minimumMs)),
  ]);
  return result;
}
