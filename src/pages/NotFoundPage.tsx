import { Link } from 'react-router-dom';
import { ArrowLeft, ScanLine, UtensilsCrossed } from 'lucide-react';
import { useApp } from '@/context/AppContext';
import { Brand } from '@/components/Brand';

export function NotFoundPage() {
  const { mode } = useApp();
  const home = mode ? '/app' : '/login';

  return (
    <main className="relative flex min-h-dvh flex-col items-center justify-center overflow-hidden bg-canvas px-5 py-12 text-center">
      <div className="pointer-events-none absolute inset-0 dot-grid opacity-50" aria-hidden />
      <div className="pointer-events-none absolute left-1/2 top-1/2 size-[560px] -translate-x-1/2 -translate-y-1/2 rounded-full bg-primary-soft blur-3xl" aria-hidden />

      <div className="relative w-full max-w-lg">
        <Brand className="justify-center" markClassName="size-10" />
        <div className="hero-glow relative mx-auto mt-8 flex size-24 items-center justify-center rounded-[32px] text-pear shadow-[0_24px_48px_-20px_rgba(23,63,42,0.55)]">
          <UtensilsCrossed className="size-10" strokeWidth={1.6} aria-hidden />
        </div>
        <p className="font-display mt-6 text-[13px] font-semibold tracking-[0.08em] text-leaf">404</p>
        <h1 className="font-display mt-2 text-[2.2rem] font-bold leading-[1.05] tracking-[-0.045em] text-ink sm:text-[2.6rem]">
          This page isn’t on the menu.
        </h1>
        <p className="mx-auto mt-3 max-w-sm text-sm leading-relaxed text-muted">
          The link may be old, or the page moved. Your diary is right where you left it.
        </p>
        <div className="mt-6 flex flex-wrap items-center justify-center gap-2.5">
          <Link
            to={home}
            className="inline-flex h-11 items-center justify-center gap-2 rounded-2xl bg-primary px-5 text-sm font-semibold text-primary-fg shadow-sm transition hover:bg-primary-hover focus-visible:ring-2 focus-visible:ring-[var(--focus)]"
          >
            <ArrowLeft className="size-4" aria-hidden />
            {mode ? 'Back to today' : 'Back to sign in'}
          </Link>
          {mode && (
            <Link
              to="/app/scan"
              className="inline-flex h-11 items-center justify-center gap-2 rounded-2xl border border-line bg-surface px-5 text-sm font-semibold text-ink transition hover:bg-surface-2 focus-visible:ring-2 focus-visible:ring-[var(--focus)]"
            >
              <ScanLine className="size-4" aria-hidden />
              Scan a meal
            </Link>
          )}
        </div>
      </div>
    </main>
  );
}
