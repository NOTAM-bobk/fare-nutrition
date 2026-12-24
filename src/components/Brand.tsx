import { Link } from 'react-router-dom';
import { cn } from '@/lib/utils';

export function BrandMark({ className, tone = 'on-light' }: { className?: string; tone?: 'on-light' | 'on-dark' }) {
  const ring = tone === 'on-dark' ? '#d6f28b' : 'var(--primary)';
  const dot = tone === 'on-dark' ? '#d6f28b' : 'var(--primary)';
  const leaf = tone === 'on-dark' ? '#f6f7f2' : 'var(--leaf)';
  return (
    <svg viewBox="0 0 40 40" className={cn('size-8 shrink-0', className)} aria-hidden fill="none">
      <circle cx="20" cy="22.5" r="13.5" stroke={ring} strokeWidth="2.6" />
      <circle cx="20" cy="22.5" r="6.3" fill={dot} />
      <path d="M20 10.5c1.3-4.6 5.4-7 10.6-7-.9 5-4.5 8.4-10.6 8.6" fill={leaf} />
    </svg>
  );
}

export function Brand({
  tone = 'on-light',
  to,
  showTagline = false,
  className,
  markClassName,
}: {
  tone?: 'on-light' | 'on-dark';
  to?: string;
  showTagline?: boolean;
  className?: string;
  markClassName?: string;
}) {
  const content = (
    <span className={cn('inline-flex items-center gap-2.5', className)}>
      <BrandMark tone={tone} className={markClassName} />
      <span className="flex flex-col leading-none">
        <span
          className={cn(
            'font-display text-[1.72rem] font-extrabold leading-none tracking-[-0.06em]',
            tone === 'on-dark' ? 'text-white' : 'text-ink',
          )}
        >
          fare<span className={tone === 'on-dark' ? 'text-pear' : 'text-leaf'}>.</span>
        </span>
        {showTagline && (
          <span className={cn('mt-1 text-[10.5px] font-medium', tone === 'on-dark' ? 'text-white/55' : 'text-muted')}>
            nutrition made clear
          </span>
        )}
      </span>
    </span>
  );
  if (to) {
    return (
      <Link to={to} className="inline-flex rounded-xl focus-visible:outline-2 focus-visible:outline-offset-4" aria-label="Fare home">
        {content}
      </Link>
    );
  }
  return content;
}
