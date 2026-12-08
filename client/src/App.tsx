import React from "react";
import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom";
import ErrorBoundary from "./components/ErrorBoundary";
import { ThemeProvider } from "@/contexts/ThemeContext";
import { AuthProvider, useLipiAuth } from "@/contexts/AuthContext";
import { AppShell } from "@/components/lipi/AppShell";
import { LandingPage } from "@/pages/public/LandingPage";
import {
  ForgotPasswordPage,
  InviteAcceptPage,
  LoginPage,
  ResetPasswordPage,
  SignupPage,
} from "@/pages/public/AuthPages";
import { PatientCopyPage } from "@/pages/public/PatientCopyPage";
import { ConsentPage, PrivacyPage, TermsPage } from "@/pages/public/ConsentAndLegalPages";
import { TodayQueuePage } from "@/pages/app/TodayQueuePage";
import { PatientsPage } from "@/pages/app/PatientsPage";
import { PatientDetailPage } from "@/pages/app/PatientDetailPage";
import { RecorderPage } from "@/pages/app/RecorderPage";
import { ConsultWorkspacePage } from "@/pages/app/ConsultWorkspacePage";
import {
  FollowUpsPage,
  FormularyPage,
  TemplatesPage,
  VocabularyPage,
} from "@/pages/app/WorkspacePages";
import { ActivityPage, AnalyticsPage } from "@/pages/app/AnalyticsAndActivityPages";
import {
  AdminConsolePage,
  DesignSystemPage,
  OnboardingPage,
  SettingsPage,
} from "@/pages/app/SettingsOnboardingAdminPages";

function RequireAuth({ children, adminOnly = false }: { children: React.ReactNode; adminOnly?: boolean }) {
  const { data, loading } = useLipiAuth();
  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-paper text-[14px] text-ink-2">
        Loading workspace...
      </div>
    );
  }
  if (!data?.user) {
    return <Navigate to="/login" replace />;
  }
  if (adminOnly && data.user.platformRole !== "platform_admin") {
    return <Navigate to="/app" replace />;
  }
  if (!adminOnly && data.user.platformRole === "platform_admin") {
    return <Navigate to="/admin" replace />;
  }
  return <AppShell>{children}</AppShell>;
}

export default function App() {
  return (
    <ErrorBoundary>
      <ThemeProvider defaultTheme="light" switchable>
        <AuthProvider>
          <BrowserRouter>
            <Routes>
              {/* Public routes */}
              <Route path="/" element={<LandingPage />} />
              <Route path="/login" element={<LoginPage />} />
              <Route path="/signup" element={<SignupPage />} />
              <Route path="/forgot-password" element={<ForgotPasswordPage />} />
              <Route path="/reset-password/:token" element={<ResetPasswordPage />} />
              <Route path="/invite/:token" element={<InviteAcceptPage />} />
              <Route path="/p/:token" element={<PatientCopyPage />} />
              <Route path="/consent/:token" element={<ConsentPage />} />
              <Route path="/privacy" element={<PrivacyPage />} />
              <Route path="/terms" element={<TermsPage />} />

              {/* Authenticated clinic app routes */}
              <Route path="/app" element={<RequireAuth><TodayQueuePage /></RequireAuth>} />
              <Route path="/app/onboarding" element={<RequireAuth><OnboardingPage /></RequireAuth>} />
              <Route path="/app/patients" element={<RequireAuth><PatientsPage /></RequireAuth>} />
              <Route path="/app/patients/:id" element={<RequireAuth><PatientDetailPage /></RequireAuth>} />
              <Route path="/app/consults/:id/record" element={<RequireAuth><RecorderPage /></RequireAuth>} />
              <Route path="/app/consults/:id" element={<RequireAuth><ConsultWorkspacePage /></RequireAuth>} />
              <Route path="/app/follow-ups" element={<RequireAuth><FollowUpsPage /></RequireAuth>} />
              <Route path="/app/templates" element={<RequireAuth><TemplatesPage /></RequireAuth>} />
              <Route path="/app/vocabulary" element={<RequireAuth><VocabularyPage /></RequireAuth>} />
              <Route path="/app/formulary" element={<RequireAuth><FormularyPage /></RequireAuth>} />
              <Route path="/app/analytics" element={<RequireAuth><AnalyticsPage /></RequireAuth>} />
              <Route path="/app/activity" element={<RequireAuth><ActivityPage /></RequireAuth>} />
              <Route path="/app/settings" element={<RequireAuth><SettingsPage /></RequireAuth>} />
              <Route path="/app/design-system" element={<RequireAuth><DesignSystemPage /></RequireAuth>} />

              {/* Platform Admin (Zero PHI) */}
              <Route path="/admin" element={<RequireAuth adminOnly><AdminConsolePage /></RequireAuth>} />
              <Route path="/admin/*" element={<RequireAuth adminOnly><AdminConsolePage /></RequireAuth>} />

              {/* Fallback */}
              <Route path="*" element={<Navigate to="/" replace />} />
            </Routes>
          </BrowserRouter>
        </AuthProvider>
      </ThemeProvider>
    </ErrorBoundary>
  );
}
