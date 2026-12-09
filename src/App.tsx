import { AppProvider, useApp } from './context/AppContext';
import { ErrorBoundary } from './components/ErrorBoundary';
import { ToastContainer } from './components/ToastContainer';
import { LandingPage } from './components/LandingPage';
import { AuthViews } from './components/AuthViews';
import { AppShell } from './components/AppShell';
import { DashboardView } from './components/DashboardView';
import { NewAssessmentWizard } from './components/NewAssessmentWizard';
import { ClinicalResultsView } from './components/ClinicalResultsView';
import { PatientsView } from './components/PatientsView';
import { ReferralsView } from './components/ReferralsView';
import { AnalyticsView } from './components/AnalyticsView';
import {
  GuidelinesView,
  NotificationsView,
  RolesView,
  SettingsView,
} from './components/GovernanceViews';

function WorkspaceRouter() {
  const { route } = useApp();

  if (route === 'landing') {
    return <LandingPage />;
  }
  if (route === 'login' || route === 'register' || route === 'forgot-password') {
    return <AuthViews />;
  }

  return (
    <AppShell>
      {route === 'dashboard' && <DashboardView />}
      {route === 'new-assessment' && <NewAssessmentWizard />}
      {(route === 'patients' || route === 'patient-profile') && <PatientsView />}
      {(route === 'results' ||
        route === 'evidence' ||
        route === 'referral-note' ||
        route === 'audio-review' ||
        route === 'anc-review') && <ClinicalResultsView />}
      {route === 'referrals' && <ReferralsView />}
      {route === 'analytics' && <AnalyticsView />}
      {route === 'notifications' && <NotificationsView />}
      {route === 'settings' && <SettingsView />}
      {route === 'roles' && <RolesView />}
      {route === 'guidelines' && <GuidelinesView />}
    </AppShell>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <AppProvider>
        <WorkspaceRouter />
        <ToastContainer />
      </AppProvider>
    </ErrorBoundary>
  );
}
