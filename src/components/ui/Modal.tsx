import { useId, type ReactNode, type RefObject } from 'react';
import { createPortal } from 'react-dom';
import { X } from 'lucide-react';
import { useFocusTrap } from '@/hooks/useFocusTrap';
import { cn } from '@/utils/cn';
import { IconButton } from './IconButton';

export interface ModalProps {
  open: boolean;
  onClose: () => void;
  title: string;
  description?: ReactNode;
  children?: ReactNode;
  footer?: ReactNode;
  size?: 'sm' | 'md' | 'lg';
  role?: 'dialog' | 'alertdialog';
  initialFocus?: RefObject<HTMLElement | null>;
  /** Permite fechar clicando fora (padrão: sim). */
  dismissOnBackdrop?: boolean;
}

/** Diálogo modal acessível: foco preso, Escape fecha, foco restaurado. */
export function Modal({
  open,
  onClose,
  title,
  description,
  children,
  footer,
  size = 'md',
  role = 'dialog',
  initialFocus,
  dismissOnBackdrop = true,
}: ModalProps) {
  const titleId = useId();
  const descId = useId();
  const ref = useFocusTrap<HTMLDivElement>(open, onClose, initialFocus);
  if (!open) return null;

  return createPortal(
    <div className="fixed inset-0 z-50 flex items-end justify-center p-3 sm:items-center sm:p-6">
      <div
        aria-hidden
        className="absolute inset-0 bg-overlay backdrop-blur-[2px]"
        onClick={dismissOnBackdrop ? onClose : undefined}
      />
      <div
        ref={ref}
        role={role}
        aria-modal="true"
        aria-labelledby={titleId}
        aria-describedby={description ? descId : undefined}
        tabIndex={-1}
        className={cn(
          'ww-frame ww-animate-in relative flex max-h-[90dvh] w-full flex-col rounded-ww shadow-2xl shadow-black/60',
          size === 'sm' ? 'max-w-md' : size === 'md' ? 'max-w-lg' : 'max-w-2xl',
        )}
      >
        <div className="flex items-start justify-between gap-3 border-b border-line px-5 py-4">
          <div className="min-w-0">
            <h2 id={titleId} className="font-display text-lg text-accent-strong">
              {title}
            </h2>
            {description && (
              <div id={descId} className="mt-1 text-sm text-ink-muted">
                {description}
              </div>
            )}
          </div>
          <IconButton label="Fechar" icon={<X />} size="sm" onClick={onClose} />
        </div>
        {children && <div className="overflow-y-auto px-5 py-4 text-ink">{children}</div>}
        {footer && <div className="flex flex-wrap justify-end gap-2 border-t border-line px-5 py-3">{footer}</div>}
      </div>
    </div>,
    document.body,
  );
}
