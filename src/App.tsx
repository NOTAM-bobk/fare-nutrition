import { lazy, Suspense } from 'react';
import { BrowserRouter, Navigate, Outlet, Route, Routes, useLocation } from 'react-router-dom';
import { AlertTriangle, Loader2, RefreshCw } from 'lucide-react';
import { AppProvider, useApp } from '@/context/AppContext';
import { AppShell } from '@/components/AppShell';
import { Brand } from '@/components/Brand';
import { Button } from '@/components/ui/Button';
import { LoginPage } from '@/pages/LoginPage';
import { AuthCallbackPage } from '@/pages/AuthCallbackPage';
import { ResetPasswordPage } from '@/pages/ResetPasswordPage';
import { OnboardingPage } from '@/pages/OnboardingPage';
import { DashboardPage } from '@/pages/DashboardPage';
import { ScannerPage } from '@/pages/ScannerPage';
import { DiaryPage } from '@/pages/DiaryPage';
import { GoalsPage } from '@/pages/GoalsPage';
import { AssistantPage } from '@/pages/AssistantPage';
import { SettingsPage } from '@/pages/SettingsPage';
import { NotFoundPage } from '@/pages/NotFoundPage';

// Insights pulls in Recharts, so it loads on demand.
const AnalyticsPage = lazy(() =>
  import('@/pages/AnalyticsPage').then((module) => ({ default: module.AnalyticsPage })),
);

function SplashScreen() {
  return (
    <div className="relative flex min-h-dvh flex-col items-center justify-center overflow-hidden bg-canvas px-5">
      <div className="pointer-events-none absolute inset-0 dot-grid opacity-40" aria-hidden />
      <div className="relative flex flex-col items-center text-center" role="status" aria-live="polite">
        <Brand markClassName="size-11" />
        <div className="mt-8 flex items-center gap-2.5 rounded-full border border-line bg-surface px-4 py-2.5 text-sm font-medium text-muted shadow-card">
          <Loader2 className="size-4 animate-spin text-leaf" aria-hidden />
          Getting your plate ready…
        </div>
      </div>
    </div>
  );
}

function LoadErrorScreen() {
  const { loadError, retryLoad, signOut } = useApp();
  return (
    <div className="relative flex min-h-dvh flex-col items-center justify-center overflow-hidden bg-canvas px-5 py-12">
      <div className="pointer-events-none absolute inset-0 dot-grid opacity-40" aria-hidden />
      <div className="card-surface relative w-full max-w-md p-6 text-center sm:p-8" role="alert">
        <Brand className="justify-center" markClassName="size-9" />
        <div className="mx-auto mt-6 flex size-14 items-center justify-center rounded-2xl bg-[var(--danger-soft)] text-[var(--danger-ink)]">
          <AlertTriangle className="size-6" strokeWidth={1.8} aria-hidden />
        </div>
        <h1 className="font-display mt-4 text-[1.55rem] font-bold leading-tight tracking-[-0.035em] text-ink">
          We couldn’t load your diary
        </h1>
        <p className="mt-2 text-sm leading-relaxed text-muted">
          {loadError || 'Something interrupted the connection. Your data is safe — try loading it again.'}
        </p>
        <div className="mt-6 flex flex-col gap-2.5 sm:flex-row sm:justify-center">
          <Button onClick={() => void retryLoad()}>
            <RefreshCw className="size-4" aria-hidden />
            Try again
          </Button>
          <Button variant="outline" onClick={() => void signOut()}>
            Back to sign in
          </Button>
        </div>
      </div>
    </div>
  );
}

/** Gate for every signed-in route: waits for auth/data, handles load errors, and sends guests to /login. */
function RequireAuth() {
  const { ready, mode, loadError } = useApp();
  const location = useLocation();

  if (!ready) return <SplashScreen />;
  if (loadError) return <LoadErrorScreen />;
  if (!mode) {
    const from = `${location.pathname}${location.search}`;
    return <Navigate to="/login" replace state={{ from: from !== '/' ? from : undefined }} />;
  }
  return <Outlet />;
}

function HomeRedirect() {
  const { mode, profile } = useApp();
  if (mode === 'cloud' && profile && !profile.onboarding_completed) {
    return <Navigate to="/onboarding" replace />;
  }
  if (mode === 'cloud' && !profile) return <Navigate to="/onboarding" replace />;
  return <Navigate to="/app" replace />;
}

function OnboardingRoute() {
  const { mode, profile } = useApp();
  if (mode === 'cloud' && profile?.onboarding_completed) {
    return <Navigate to="/app" replace />;
  }
  return <OnboardingPage />;
}

function AppRoute() {
  const { mode, profile } = useApp();
  if (mode === 'cloud' && (!profile || !profile.onboarding_completed)) {
    return <Navigate to="/onboarding" replace />;
  }
  return <AppShell />;
}

export function App() {
  return (
    <BrowserRouter>
      <AppProvider>
        <Routes>
          <Route path="/login" element={<LoginPage />} />
          <Route path="/auth/callback" element={<AuthCallbackPage />} />
          <Route path="/reset-password" element={<ResetPasswordPage />} />

          <Route element={<RequireAuth />}>
            <Route path="/" element={<HomeRedirect />} />
            <Route path="/onboarding" element={<OnboardingRoute />} />
            <Route path="/app" element={<AppRoute />}>
              <Route index element={<DashboardPage />} />
              <Route path="scan" element={<ScannerPage />} />
              <Route path="diary" element={<DiaryPage />} />
              <Route path="goals" element={<GoalsPage />} />
              <Route
                path="insights"
                element={
                  <Suspense
                    fallback={
                      <div className="flex min-h-[50vh] items-center justify-center" role="status" aria-live="polite">
                      <div className="flex items-center gap-2.5 rounded-full border border-line bg-surface px-4 py-2.5 text-sm font-medium text-muted shadow-card">
                          <Loader2 className="size-4 animate-spin text-leaf" aria-hidden />
                          Building your insights…
                        </div>
                      </div>
                    }
                  >
                    <AnalyticsPage />
                  </Suspense>
                }
              />
              <Route path="assistant" element={<AssistantPage />} />
              <Route path="settings" element={<SettingsPage />} />
            </Route>
          </Route>

          <Route path="*" element={<NotFoundPage />} />
        </Routes>
      </AppProvider>
    </BrowserRouter>
  );
}
