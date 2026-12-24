import { useEffect, useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { CheckCircle2, Eye, EyeOff, Loader2 } from 'lucide-react';
import { useApp } from '@/context/AppContext';
import { supabase } from '@/lib/supabase';
import { safeError } from '@/lib/utils';
import { Brand } from '@/components/Brand';
import { Button } from '@/components/ui/Button';
import { Field, Input } from '@/components/ui/Field';

export function ResetPasswordPage() {
  const { ready, mode, user, profile } = useApp();
  const navigate = useNavigate();
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [show, setShow] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState(false);

  useEffect(() => {
    if (!done) return;
    const timer = window.setTimeout(() => {
      navigate(profile?.onboarding_completed ? '/app' : '/onboarding', { replace: true });
    }, 1400);
    return () => window.clearTimeout(timer);
  }, [done, navigate, profile]);

  const hasRecoverySession = ready && mode === 'cloud' && Boolean(user);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    if (password.length < 8) {
      setError('Use a password with at least 8 characters.');
      return;
    }
    if (password !== confirm) {
      setError('Those passwords do not match.');
      return;
    }
    if (!supabase) {
      setError('Cloud accounts are not configured.');
      return;
    }
    setLoading(true);
    try {
      const { error: updateError } = await supabase.auth.updateUser({ password });
      if (updateError) {
        setError(safeError(updateError, 'We could not update your password.'));
      } else {
        setDone(true);
      }
    } catch (err) {
      setError(safeError(err, 'We could not update your password.'));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="flex min-h-dvh flex-col items-center justify-center bg-canvas px-5 py-10">
      <Brand showTagline className="mb-8" />
      <div className="card-surface w-full max-w-md p-6 sm:p-8">
        {done ? (
          <div className="text-center">
            <div className="mx-auto flex size-14 items-center justify-center rounded-2xl bg-primary-soft">
              <CheckCircle2 className="size-7 text-leaf" aria-hidden />
            </div>
            <h1 className="title-lg mt-4 text-ink">Password updated</h1>
            <p className="mt-2 text-sm leading-relaxed text-muted">You’re all set. Taking you to your diary now…</p>
          </div>
        ) : !ready ? (
          <div className="py-8 text-center">
            <Loader2 className="mx-auto size-6 animate-spin text-leaf" aria-hidden />
            <p className="mt-3 text-sm text-muted">Checking your reset link…</p>
          </div>
        ) : !hasRecoverySession ? (
          <div className="text-center">
            <h1 className="title-lg text-ink">This link has expired</h1>
            <p className="mt-2 text-sm leading-relaxed text-muted">
              Password reset links only work once and expire quickly. Request a fresh one from the sign-in page.
            </p>
            <Link
              to="/login"
              className="mt-5 inline-flex h-11 items-center justify-center rounded-2xl bg-primary px-5 text-sm font-semibold text-primary-fg transition hover:bg-primary-hover"
            >
              Back to sign in
            </Link>
          </div>
        ) : (
          <>
            <p className="text-[13px] font-semibold text-leaf">Account security</p>
            <h1 className="title-lg mt-1 text-ink">Choose a new password</h1>
            <p className="mt-2 text-sm leading-relaxed text-muted">
              Use at least 8 characters. A phrase you have not used elsewhere is a strong choice.
            </p>
            <form onSubmit={handleSubmit} className="mt-6 space-y-4" noValidate>
              {error && (
                <div className="rounded-2xl border border-[var(--danger)]/30 bg-[var(--danger-soft)] px-4 py-3 text-sm font-medium text-[var(--danger-ink)]" role="alert">
                  {error}
                </div>
              )}
              <Field label="New password" htmlFor="reset-password">
                <div className="relative">
                  <Input
                    id="reset-password"
                    type={show ? 'text' : 'password'}
                    autoComplete="new-password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    className="pr-11"
                    placeholder="At least 8 characters"
                    required
                  />
                  <button
                    type="button"
                    onClick={() => setShow((v) => !v)}
                    className="absolute right-2 top-1/2 flex size-8 -translate-y-1/2 items-center justify-center rounded-full text-muted hover:bg-surface-2 hover:text-ink"
                    aria-label={show ? 'Hide password' : 'Show password'}
                  >
                    {show ? <EyeOff className="size-4" aria-hidden /> : <Eye className="size-4" aria-hidden />}
                  </button>
                </div>
              </Field>
              <Field label="Confirm new password" htmlFor="reset-confirm">
                <Input
                  id="reset-confirm"
                  type={show ? 'text' : 'password'}
                  autoComplete="new-password"
                  value={confirm}
                  onChange={(e) => setConfirm(e.target.value)}
                  placeholder="Type it once more"
                  required
                />
              </Field>
              <Button type="submit" size="lg" className="w-full" loading={loading}>
                Update password
              </Button>
            </form>
          </>
        )}
      </div>
    </div>
  );
}
