import { CalendarDays, ChevronLeft, ChevronRight } from 'lucide-react';
import { format } from 'date-fns';
import { addDaysKey, cn, dayLabel, parseDateKey, todayKey } from '@/lib/utils';

export function DateNavigator({
  dateKey,
  onChange,
  maxDate = todayKey(),
  className,
}: {
  dateKey: string;
  onChange: (dateKey: string) => void;
  maxDate?: string;
  className?: string;
}) {
  const label = dayLabel(dateKey);
  const isNamedDay = label === 'Today' || label === 'Yesterday';
  const secondary = isNamedDay ? format(parseDateKey(dateKey), 'MMM d, yyyy') : format(parseDateKey(dateKey), 'yyyy');
  const canGoNext = dateKey < maxDate;
  return (
    <div className={cn('inline-flex items-center gap-0.5 rounded-2xl border border-line bg-surface p-1 shadow-card', className)}>
      <button
        type="button"
        onClick={() => onChange(addDaysKey(dateKey, -1))}
        className="flex size-9 items-center justify-center rounded-xl text-muted transition hover:bg-surface-2 hover:text-ink"
        aria-label="Previous day"
      >
        <ChevronLeft className="size-4" aria-hidden />
      </button>
      <label className="relative flex cursor-pointer items-center gap-2 rounded-xl px-2.5 py-1.5 transition hover:bg-surface-2">
        <CalendarDays className="size-4 shrink-0 text-leaf" aria-hidden />
        <span className="text-sm font-semibold text-ink">{label}</span>
        <span className="hidden text-xs text-muted sm:inline">{secondary}</span>
        <input
          type="date"
          value={dateKey}
          max={maxDate}
          onChange={(e) => {
            const value = e.target.value;
            if (value) onChange(value > maxDate ? maxDate : value);
          }}
          className="absolute inset-0 size-full cursor-pointer opacity-0"
          aria-label="Choose a date"
        />
      </label>
      <button
        type="button"
        onClick={() => onChange(addDaysKey(dateKey, 1))}
        disabled={!canGoNext}
        className="flex size-9 items-center justify-center rounded-xl text-muted transition hover:bg-surface-2 hover:text-ink disabled:opacity-30 disabled:hover:bg-transparent"
        aria-label="Next day"
      >
        <ChevronRight className="size-4" aria-hidden />
      </button>
    </div>
  );
}
