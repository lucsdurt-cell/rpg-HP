import { cloneElement, isValidElement, useId, useState, type FocusEvent, type KeyboardEvent, type MouseEvent, type ReactElement, type ReactNode } from 'react';
import { cn } from '@/utils/cn';

type TriggerProps = {
  'aria-describedby'?: string;
  onMouseEnter?: (e: MouseEvent<HTMLElement>) => void;
  onMouseLeave?: (e: MouseEvent<HTMLElement>) => void;
  onFocus?: (e: FocusEvent<HTMLElement>) => void;
  onBlur?: (e: FocusEvent<HTMLElement>) => void;
  onKeyDown?: (e: KeyboardEvent<HTMLElement>) => void;
};

export interface TooltipProps {
  content: ReactNode;
  /** Elemento interativo (botão ou link) que recebe os eventos. */
  children: ReactElement<TriggerProps>;
  side?: 'top' | 'bottom' | 'right';
  className?: string;
}

/** Dica exibida em hover e foco; Escape esconde. Associada via aria-describedby. */
export function Tooltip({ content, children, side = 'top', className }: TooltipProps) {
  const [visible, setVisible] = useState(false);
  const id = useId();
  if (!isValidElement(children)) return children;
  const p = children.props;
  const trigger = cloneElement(children, {
    'aria-describedby': visible ? id : p['aria-describedby'],
    onMouseEnter: (e) => {
      p.onMouseEnter?.(e);
      setVisible(true);
    },
    onMouseLeave: (e) => {
      p.onMouseLeave?.(e);
      setVisible(false);
    },
    onFocus: (e) => {
      p.onFocus?.(e);
      setVisible(true);
    },
    onBlur: (e) => {
      p.onBlur?.(e);
      setVisible(false);
    },
    onKeyDown: (e) => {
      p.onKeyDown?.(e);
      if (e.key === 'Escape') setVisible(false);
    },
  });

  return (
    <span className={cn('relative inline-flex', className)}>
      {trigger}
      {visible && (
        <span
          id={id}
          role="tooltip"
          className={cn(
            'pointer-events-none absolute z-50 w-max max-w-64 rounded border border-line bg-surface-raised px-2.5 py-1.5 text-xs leading-snug text-ink shadow-lg shadow-black/40',
            side === 'top' && 'bottom-full left-1/2 mb-2 -translate-x-1/2',
            side === 'bottom' && 'top-full left-1/2 mt-2 -translate-x-1/2',
            side === 'right' && 'left-full top-1/2 ml-2 -translate-y-1/2',
          )}
        >
          {content}
        </span>
      )}
    </span>
  );
}
