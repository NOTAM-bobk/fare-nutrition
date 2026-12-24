import { useEffect, useMemo, useRef, useState, type KeyboardEvent, type ReactNode } from 'react';
import {
  AlertCircle,
  ArrowUp,
  BarChart3,
  CalendarDays,
  Droplet,
  Leaf,
  RefreshCw,
  Sparkles,
  Trash2,
  UtensilsCrossed,
  X,
} from 'lucide-react';
import type { ChatMessage } from '@/types';
import { useApp } from '@/context/AppContext';
import { sumEntries } from '@/lib/nutrition';
import {
  cn,
  dateKeyOf,
  formatDateLong,
  formatKcal,
  formatTime,
  formatWater,
  pct,
  round,
  safeError,
  todayKey,
} from '@/lib/utils';
import { Button } from '@/components/ui/Button';
import { ProgressBar } from '@/components/ui/Progress';

const SUGGESTIONS = [
  {
    icon: UtensilsCrossed,
    title: 'What should I eat next?',
    hint: 'Based on what’s left today',
    prompt: 'What should I eat next?',
  },
  {
    icon: BarChart3,
    title: 'How am I doing today?',
    hint: 'A quick read on your day',
    prompt: 'How am I doing today?',
  },
  {
    icon: Droplet,
    title: 'Am I drinking enough water?',
    hint: 'Check hydration',
    prompt: 'Am I drinking enough water?',
  },
  {
    icon: CalendarDays,
    title: 'How does my week look?',
    hint: 'Patterns from the last 7 days',
    prompt: 'How does my week look?',
  },
  {
    icon: Leaf,
    title: 'High-protein snack ideas',
    hint: 'Quick and filling',
    prompt: 'Give me some high-protein snack ideas.',
  },
  {
    icon: Sparkles,
    title: 'Plan a balanced dinner',
    hint: 'Fit it to my goals',
    prompt: 'Help me plan a balanced dinner.',
  },
];

const GOAL_LABELS: Record<string, string> = {
  healthy_eating: 'Eat more balanced meals',
  maintain_weight: 'Maintain my weight',
  consistency: 'Build consistency',
  athletic_performance: 'Support athletic performance',
  build_muscle: 'Build muscle',
  energy_recovery: 'Steady energy & recovery',
};

export function AssistantPage() {
  const { messages, sendMessage, clearChat, entries, water, goals, profile, showToast } = useApp();

  const [input, setInput] = useState('');
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [failedPrompt, setFailedPrompt] = useState<string | null>(null);
  const [confirmClear, setConfirmClear] = useState(false);
  const [clearing, setClearing] = useState(false);

  const scrollRef = useRef<HTMLDivElement>(null);
  const composerRef = useRef<HTMLTextAreaElement>(null);

  const today = todayKey();
  const units = profile?.units ?? 'imperial';
  const todayEntries = useMemo(() => entries.filter((e) => dateKeyOf(e.consumed_at) === today), [entries, today]);
  const todayTotals = useMemo(() => sumEntries(todayEntries), [todayEntries]);
  const todayWater = useMemo(
    () =>
      water
        .filter((w) => dateKeyOf(w.consumed_at) === today)
        .reduce((sum, w) => sum + Number(w.amount_ml || 0), 0),
    [water, today],
  );
  const calorieTarget = goals?.track_calories ? goals.calorie_target : null;
  const waterTarget = goals?.water_target_ml ?? 2400;

  const scrollToBottom = (behavior: ScrollBehavior = 'smooth') => {
    const el = scrollRef.current;
    if (!el) return;
    el.scrollTo({ top: el.scrollHeight, behavior });
  };

  useEffect(() => {
    const timer = window.setTimeout(() => scrollToBottom(messages.length > 0 ? 'smooth' : 'auto'), 40);
    return () => window.clearTimeout(timer);
  }, [messages.length, sending]);

  useEffect(() => {
    const el = composerRef.current;
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = `${Math.min(el.scrollHeight, 136)}px`;
  }, [input]);

  const handleSend = async (raw?: string) => {
    const content = (raw ?? input).trim();
    if (!content || sending) return;
    setError(null);
    setFailedPrompt(null);
    setSending(true);
    if (raw === undefined) setInput('');
    try {
      await sendMessage(content);
      composerRef.current?.focus();
    } catch (e) {
      setError(safeError(e, 'Fare could not reply just now. Please try again.'));
      setFailedPrompt(content);
      if (raw === undefined) setInput(content);
    } finally {
      setSending(false);
    }
  };

  const handleComposerKey = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) {
      e.preventDefault();
      void handleSend();
    }
  };

  const handleClear = async () => {
    setClearing(true);
    setError(null);
    try {
      await clearChat();
      setConfirmClear(false);
      showToast('Chat cleared', 'success');
    } catch (e) {
      setError(safeError(e, 'We could not clear your chat. Please try again.'));
    } finally {
      setClearing(false);
    }
  };

  const showEmpty = messages.length === 0 && !sending;

  return (
    <div className="space-y-6">
      <header>
        <p className="text-[13px] font-semibold text-leaf">Assistant</p>
        <h1 className="title-xl mt-1.5 text-ink">Ask Fare.</h1>
        <p className="mt-1.5 max-w-2xl text-sm leading-relaxed text-muted">
          Your diary, turned into practical answers. Fare looks at today’s totals, your goals, and recent meals to help
          with the next choice — no lectures, no guilt.
        </p>
      </header>

      <div className="grid items-start gap-5 xl:grid-cols-[minmax(0,1fr)_328px]">
        {/* Chat panel */}
        <section
          className="card-surface flex h-[calc(100dvh-14rem)] min-h-[540px] max-h-[840px] min-w-0 flex-col overflow-hidden"
          aria-label="Chat with Fare Coach"
        >
          <div className="flex min-h-[62px] shrink-0 items-center justify-between gap-3 border-b border-line px-4 py-3 sm:px-5">
            <div className="flex min-w-0 items-center gap-3">
              <span className="relative flex size-10 shrink-0 items-center justify-center rounded-2xl bg-primary text-primary-fg">
                <Sparkles className="size-[18px]" aria-hidden />
                <span className="absolute -bottom-0.5 -right-0.5 size-3 rounded-full border-2 border-[var(--surface)] bg-[#5fb37f]" aria-hidden />
              </span>
              <div className="min-w-0">
                <p className="font-display text-[1.05rem] font-bold leading-tight tracking-[-0.025em] text-ink">Fare Coach</p>
                <p className="truncate text-[11.5px] text-muted" aria-live="polite">
                  {sending ? 'Looking at your diary…' : 'Ready · uses your daily context'}
                </p>
              </div>
            </div>

            {confirmClear ? (
              <div className="flex items-center gap-1.5">
                <span className="hidden text-xs font-medium text-muted sm:inline">Clear all?</span>
                <Button variant="ghost" size="sm" onClick={() => setConfirmClear(false)} disabled={clearing}>
                  Cancel
                </Button>
                <Button variant="danger-soft" size="sm" onClick={() => void handleClear()} loading={clearing}>
                  Clear
                </Button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => setConfirmClear(true)}
                disabled={messages.length === 0 || sending}
                className="flex h-9 items-center gap-1.5 rounded-xl px-2.5 text-xs font-semibold text-muted transition hover:bg-surface-2 hover:text-ink disabled:opacity-35 disabled:hover:bg-transparent"
                aria-label="Clear chat history"
              >
                <Trash2 className="size-4" aria-hidden />
                <span className="hidden sm:inline">Clear chat</span>
              </button>
            )}
          </div>

          <div ref={scrollRef} className="thin-scroll min-h-0 flex-1 overflow-y-auto px-4 py-5 sm:px-6">
            {showEmpty ? (
              <div className="flex min-h-full flex-col items-center justify-center py-2 text-center">
                <div className="hero-glow relative flex size-16 items-center justify-center rounded-[24px] text-pear shadow-[0_18px_36px_-18px_rgba(23,63,42,0.55)]">
                  <Sparkles className="size-7" strokeWidth={1.7} aria-hidden />
                </div>
                <h2 className="font-display mt-4 text-[1.6rem] font-bold leading-tight tracking-[-0.035em] text-ink">
                  What would you like to know?
                </h2>
                <p className="mt-1.5 max-w-md text-sm leading-relaxed text-muted">
                  I can look at your meals, goals, and hydration to help with your next choice. Pick a question or type
                  your own below.
                </p>
                <div className="mt-5 grid w-full max-w-xl gap-2.5 sm:grid-cols-2">
                  {SUGGESTIONS.slice(0, 4).map((s) => (
                    <button
                      key={s.prompt}
                      type="button"
                      onClick={() => void handleSend(s.prompt)}
                      className="group flex items-center gap-3 rounded-2xl border border-line bg-surface p-3.5 text-left transition hover:-translate-y-0.5 hover:border-[#3e7e5b]/40 hover:shadow-card focus-visible:ring-2 focus-visible:ring-[var(--focus)]"
                    >
                      <span className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-primary-soft text-leaf transition group-hover:bg-primary group-hover:text-primary-fg">
                        <s.icon className="size-4" aria-hidden />
                      </span>
                      <span className="min-w-0">
                        <span className="block text-[13px] font-semibold leading-snug text-ink">{s.title}</span>
                        <span className="mt-0.5 block text-[11.5px] text-muted">{s.hint}</span>
                      </span>
                    </button>
                  ))}
                </div>
              </div>
            ) : (
              <ul className="space-y-4">
                {messages.map((m) => (
                  <MessageBubble key={m.id} message={m} />
                ))}
                {sending && (
                  <li className="flex items-end gap-2.5">
                    <span className="flex size-8 shrink-0 items-center justify-center rounded-xl bg-primary text-primary-fg">
                      <Sparkles className="size-3.5" aria-hidden />
                    </span>
                    <div className="rounded-2xl rounded-bl-md border border-line bg-surface-2/70 px-4 py-3">
                      <span className="flex items-center gap-2 text-xs font-medium text-muted">
                        <span className="flex items-center gap-1" aria-hidden>
                          <span className="typing-dot size-1.5 rounded-full bg-leaf" />
                          <span className="typing-dot size-1.5 rounded-full bg-leaf" />
                          <span className="typing-dot size-1.5 rounded-full bg-leaf" />
                        </span>
                        Looking at your diary…
                      </span>
                    </div>
                  </li>
                )}
              </ul>
            )}
          </div>

          {/* Composer */}
          <div className="shrink-0 border-t border-line bg-surface px-4 pb-3.5 pt-3 sm:px-5">
            {error && (
              <div className="mb-2.5 flex flex-wrap items-center gap-2 rounded-2xl border border-[var(--danger)]/30 bg-[var(--danger-soft)] px-3.5 py-2.5 text-xs font-medium text-[var(--danger-ink)]" role="alert">
                <AlertCircle className="size-4 shrink-0" aria-hidden />
                <span className="min-w-0 flex-1">{error}</span>
                {failedPrompt && (
                  <button
                    type="button"
                    onClick={() => void handleSend(failedPrompt)}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-surface px-2.5 py-1 text-[11.5px] font-semibold text-ink transition hover:bg-surface-2"
                  >
                    <RefreshCw className="size-3" aria-hidden />
                    Try again
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setError(null)}
                  className="rounded-full p-0.5 opacity-70 hover:opacity-100"
                  aria-label="Dismiss error"
                >
                  <X className="size-3.5" aria-hidden />
                </button>
              </div>
            )}

            <div className="relative">
              <label htmlFor="assistant-input" className="sr-only">
                Ask Fare Coach a question
              </label>
              <textarea
                id="assistant-input"
                ref={composerRef}
                value={input}
                onChange={(e) => setInput(e.target.value.slice(0, 800))}
                onKeyDown={handleComposerKey}
                rows={1}
                disabled={sending}
                placeholder={sending ? 'Fare is replying…' : 'Ask about your day, a meal, or a goal…'}
                className="block max-h-[136px] min-h-[48px] w-full resize-none rounded-2xl border border-line bg-surface-2/40 py-3 pl-4 pr-14 text-sm leading-relaxed text-ink placeholder:text-faint transition focus:border-[var(--focus)] focus:bg-surface focus:outline-none focus:ring-[3px] focus:ring-[var(--focus)]/15 disabled:opacity-70"
              />
              <button
                type="button"
                onClick={() => void handleSend()}
                disabled={!input.trim() || sending}
                className="absolute bottom-1.5 right-1.5 flex size-9 items-center justify-center rounded-full bg-primary text-primary-fg transition hover:bg-primary-hover disabled:bg-surface-2 disabled:text-faint"
                aria-label="Send message"
              >
                <ArrowUp className="size-4.5" strokeWidth={2.4} aria-hidden />
              </button>
            </div>
            <p className="mt-2 px-1 text-[11px] leading-relaxed text-muted">
              Enter to send · Shift + Enter for a new line. Fare’s coach gives general nutrition guidance, not medical
              advice.
            </p>
          </div>
        </section>

        {/* Context sidebar */}
        <aside className="space-y-4">
          <section className="card-surface p-5 sm:p-6" aria-label="What Fare Coach can see">
            <div className="flex items-center justify-between gap-2">
              <h2 className="title-md text-ink">What Fare sees</h2>
              <span className="rounded-full bg-surface-2 px-2.5 py-1 text-[10.5px] font-semibold text-muted">Today</span>
            </div>
            <p className="mt-1 text-xs text-muted">{formatDateLong(today)}</p>

            <div className="mt-4 space-y-3.5">
              <div>
                <div className="flex items-baseline justify-between gap-2 text-xs">
                  <span className="font-medium text-muted">Calories</span>
                  <span className="tnum font-semibold text-ink">
                    {formatKcal(todayTotals.calories)}
                    {calorieTarget ? <span className="font-normal text-muted"> / {formatKcal(calorieTarget)} kcal</span> : <span className="font-normal text-muted"> kcal</span>}
                  </span>
                </div>
                {calorieTarget && (
                  <ProgressBar value={pct(todayTotals.calories, calorieTarget)} max={100} color="#2f6b4f" className="mt-1.5" label="Calories eaten today" />
                )}
              </div>

              <div>
                <div className="flex items-baseline justify-between gap-2 text-xs">
                  <span className="font-medium text-muted">Protein</span>
                  <span className="tnum font-semibold text-ink">
                    {round(todayTotals.protein)} g
                    {goals?.track_protein ? <span className="font-normal text-muted"> / {round(goals.protein_target)} g</span> : null}
                  </span>
                </div>
                {goals?.track_protein && (
                  <ProgressBar value={pct(todayTotals.protein, goals.protein_target)} max={100} color="#3e7e5b" className="mt-1.5" label="Protein eaten today" />
                )}
              </div>

              <div>
                <div className="flex items-baseline justify-between gap-2 text-xs">
                  <span className="font-medium text-muted">Water</span>
                  <span className="tnum font-semibold text-ink">
                    {formatWater(todayWater, units)}
                    <span className="font-normal text-muted"> / {formatWater(waterTarget, units)}</span>
                  </span>
                </div>
                <ProgressBar value={pct(todayWater, waterTarget)} max={100} color="#4e93b5" trackClassName="bg-[#e4f1f7]" className="mt-1.5" label="Water today" />
              </div>

              <div className="flex items-center justify-between rounded-xl bg-surface-2/60 px-3 py-2 text-xs">
                <span className="font-medium text-muted">Meals logged today</span>
                <span className="tnum font-semibold text-ink">{todayEntries.length}</span>
              </div>
            </div>

            {(profile?.primary_goal || (profile?.dietary_preferences?.length ?? 0) > 0 || (profile?.allergies?.length ?? 0) > 0) && (
              <div className="mt-4 border-t border-line pt-3.5">
                <p className="text-[11px] font-semibold text-muted">Your profile</p>
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {profile?.primary_goal && (
                    <span className="rounded-full bg-primary-soft px-2.5 py-1 text-[11px] font-medium text-ink">
                      {GOAL_LABELS[profile.primary_goal] ?? profile.primary_goal}
                    </span>
                  )}
                  {profile?.dietary_preferences?.map((pref) => (
                    <span key={pref} className="rounded-full bg-surface-2 px-2.5 py-1 text-[11px] font-medium capitalize text-muted">
                      {pref.replace(/_/g, ' ')}
                    </span>
                  ))}
                  {profile?.allergies?.map((allergy) => (
                    <span key={allergy} className="rounded-full bg-[var(--danger-soft)] px-2.5 py-1 text-[11px] font-medium text-[var(--danger-ink)]">
                      No {allergy.replace(/_/g, ' ')}
                    </span>
                  ))}
                </div>
              </div>
            )}
          </section>

          <section className="card-surface p-5 sm:p-6" aria-label="Suggested questions">
            <h2 className="text-sm font-semibold text-ink">Try asking</h2>
            <div className="mt-3 space-y-1.5">
              {SUGGESTIONS.map((s) => (
                <button
                  key={s.prompt}
                  type="button"
                  onClick={() => void handleSend(s.prompt)}
                  disabled={sending}
                  className="flex w-full items-center gap-2.5 rounded-xl px-2.5 py-2 text-left text-[12.5px] font-medium text-muted transition hover:bg-surface-2 hover:text-ink disabled:opacity-50"
                >
                  <s.icon className="size-3.5 shrink-0 text-leaf" aria-hidden />
                  <span className="min-w-0 flex-1">{s.title}</span>
                  <ArrowUp className="size-3.5 rotate-45 text-faint" aria-hidden />
                </button>
              ))}
            </div>
          </section>

          <div className="flex items-start gap-2.5 rounded-3xl border border-line bg-surface px-4 py-4">
            <AlertCircle className="mt-0.5 size-4 shrink-0 text-leaf" aria-hidden />
            <p className="text-[11.5px] leading-relaxed text-muted">
              Fare’s coach offers general, habit-focused guidance and cannot diagnose or treat health conditions. For
              medical or dietetic advice, speak with a qualified professional.
            </p>
          </div>
        </aside>
      </div>
    </div>
  );
}

function MessageBubble({ message }: { message: ChatMessage }) {
  if (message.role === 'user') {
    return (
      <li className="flex flex-col items-end">
        <div className="max-w-[86%] rounded-2xl rounded-br-md bg-primary px-4 py-2.5 text-sm leading-relaxed text-primary-fg shadow-sm sm:max-w-[78%]">
          <p className="whitespace-pre-wrap break-words">{message.content}</p>
        </div>
        <span className="mt-1 px-1 text-[10.5px] text-faint">You · {formatTime(message.created_at)}</span>
      </li>
    );
  }
  return (
    <li className="flex items-start gap-2.5">
      <span className="mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-xl bg-primary text-primary-fg">
        <Sparkles className="size-3.5" aria-hidden />
      </span>
      <div className="min-w-0 max-w-[calc(100%-2.5rem)] flex-1">
        <div className="rounded-2xl rounded-tl-md border border-line bg-surface-2/60 px-4 py-3 text-sm leading-relaxed text-ink">
          <AssistantContent content={message.content} />
        </div>
        <span className="mt-1 block px-1 text-[10.5px] text-faint">Fare Coach · {formatTime(message.created_at)}</span>
      </div>
    </li>
  );
}

function renderInline(text: string) {
  const parts = text.split(/(\*\*[^*]+\*\*)/g);
  return parts.map((part, i) => {
    if (part.startsWith('**') && part.endsWith('**') && part.length > 4) {
      return (
        <strong key={i} className="font-semibold text-ink">
          {part.slice(2, -2)}
        </strong>
      );
    }
    return <span key={i}>{part}</span>;
  });
}

function AssistantContent({ content }: { content: string }) {
  const lines = content.split('\n');
  const blocks: ReactNode[] = [];
  let bullets: { marker: string; text: string }[] = [];

  const flushBullets = () => {
    if (bullets.length === 0) return;
    blocks.push(
      <ul key={`list-${blocks.length}`} className="my-2 space-y-1.5">
        {bullets.map((b, i) => (
          <li key={i} className="flex items-start gap-2">
            <span className="mt-[7px] size-1.5 shrink-0 rounded-full bg-leaf" aria-hidden />
            <span className="min-w-0 flex-1">{renderInline(b.text)}</span>
          </li>
        ))}
      </ul>,
    );
    bullets = [];
  };

  lines.forEach((raw, index) => {
    const line = raw.trim();
    if (!line) {
      flushBullets();
      return;
    }
    const bullet = line.match(/^(?:[-•*]|\d+[.)])\s+(.*)$/);
    if (bullet) {
      bullets.push({ marker: '', text: bullet[1] });
      return;
    }
    flushBullets();
    blocks.push(
      <p key={`p-${index}`} className={cn(blocks.length > 0 && 'mt-2')}>
        {renderInline(line)}
      </p>,
    );
  });
  flushBullets();

  return <div className="break-words">{blocks}</div>;
}
