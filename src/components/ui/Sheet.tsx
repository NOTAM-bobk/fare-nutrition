import type { ReactNode } from 'react';
import * as Dialog from '@radix-ui/react-dialog';
import { X } from 'lucide-react';
import { cn } from '@/lib/utils';

export interface SheetProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: ReactNode;
  description?: ReactNode;
  children: ReactNode;
  footer?: ReactNode;
  side?: 'right' | 'center';
  className?: string;
  bodyClassName?: string;
  headerClassName?: string;
  footerClassName?: string;
}

export function Sheet({
  open,
  onOpenChange,
  title,
  description,
  children,
  footer,
  side = 'right',
  className,
  bodyClassName,
  headerClassName,
  footerClassName,
}: SheetProps) {
  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <Dialog.Portal>
        <Dialog.Overlay className="dialog-overlay" />
        <Dialog.Content
          className={cn('dialog-sheet', side === 'right' ? 'dialog-sheet--right' : 'dialog-sheet--center', className)}
          aria-describedby={description ? undefined : undefined}
        >
          <div className={cn('flex shrink-0 items-start justify-between gap-4 border-b border-line px-5 py-4 sm:px-6', headerClassName)}>
            <div className="min-w-0">
              <Dialog.Title className="title-md text-ink">{title}</Dialog.Title>
              {description && <Dialog.Description className="mt-0.5 text-[13px] leading-relaxed text-muted">{description}</Dialog.Description>}
            </div>
            <Dialog.Close asChild>
              <button
                type="button"
                className="-mr-1.5 -mt-1 flex size-9 shrink-0 items-center justify-center rounded-full text-muted transition hover:bg-surface-2 hover:text-ink"
                aria-label="Close"
              >
                <X className="size-4.5" aria-hidden />
              </button>
            </Dialog.Close>
          </div>
          <div className={cn('thin-scroll min-h-0 flex-1 overflow-y-auto px-5 py-5 sm:px-6', bodyClassName)}>{children}</div>
          {footer && <div className={cn('shrink-0 border-t border-line bg-surface px-5 py-4 sm:px-6', footerClassName)}>{footer}</div>}
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
