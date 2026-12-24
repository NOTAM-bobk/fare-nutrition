import { useEffect, useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  ArrowRight,
  CheckCircle2,
  Eye,
  EyeOff,
  Leaf,
  Lock,
  ScanLine,
  Sparkles,
} from 'lucide-react';
import { useApp } from '@/context/AppContext';
import { checkGoogleAuthAvailable } from '@/lib/supabase';
import { Brand } from '@/components/Brand';
import { Button } from '@/components/ui/Button';
import { Field, Input, Segmented } from '@/components/ui/Field';

type Mode = 'signin' | 'signup' | 'forgot';

function GoogleMark() {
  return (
    <svg viewBox="0 0 24 24" className="size-[18px]" aria-hidden>
      <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92a5.06 5.06 0 0 1-2.2 3.32v2.76h3.56c2.08-1.92 3.28-4.74 3.28-8.09Z" />
      <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.56-2.76c-.98.66-2.24 1.06-3.72 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84A11 11 0 0 0 12 23Z" />
      <path fill="#FBBC05" d="M5.84 14.09a6.6 6.6 0 0 1 0-4.18V7.07H2.18a11 11 0 0 0 0 9.86l3.66-2.84Z" />
      <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1a11 11 0 0 0-9.82 6.07l3.66 2.84C6.71 7.31 9.14 5.38 12 5.38Z" />
    </svg>
  );
}

export function LoginPage() {
  const {
    ready,
    dataReady,
    mode: appMode,
    user,
    profile,
    loadError,
    cloudAvailable,
    signIn,
    signUp,
    signInWithGoogle,
    requestPasswordReset,
    enterDemo,
  } = useApp();
  const navigate = useNavigate();

  const [mode, setMode] = useState<Mode>('signin');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [googleLoading, setGoogleLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [needsConfirmation, setNeedsConfirmation] = useState(false);
  const [googleAvailable, setGoogleAvailable] = useState(false);

  useEffect(() => {
    if (!cloudAvailable) return;
    let active = true;
    checkGoogleAuthAvailable().then((available) => {
      if (active) setGoogleAvailable(available);
    });
    return () => {
      active = false;
    };
  }, [cloudAvailable]);

  useEffect(() => {
    if (ready && appMode && user && (appMode === 'demo' || dataReady || loadError)) {
      const target = appMode === 'demo' ? '/app' : profile?.onboarding_completed ? '/app' : '/onboarding';
      navigate(target, { replace: true });
    }
  }, [ready, appMode, user, dataReady, loadError, profile, navigate]);

  const switchMode = (next: Mode) => {
    setMode(next);
    setError(null);
    setSuccess(null);
    setNeedsConfirmation(false);
  };

  const validateEmail = (value: string) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value.trim());

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setSuccess(null);
    if (mode !== 'signin' && !validateEmail(email)) {
      setError('Enter a valid email address.');
      return;
    }
    if (mode === 'signin' && !email.trim()) {
      setError('Enter your email address.');
      return;
    }
    if (mode === 'signup' && !name.trim()) {
      setError('Tell us what to call you.');
      return;
    }
    if (mode !== 'forgot' && password.length < 8) {
      setError(mode === 'signup' ? 'Use a password with at least 8 characters.' : 'Enter your password.');
      return;
    }

    setLoading(true);
    try {
      if (mode === 'signin') {
        const result = await signIn(email, password);
        if (result.error) setError(result.error);
      } else if (mode === 'signup') {
        const result = await signUp(name, email, password);
        if (result.error) setError(result.error);
        else if (result.needsConfirmation) setNeedsConfirmation(true);
      } else {
        const result = await requestPasswordReset(email);
        if (result.error) setError(result.error);
        else setSuccess(`If an account exists for ${email.trim()}, a reset link is on its way. Check your spam folder too.`);
      }
    } catch {
      setError('Something went wrong. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  const handleGoogle = async () => {
    setError(null);
    setGoogleLoading(true);
    try {
      const result = await signInWithGoogle();
      if (result.error) setError(result.error);
    } catch {
      setError('Google sign-in is not available right now.');
    } finally {
      setGoogleLoading(false);
    }
  };

  const handleDemo = () => {
    enterDemo();
    navigate('/app', { replace: true });
  };

  return (
    <div className="grid min-h-dvh bg-canvas lg:grid-cols-[1.04fr_0.96fr]">
      {/* Brand story panel */}
      <section className="auth-panel relative hidden overflow-hidden p-10 text-white lg:flex lg:flex-col xl:p-14">
        <div className="pointer-events-none absolute inset-0 paper-grain opacity-35" aria-hidden />
        <div className="pointer-events-none absolute -right-24 -top-24 size-[380px] rounded-full border border-white/10" aria-hidden />
        <div className="pointer-events-none absolute -right-10 top-10 size-[240px] rounded-full border border-white/10" aria-hidden />

        <div className="relative">
          <Brand tone="on-dark" showTagline markClassName="size-9" />
        </div>

        <div className="relative my-auto py-8 xl:py-10">
          <div className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/[0.07] px-3.5 py-1.5 text-xs font-medium text-white/85 backdrop-blur-sm">
            <Sparkles className="size-3.5 text-pear" aria-hidden />
            Your plate, understood.
          </div>
          <h1 className="font-display mt-6 max-w-[11ch] text-[clamp(2.75rem,4.4vw,4.7rem)] font-bold leading-[0.95] tracking-[-0.055em]">
            Know your plate. Nourish your day.
          </h1>
          <p className="mt-5 max-w-[46ch] text-[15px] leading-relaxed text-white/70">
            Snap a photo or describe your meal. Fare breaks down the calories, macros, and portions so you can eat with
            clarity — not guesswork.
          </p>

          <div className="relative mt-9 max-w-[620px]">
            <div className="relative aspect-[16/8.2] overflow-hidden rounded-[30px] border border-white/15 shadow-[0_36px_80px_-30px_rgba(0,0,0,0.65)]">
              <img
                src="/images/salmon-bowl.jpg"
                alt="A colorful miso salmon grain bowl with edamame, avocado, cucumber, and carrots"
                className="size-full object-cover"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-[#0a1b11]/80 via-transparent to-black/15" aria-hidden />
              <div className="absolute left-4 top-4 flex items-center gap-2 rounded-full bg-[#0c2116]/70 px-3 py-1.5 text-xs font-medium text-white backdrop-blur-md">
                <ScanLine className="size-3.5 text-pear" aria-hidden />
                Miso salmon bowl
              </div>
              <div className="absolute bottom-4 left-4 right-4 flex items-end justify-between gap-3">
                <div className="rounded-2xl bg-white/95 px-4 py-3 text-[#14231a] shadow-lg">
                  <p className="text-[11px] font-medium text-[#5c6d61]">Fare found</p>
                  <p className="font-display mt-0.5 text-[17px] font-bold leading-none">6 ingredients · 712 kcal</p>
                  <p className="mt-1.5 text-[11px] font-medium text-[#3e7e5b]">44 g protein · 14 g fiber</p>
                </div>
                <div className="hidden items-center gap-1.5 rounded-full bg-pear px-3 py-2 text-xs font-bold text-[#173f2a] sm:flex">
                  <CheckCircle2 className="size-3.5" aria-hidden />
                  Balanced plate
                </div>
              </div>
            </div>

            <div className="mt-6 grid grid-cols-3 gap-3">
              {[
                { icon: ScanLine, title: 'Scan in seconds', body: 'Photo, description, or manual search.' },
                { icon: Leaf, title: 'See the whole plate', body: 'Calories, macros, fiber, and more.' },
                { icon: Sparkles, title: 'Ask your log', body: 'Friendly answers from your own data.' },
              ].map((item) => (
                <div key={item.title} className="rounded-2xl border border-white/10 bg-white/[0.055] px-3.5 py-3 backdrop-blur-sm">
                  <item.icon className="size-4 text-pear" aria-hidden />
                  <p className="mt-2 text-[12.5px] font-semibold text-white">{item.title}</p>
                  <p className="mt-0.5 text-[11.5px] leading-snug text-white/55">{item.body}</p>
                </div>
              ))}
            </div>
          </div>
        </div>

        <div className="relative flex items-center justify-between text-[11.5px] text-white/45">
          <span>Scan → Understand → Track → Improve</span>
          <span className="flex items-center gap-1.5">
            <Lock className="size-3.5" aria-hidden />
            Private by design
          </span>
        </div>
      </section>

      {/* Auth form panel */}
      <section className="flex min-h-dvh flex-col bg-canvas px-5 py-6 sm:px-8 lg:px-12 xl:px-20">
        <div className="flex items-center justify-between lg:hidden">
          <Brand showTagline markClassName="size-8" />
          <span className="rounded-full border border-line bg-surface px-3 py-1 text-[11px] font-medium text-muted">Nutrition, made clear</span>
        </div>

        <div className="mx-auto my-auto w-full max-w-[420px] py-8">
          <div className="mb-7">
            <div className="relative mb-7 overflow-hidden rounded-3xl border border-line lg:hidden">
              <img src="/images/berry-bowl.jpg" alt="A berry yogurt bowl with granola and fresh fruit" className="h-40 w-full object-cover" />
              <div className="absolute inset-0 bg-gradient-to-t from-[#0a1b11]/75 to-transparent" aria-hidden />
              <p className="absolute bottom-3 left-4 right-4 text-sm font-semibold text-white">Understand what you eat. Reach your goals.</p>
            </div>

            {mode === 'forgot' ? (
              <>
                <p className="text-[13px] font-semibold text-leaf">Reset your password</p>
                <h2 className="title-xl mt-2 text-ink">Forgot your password?</h2>
                <p className="mt-2 text-sm leading-relaxed text-muted">
                  Enter the email you signed up with. We’ll send a secure link to choose a new password.
                </p>
              </>
            ) : (
              <>
                <Segmented<Mode>
                  ariaLabel="Account action"
                  className="mb-7 flex w-full"
                  value={mode}
                  onChange={(value) => switchMode(value)}
                  options={[
                    { value: 'signin', label: 'Sign in' },
                    { value: 'signup', label: 'Create account' },
                  ]}
                />
                <h2 className="title-xl text-ink">
                  {mode === 'signin' ? 'Welcome back.' : 'Start eating with clarity.'}
                </h2>
                <p className="mt-2 text-sm leading-relaxed text-muted">
                  {mode === 'signin'
                    ? 'Pick up where you left off — your diary and goals are waiting.'
                    : 'Create your account, tell us a little about yourself, and get a dashboard made for you.'}
                </p>
              </>
            )}
          </div>

          {!cloudAvailable && (
            <div className="mb-5 rounded-2xl border border-line bg-surface px-4 py-3 text-[13px] leading-relaxed text-muted">
              Accounts are not connected in this build. You can still explore every feature in the demo below.
            </div>
          )}

          {needsConfirmation ? (
            <div className="card-surface p-6 text-center">
              <div className="mx-auto flex size-14 items-center justify-center rounded-2xl bg-primary-soft">
                <CheckCircle2 className="size-7 text-leaf" aria-hidden />
              </div>
              <h3 className="title-md mt-4 text-ink">Check your inbox</h3>
              <p className="mt-2 text-sm leading-relaxed text-muted">
                We sent a confirmation link to <span className="font-semibold text-ink">{email.trim()}</span>. Open it to
                activate your account, then sign in here.
              </p>
              <Button className="mt-5 w-full" variant="outline" onClick={() => switchMode('signin')}>
                Back to sign in
              </Button>
            </div>
          ) : (
            <form onSubmit={handleSubmit} noValidate>
              {error && (
                <div className="mb-4 rounded-2xl border border-[var(--danger)]/30 bg-[var(--danger-soft)] px-4 py-3 text-sm font-medium text-[var(--danger-ink)]" role="alert">
                  {error}
                </div>
              )}
              {success && (
                <div className="mb-4 rounded-2xl border border-[#3e7e5b]/30 bg-primary-soft px-4 py-3 text-sm font-medium text-ink" role="status">
                  {success}
                </div>
              )}

              {mode === 'signup' && (
                <Field label="Your name" htmlFor="auth-name" className="mb-4">
                  <Input
                    id="auth-name"
                    name="name"
                    autoComplete="name"
                    placeholder="e.g. Maya Chen"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    invalid={Boolean(error && !name.trim())}
                    required
                  />
                </Field>
              )}

              <Field label="Email address" htmlFor="auth-email" className="mb-4">
                <Input
                  id="auth-email"
                  name="email"
                  type="email"
                  inputMode="email"
                  autoComplete="email"
                  placeholder="you@example.com"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  invalid={Boolean(error && !validateEmail(email))}
                  required
                />
              </Field>

              {mode !== 'forgot' && (
                <div className="mb-5">
                  <div className="mb-1.5 flex items-center justify-between gap-3">
                    <label htmlFor="auth-password" className="text-[13px] font-semibold text-ink">
                      Password
                    </label>
                    {mode === 'signin' && (
                      <button
                        type="button"
                        onClick={() => switchMode('forgot')}
                        className="rounded text-xs font-semibold text-leaf transition hover:text-ink"
                      >
                        Forgot password?
                      </button>
                    )}
                  </div>
                  <div className="relative">
                    <Input
                      id="auth-password"
                      name="password"
                      type={showPassword ? 'text' : 'password'}
                      autoComplete={mode === 'signin' ? 'current-password' : 'new-password'}
                      placeholder={mode === 'signup' ? 'At least 8 characters' : 'Your password'}
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      className="pr-11"
                      required
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((v) => !v)}
                      className="absolute right-2 top-1/2 flex size-8 -translate-y-1/2 items-center justify-center rounded-full text-muted transition hover:bg-surface-2 hover:text-ink"
                      aria-label={showPassword ? 'Hide password' : 'Show password'}
                    >
                      {showPassword ? <EyeOff className="size-4" aria-hidden /> : <Eye className="size-4" aria-hidden />}
                    </button>
                  </div>
                  {mode === 'signup' && (
                    <p className="mt-1.5 text-xs text-muted">Use 8 or more characters. A passphrase works well.</p>
                  )}
                </div>
              )}

              <Button type="submit" size="lg" className="w-full" loading={loading}>
                {mode === 'signin' ? 'Sign in' : mode === 'signup' ? 'Create my account' : 'Send reset link'}
                {!loading && <ArrowRight className="size-4" aria-hidden />}
              </Button>

              {mode === 'forgot' ? (
                <button
                  type="button"
                  onClick={() => switchMode('signin')}
                  className="mt-4 w-full rounded-xl py-2 text-center text-sm font-semibold text-ink transition hover:text-leaf"
                >
                  Back to sign in
                </button>
              ) : googleAvailable ? (
                <>
                  <div className="my-5 flex items-center gap-3">
                    <span className="h-px flex-1 bg-line" aria-hidden />
                    <span className="text-xs font-medium text-muted">or</span>
                    <span className="h-px flex-1 bg-line" aria-hidden />
                  </div>
                  <Button type="button" variant="outline" size="lg" className="w-full" onClick={handleGoogle} loading={googleLoading}>
                    {!googleLoading && <GoogleMark />}
                    Continue with Google
                  </Button>
                </>
              ) : null}
            </form>
          )}

          {!needsConfirmation && (
            <div className="mt-7">
              <div className="relative flex items-center gap-3 pb-4">
                <span className="h-px flex-1 bg-line" aria-hidden />
                <span className="text-xs font-medium text-muted">just looking around?</span>
                <span className="h-px flex-1 bg-line" aria-hidden />
              </div>
              <button
                type="button"
                onClick={handleDemo}
                className="group flex w-full items-center gap-3.5 rounded-2xl border border-line bg-surface p-3.5 text-left shadow-card transition-all duration-200 hover:-translate-y-0.5 hover:border-[#3e7e5b]/45 hover:shadow-float"
              >
                <span className="flex size-11 shrink-0 items-center justify-center rounded-full bg-pear text-[#173f2a]">
                  <Sparkles className="size-5" aria-hidden />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block text-sm font-semibold text-ink">Explore the demo</span>
                  <span className="mt-0.5 block text-xs leading-snug text-muted">
                    Two weeks of sample meals, goals, and insights. No sign-up.
                  </span>
                </span>
                <ArrowRight className="size-4 shrink-0 text-muted transition-transform group-hover:translate-x-0.5 group-hover:text-ink" aria-hidden />
              </button>
            </div>
          )}
        </div>

        <p className="mx-auto mt-6 max-w-[420px] text-center text-[11.5px] leading-relaxed text-muted">
          By continuing, you agree that Fare provides educational estimates and is not a substitute for medical advice.
        </p>
      </section>
    </div>
  );
}
