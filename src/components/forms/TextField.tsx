import { useId } from 'react';
import { cn } from '@/utils/cn';

export interface TextFieldProps {
  label: string;
  value: string;
  onChange: (value: string) => void;
  maxLength: number;
  description?: string;
  placeholder?: string;
  multiline?: boolean;
  required?: boolean;
  error?: string;
  autoComplete?: string;
  className?: string;
}

/** Campo de texto com limite visível. O conteúdo é tratado sempre como texto puro. */
export function TextField({ label, value, onChange, maxLength, description, placeholder, multiline, required, error, autoComplete = 'off', className }: TextFieldProps) {
  const id = useId();
  const describedBy = [description && `${id}-desc`, error && `${id}-err`].filter(Boolean).join(' ') || undefined;
  const common = {
    id,
    value,
    maxLength,
    placeholder,
    required,
    autoComplete,
    'aria-invalid': error ? true : undefined,
    'aria-describedby': describedBy,
    className: cn(
      'w-full rounded-ww border bg-bg-secondary px-3 text-ink placeholder:text-placeholder hover:border-ink-muted focus:border-accent',
      error ? 'border-danger' : 'border-line-control',
      multiline ? 'min-h-24 py-2' : 'h-10',
    ),
  };
  return (
    <div className={cn('flex min-w-0 flex-col gap-1.5', className)}>
      <div className="flex items-baseline justify-between gap-2">
        <label htmlFor={id} className="text-sm font-medium text-ink">
          {label}
          {required && <span className="text-danger"> *</span>}
          {required && <span className="ww-sr-only"> (obrigatório)</span>}
        </label>
        {multiline && (
          <span className="text-[0.7rem] text-ink-muted" aria-hidden>
            {value.length}/{maxLength}
          </span>
        )}
      </div>
      {multiline ? (
        <textarea {...common} onChange={(e) => onChange(e.target.value)} />
      ) : (
        <input type="text" {...common} onChange={(e) => onChange(e.target.value)} />
      )}
      {description && <p id={`${id}-desc`} className="text-xs text-ink-muted">{description}</p>}
      {error && <p id={`${id}-err`} className="text-xs text-danger">{error}</p>}
    </div>
  );
}
