import { useEffect, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { AlertCircle, Loader2 } from 'lucide-react';
import { useApp } from '@/context/AppContext';
import { Brand } from '@/components/Brand';

export function AuthCallbackPage() {
  const { ready, mode, user, profile, dataReady, loadError } = useApp();
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const [timedOut, setTimedOut] = useState(false);

  const urlError = params.get('error_description') || params.get('error');
  const cleanUrlError = urlError ? urlError.replace(/\+/g, ' ') : null;

  useEffect(() => {
    const timer = window.setTimeout(() => setTimedOut(true), 7000);
    return () => window.clearTimeout(timer);
  }, []);

  useEffect(() => {
    if (cleanUrlError) return;
    if (ready && mode === 'cloud' && user) {
      if (dataReady || loadError) {
        navigate(profile?.onboarding_completed ? '/app' : '/onboarding', { replace: true });
      }
    }
  }, [ready, mode, user, dataReady, loadError, profile, navigate, cleanUrlError]);

  const failed = Boolean(cleanUrlError) || (ready && timedOut && (!mode || !user));

  return (
    <div className="flex min-h-dvh flex-col items-center justify-center bg-canvas px-5">
      <Brand showTagline className="mb-8" />
      <div className="card-surface w-full max-w-md p-7 text-center">
        {failed ? (
          <>
            <div className="mx-auto flex size-12 items-center justify-center rounded-2xl bg-[var(--danger-soft)] text-[var(--danger-ink)]">
              <AlertCircle className="size-6" aria-hidden />
            </div>
            <h1 className="title-md mt-4 text-ink">We could not sign you in</h1>
            <p className="mt-2 text-sm leading-relaxed text-muted">
              {cleanUrlError || 'That link may have expired or was opened in a different browser. Request a new link and try again.'}
            </p>
            <Link
              to="/login"
              className="mt-5 inline-flex h-11 items-center justify-center rounded-2xl bg-primary px-5 text-sm font-semibold text-primary-fg transition hover:bg-primary-hover"
            >
              Back to sign in
            </Link>
          </>
        ) : (
          <>
            <Loader2 className="mx-auto size-7 animate-spin text-leaf" aria-hidden />
            <h1 className="title-md mt-4 text-ink">Signing you in…</h1>
            <p className="mt-1.5 text-sm text-muted">Just a moment while we get your diary ready.</p>
          </>
        )}
      </div>
    </div>
  );
}
