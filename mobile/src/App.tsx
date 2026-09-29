import { lazy, Suspense, type ReactNode } from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AppShell } from './app/AppShell';
import { SessionGate } from './app/SessionGate';
import { AuthPage } from './features/auth/AuthPage';

const DashboardPage = lazy(() => import('./features/dashboard/DashboardPage').then((module) => ({ default: module.DashboardPage })));
const ScanPage = lazy(() => import('./features/scan/ScanPage').then((module) => ({ default: module.ScanPage })));
const FindingsPage = lazy(() => import('./features/findings/FindingsPage').then((module) => ({ default: module.FindingsPage })));
const IntelligencePage = lazy(() => import('./features/intelligence/IntelligencePage').then((module) => ({ default: module.IntelligencePage })));
const RemediationPage = lazy(() => import('./features/remediation/RemediationPage').then((module) => ({ default: module.RemediationPage })));
const ComparisonPage = lazy(() => import('./features/comparison/ComparisonPage').then((module) => ({ default: module.ComparisonPage })));
const PolicyStudioPage = lazy(() => import('./features/policies/PolicyStudioPage').then((module) => ({ default: module.PolicyStudioPage })));
const SimulatorPage = lazy(() => import('./features/simulator/SimulatorPage').then((module) => ({ default: module.SimulatorPage })));
const { ReportPage, ReportsIndexPage, HistoryPage, ScanDetailPage } = {
  ReportPage: lazy(() => import('./features/operational').then((module) => ({ default: module.ReportPage }))),
  ReportsIndexPage: lazy(() => import('./features/operational').then((module) => ({ default: module.ReportsIndexPage }))),
  HistoryPage: lazy(() => import('./features/operational').then((module) => ({ default: module.HistoryPage }))),
  ScanDetailPage: lazy(() => import('./features/operational').then((module) => ({ default: module.ScanDetailPage }))),
};
const { MorePage, ProfilePage, SettingsPage } = {
  MorePage: lazy(() => import('./features/more/MoreProfileSettings').then((module) => ({ default: module.MorePage }))),
  ProfilePage: lazy(() => import('./features/more/MoreProfileSettings').then((module) => ({ default: module.ProfilePage }))),
  SettingsPage: lazy(() => import('./features/more/MoreProfileSettings').then((module) => ({ default: module.SettingsPage }))),
};

function RouteLoading() {
  return <div className="state-card state-loading route-loading" role="status"><span className="launch-spinner" /> Loading NetGuard view…</div>;
}
function suspense(element: ReactNode) { return <Suspense fallback={<RouteLoading />}>{element}</Suspense>; }

export function App() {
  return <BrowserRouter>
    <Routes>
      <Route path="/login" element={<AuthPage />} />
      <Route path="/register" element={<AuthPage register />} />
      <Route element={<SessionGate />}>
        <Route element={<AppShell />}>
          <Route index element={suspense(<DashboardPage />)} />
          <Route path="scan" element={suspense(<ScanPage />)} />
          <Route path="findings" element={suspense(<FindingsPage />)} />
          <Route path="intelligence" element={suspense(<IntelligencePage />)} />
          <Route path="remediation/:scanId/:findingId" element={suspense(<RemediationPage />)} />
          <Route path="comparison" element={suspense(<ComparisonPage />)} />
          <Route path="policies" element={suspense(<PolicyStudioPage />)} />
          <Route path="policies/new" element={suspense(<PolicyStudioPage mode="new" />)} />
          <Route path="policies/:policyId/edit" element={suspense(<PolicyStudioPage mode="edit" />)} />
          <Route path="policies/evaluate" element={suspense(<PolicyStudioPage mode="evaluate" />)} />
          <Route path="simulator" element={suspense(<SimulatorPage />)} />
          <Route path="reports" element={suspense(<ReportsIndexPage />)} />
          <Route path="reports/:scanId" element={suspense(<ReportPage />)} />
          <Route path="history" element={suspense(<HistoryPage />)} />
          <Route path="scans/:scanId" element={suspense(<ScanDetailPage />)} />
          <Route path="more" element={suspense(<MorePage />)} />
          <Route path="profile" element={suspense(<ProfilePage />)} />
          <Route path="settings" element={suspense(<SettingsPage />)} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Route>
      </Route>
    </Routes>
  </BrowserRouter>;
}
