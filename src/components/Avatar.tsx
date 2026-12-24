import { cn, initials } from '@/lib/utils';

const sizes = {
  xs: 'size-7 text-[10px]',
  sm: 'size-9 text-xs',
  md: 'size-11 text-sm',
  lg: 'size-16 text-lg',
  xl: 'size-24 text-2xl',
};

export function Avatar({
  name,
  src,
  size = 'md',
  className,
}: {
  name: string | null | undefined;
  src?: string | null;
  size?: keyof typeof sizes;
  className?: string;
}) {
  return (
    <span
      className={cn(
        'relative inline-flex shrink-0 items-center justify-center overflow-hidden rounded-full bg-[#d6f28b] font-display font-bold text-[#173f2a] ring-2 ring-white/20',
        sizes[size],
        className,
      )}
      aria-hidden={!name}
    >
      {src ? (
        <img src={src} alt={name ? `${name}'s profile` : ''} className="size-full object-cover" />
      ) : (
        <span>{initials(name)}</span>
      )}
    </span>
  );
}
