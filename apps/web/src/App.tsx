import React from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider, useAuth } from './context/AuthContext';
import { AppShell } from './components/AppShell';
import {
  LandingPage,
  HowItWorksPage,
  HelpCenterPage,
  FaqPage,
  ApiDocsPage,
  SecurityPrivacyPage,
  NotFoundPage,
} from './pages/PublicPages';
import {
  LoginPage,
  RegisterPage,
  VerifyEmailOtpPage,
  ForgotPasswordPage,
  ResetPasswordPage,
} from './pages/AuthPages';
import { DashboardPage, OnboardingPage } from './pages/DashboardPage';
import { WorkspacePage } from './pages/WorkspacePage';
import {
  TeamManagementPage,
  OrganizationSettingsPage,
  UserProfilePage,
  NotificationsPage,
  DeveloperCenterPage,
} from './pages/AdminPages';
import {
  TransactionsPage,
  ApprovalsPage,
  AiIntelligencePage,
  PolicyEnginePage,
  EvidenceVaultPage,
  ReconciliationPage,
  ProviderSettingsPage,
} from './pages/OperationsPages';

class ErrorBoundary extends React.Component<{ children: React.ReactNode }, { hasError: boolean; error?: Error }> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false };
  }
  static getDerivedStateFromError(error: Error) {
    return { hasError: true, error };
  }
  render() {
    if (this.state.hasError) {
      return (
        <div className="hf-container" style={{ padding: '4rem 1rem', textAlign: 'center' }}>
          <h1>Something went wrong</h1>
          <p style={{ color: 'var(--text-secondary)' }}>{this.state.error?.message || 'Unexpected application error.'}</p>
          <button className="hf-btn hf-btn-primary" onClick={() => window.location.reload()}>
            Reload Application
          </button>
        </div>
      );
    }
    return this.props.children;
  }
}

function ProtectedRoute({ children }: { children: React.ReactNode }) {
  const { user, loading } = useAuth();
  if (loading) {
    return (
      <div className="hf-container" style={{ padding: '4rem 1rem' }}>
        <div className="hf-skeleton" style={{ height: 48, width: 220, marginBottom: '1rem' }} />
        <div className="hf-skeleton" style={{ height: 180, width: '100%' }} />
      </div>
    );
  }
  if (!user) {
    return <Navigate to="/login" replace />;
  }
  return <AppShell>{children}</AppShell>;
}

export function App() {
  return (
    <ErrorBoundary>
      <AuthProvider>
        <BrowserRouter>
          <Routes>
            {/* Public Marketing, Help & Auth Screens */}
            <Route path="/" element={<LandingPage />} />
            <Route path="/how-it-works" element={<HowItWorksPage />} />
            <Route path="/help" element={<HelpCenterPage />} />
            <Route path="/faq" element={<FaqPage />} />
            <Route path="/docs" element={<ApiDocsPage />} />
            <Route path="/security" element={<SecurityPrivacyPage />} />
            <Route path="/login" element={<LoginPage />} />
            <Route path="/register" element={<RegisterPage />} />
            <Route path="/verify-email" element={<VerifyEmailOtpPage />} />
            <Route path="/forgot-password" element={<ForgotPasswordPage />} />
            <Route path="/reset-password" element={<ResetPasswordPage />} />

            {/* Authenticated SaaS Application Screens */}
            <Route path="/app" element={<Navigate to="/app/dashboard" replace />} />
            <Route path="/app/onboarding" element={<ProtectedRoute><OnboardingPage /></ProtectedRoute>} />
            <Route path="/app/dashboard" element={<ProtectedRoute><DashboardPage /></ProtectedRoute>} />
            <Route path="/app/workspace" element={<ProtectedRoute><WorkspacePage /></ProtectedRoute>} />
            <Route path="/app/transactions" element={<ProtectedRoute><TransactionsPage /></ProtectedRoute>} />
            <Route path="/app/approvals" element={<ProtectedRoute><ApprovalsPage /></ProtectedRoute>} />
            <Route path="/app/ai" element={<ProtectedRoute><AiIntelligencePage /></ProtectedRoute>} />
            <Route path="/app/policies" element={<ProtectedRoute><PolicyEnginePage /></ProtectedRoute>} />
            <Route path="/app/evidence" element={<ProtectedRoute><EvidenceVaultPage /></ProtectedRoute>} />
            <Route path="/app/reconciliation" element={<ProtectedRoute><ReconciliationPage /></ProtectedRoute>} />
            <Route path="/app/providers" element={<ProtectedRoute><ProviderSettingsPage /></ProtectedRoute>} />
            <Route path="/app/developers" element={<ProtectedRoute><DeveloperCenterPage /></ProtectedRoute>} />
            <Route path="/app/org-settings" element={<ProtectedRoute><OrganizationSettingsPage /></ProtectedRoute>} />
            <Route path="/app/team" element={<ProtectedRoute><TeamManagementPage /></ProtectedRoute>} />
            <Route path="/app/profile" element={<ProtectedRoute><UserProfilePage /></ProtectedRoute>} />
            <Route path="/app/notifications" element={<ProtectedRoute><NotificationsPage /></ProtectedRoute>} />

            {/* 404 */}
            <Route path="*" element={<NotFoundPage />} />
          </Routes>
        </BrowserRouter>
      </AuthProvider>
    </ErrorBoundary>
  );
}

export default App;
