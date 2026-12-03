import { useId } from 'react';
import { cn } from '@/utils/cn';

export interface SwitchProps {
  label: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
  description?: string;
  disabled?: boolean;
  className?: string;
}

/** Interruptor com role="switch" e estado textual visível (Ativado/Desativado). */
export function Switch({ label, checked, onChange, description, disabled, className }: SwitchProps) {
  const id = useId();
  return (
    <div className={cn('flex items-start justify-between gap-4', disabled && 'opacity-disabled', className)}>
      <div className="min-w-0">
        <label htmlFor={id} className="text-sm font-medium text-ink">
          {label}
        </label>
        {description && (
          <p id={`${id}-desc`} className="text-xs text-ink-muted">
            {description}
          </p>
        )}
      </div>
      <button
        id={id}
        type="button"
        role="switch"
        aria-checked={checked}
        aria-describedby={description ? `${id}-desc` : undefined}
        disabled={disabled}
        onClick={() => onChange(!checked)}
        className="group flex shrink-0 items-center gap-2"
      >
        <span className="w-20 text-right text-xs text-ink-muted" aria-hidden>
          {checked ? 'Ativado' : 'Desativado'}
        </span>
        <span
          className={cn(
            'relative inline-flex h-6 w-11 items-center rounded-full border transition-colors',
            checked ? 'border-accent bg-accent/80' : 'border-line-control bg-bg-secondary group-hover:border-ink-muted',
          )}
        >
          <span
            className={cn(
              'inline-block size-4 rounded-full transition-transform',
              checked ? 'translate-x-6 bg-on-accent' : 'translate-x-1 bg-ink-muted',
            )}
          />
        </span>
      </button>
    </div>
  );
}
