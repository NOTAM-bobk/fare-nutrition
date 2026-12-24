import { NavLink, Outlet, useLocation, Link } from 'react-router-dom';
import { motion, useReducedMotion } from 'framer-motion';
import {
  CalendarDays,
  Home,
  Moon,
  ScanLine,
  Settings,
  Sparkles,
  Sun,
  Target,
  TrendingUp,
} from 'lucide-react';
import { useApp } from '@/context/AppContext';
import { Brand } from './Brand';
import { Avatar } from './Avatar';
import { cn } from '@/lib/utils';

const MAIN_NAV = [
  { to: '/app', label: 'Today', icon: Home, end: true },
  { to: '/app/diary', label: 'Food diary', icon: CalendarDays },
  { to: '/app/goals', label: 'Goals', icon: Target },
  { to: '/app/insights', label: 'Insights', icon: TrendingUp },
];

const MOBILE_NAV = [
  { to: '/app', label: 'Today', icon: Home, end: true },
  { to: '/app/diary', label: 'Diary', icon: CalendarDays },
  { to: '/app/insights', label: 'Insights', icon: TrendingUp },
  { to: '/app/settings', label: 'You', icon: Settings },
];

export function AppShell() {
  const { profile, mode, theme, toggleTheme } = useApp();
  const location = useLocation();
  const reduceMotion = useReducedMotion();

  return (
    <div className="min-h-dvh bg-canvas">
      {/* Desktop sidebar */}
      <aside className="fixed inset-y-0 left-0 z-40 hidden w-[268px] flex-col overflow-hidden bg-[#0f2a1c] px-5 pb-5 pt-6 text-white lg:flex">
        <div className="pointer-events-none absolute inset-0 paper-grain opacity-40" aria-hidden />
        <div className="pointer-events-none absolute -left-24 bottom-1/4 size-72 rounded-full bg-[#3e7e5b]/30 blur-3xl" aria-hidden />

        <div className="relative">
          <Brand tone="on-dark" to="/app" showTagline markClassName="size-9" />
        </div>

        <NavLink
          to="/app/scan"
          className={({ isActive }) =>
            cn(
              'relative mt-7 flex items-center justify-between rounded-2xl px-4 py-3.5 font-semibold text-[#173f2a] transition-all duration-200 hover:bg-[#e2f8a6] active:scale-[0.985]',
              isActive ? 'bg-[#e2f8a6] shadow-[0_0_0_3px_rgba(214,242,139,0.22)]' : 'bg-pear shadow-[0_10px_30px_-12px_rgba(214,242,139,0.5)]',
            )
          }
        >
          <span className="flex items-center gap-2.5 text-[15px]">
            <ScanLine className="size-[18px]" strokeWidth={2.2} aria-hidden />
            Scan a meal
          </span>
          <span className="rounded-full bg-[#173f2a]/10 px-2 py-0.5 text-[10px] font-bold tracking-wide">AI</span>
        </NavLink>

        <nav className="relative mt-7 flex-1" aria-label="Main navigation">
          <p className="px-3.5 pb-2 text-[11px] font-medium text-white/40">Your day</p>
          <ul className="space-y-1">
            {MAIN_NAV.map((item) => (
              <li key={item.to}>
                <NavLink
                  to={item.to}
                  end={item.end}
                  className={({ isActive }) =>
                    cn(
                      'group relative flex items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-medium transition-colors duration-150',
                      isActive ? 'bg-white/[0.1] text-white' : 'text-white/65 hover:bg-white/[0.06] hover:text-white',
                    )
                  }
                >
                  {({ isActive }) => (
                    <>
                      <item.icon className="size-[18px] shrink-0" strokeWidth={isActive ? 2.2 : 1.8} aria-hidden />
                      <span>{item.label}</span>
                      {isActive && <span className="ml-auto size-1.5 rounded-full bg-pear" aria-hidden />}
                    </>
                  )}
                </NavLink>
              </li>
            ))}
          </ul>

          <p className="mt-6 px-3.5 pb-2 text-[11px] font-medium text-white/40">Your coach</p>
          <NavLink
            to="/app/assistant"
            className={({ isActive }) =>
              cn(
                'group relative flex items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-medium transition-colors duration-150',
                isActive ? 'bg-white/[0.1] text-white' : 'text-white/65 hover:bg-white/[0.06] hover:text-white',
              )
            }
          >
            {({ isActive }) => (
              <>
                <Sparkles className="size-[18px] shrink-0" strokeWidth={isActive ? 2.2 : 1.8} aria-hidden />
                <span>Ask Fare</span>
                <span className="ml-auto rounded-full border border-pear/30 px-1.5 py-0.5 text-[9.5px] font-semibold text-pear">BETA</span>
              </>
            )}
          </NavLink>
        </nav>

        <div className="relative mt-4 border-t border-white/10 pt-4">
          <div className="mb-2 flex items-center justify-between px-2.5">
            <button
              type="button"
              onClick={toggleTheme}
              className="flex items-center gap-2 rounded-lg px-1 py-1 text-xs font-medium text-white/60 transition hover:text-white"
            >
              {theme === 'dark' ? <Sun className="size-3.5" aria-hidden /> : <Moon className="size-3.5" aria-hidden />}
              {theme === 'dark' ? 'Light mode' : 'Dark mode'}
            </button>
            {mode === 'demo' && (
              <span className="rounded-full bg-pear/15 px-2 py-0.5 text-[10px] font-semibold text-pear">Demo data</span>
            )}
          </div>
          <NavLink
            to="/app/settings"
            className={({ isActive }) =>
              cn(
                'flex items-center gap-3 rounded-2xl p-2.5 transition',
                isActive ? 'bg-white/[0.1]' : 'hover:bg-white/[0.06]',
              )
            }
          >
            <Avatar name={profile?.name} src={profile?.avatar_url} size="sm" />
            <div className="min-w-0 flex-1">
              <p className="truncate text-[13px] font-semibold text-white">{profile?.name || 'Your profile'}</p>
              <p className="truncate text-[11px] text-white/45">{mode === 'demo' ? 'Exploring Fare' : profile?.email}</p>
            </div>
            <Settings className="size-4 shrink-0 text-white/45" aria-hidden />
          </NavLink>
        </div>
      </aside>

      {/* Mobile top bar */}
      <header className="sticky top-0 z-40 flex h-16 items-center justify-between border-b border-line bg-canvas/85 px-4 backdrop-blur-md lg:hidden">
        <div className="flex items-center gap-2.5">
          <Brand to="/app" markClassName="size-8" />
          {mode === 'demo' && (
            <span className="rounded-full bg-primary-soft px-2 py-0.5 text-[10px] font-bold text-ink">Demo</span>
          )}
        </div>
        <div className="flex items-center gap-1">
          <Link
            to="/app/assistant"
            className="flex size-10 items-center justify-center rounded-full text-muted transition hover:bg-surface-2 hover:text-ink"
            aria-label="Ask Fare"
          >
            <Sparkles className="size-[18px]" aria-hidden />
          </Link>
          <button
            type="button"
            onClick={toggleTheme}
            className="flex size-10 items-center justify-center rounded-full text-muted transition hover:bg-surface-2 hover:text-ink"
            aria-label={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
          >
            {theme === 'dark' ? <Sun className="size-[18px]" aria-hidden /> : <Moon className="size-[18px]" aria-hidden />}
          </button>
          <Link to="/app/settings" className="ml-1 rounded-full" aria-label="Profile and settings">
            <Avatar name={profile?.name} src={profile?.avatar_url} size="sm" />
          </Link>
        </div>
      </header>

      {/* Main content */}
      <div className="lg:pl-[268px]">
        <main className="mx-auto w-full max-w-[1340px] px-4 pb-28 pt-5 sm:px-6 lg:px-9 lg:pb-12 lg:pt-7">
          <motion.div
            key={location.pathname}
            initial={reduceMotion ? false : { opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
          >
            <Outlet />
          </motion.div>
        </main>
      </div>

      {/* Mobile bottom navigation */}
      <nav
        className="fixed inset-x-0 bottom-0 z-40 border-t border-line bg-surface/95 pb-[env(safe-area-inset-bottom)] shadow-[0_-8px_30px_-20px_rgba(15,42,28,0.3)] backdrop-blur-md lg:hidden"
        aria-label="Mobile navigation"
      >
        <div className="grid h-[66px] grid-cols-5 items-center px-2">
          {MOBILE_NAV.slice(0, 2).map((item) => (
            <MobileTab key={item.to} to={item.to} label={item.label} icon={item.icon} end={item.end} />
          ))}
          <div className="flex h-full items-start justify-center">
            <NavLink
              to="/app/scan"
              className="-mt-6 flex flex-col items-center gap-1"
              aria-label="Scan a meal"
            >
              {({ isActive }) => (
                <>
                  <span
                    className={cn(
                      'flex size-[58px] items-center justify-center rounded-full border-4 border-canvas bg-pear text-[#173f2a] shadow-[0_12px_24px_-8px_rgba(15,42,28,0.45)] transition active:scale-95',
                      isActive && 'ring-2 ring-[#3e7e5b] ring-offset-2 ring-offset-surface',
                    )}
                  >
                    <ScanLine className="size-6" strokeWidth={2.2} aria-hidden />
                  </span>
                  <span className="text-[10.5px] font-bold text-ink">Scan</span>
                </>
              )}
            </NavLink>
          </div>
          {MOBILE_NAV.slice(2).map((item) => (
            <MobileTab key={item.to} to={item.to} label={item.label} icon={item.icon} end={item.end} />
          ))}
        </div>
      </nav>
    </div>
  );
}

function MobileTab({
  to,
  label,
  icon: Icon,
  end,
}: {
  to: string;
  label: string;
  icon: typeof Home;
  end?: boolean;
}) {
  return (
    <NavLink
      to={to}
      end={end}
      className={({ isActive }) =>
        cn(
          'flex h-full flex-col items-center justify-center gap-1 text-[10.5px] font-semibold transition-colors',
          isActive ? 'text-primary' : 'text-muted',
        )
      }
    >
      {({ isActive }) => (
        <>
          <Icon className="size-[21px]" strokeWidth={isActive ? 2.3 : 1.8} aria-hidden />
          <span>{label}</span>
        </>
      )}
    </NavLink>
  );
}
