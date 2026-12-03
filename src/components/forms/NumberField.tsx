import { useEffect, useId, useState } from 'react';
import { cn } from '@/utils/cn';

export interface NumberFieldProps {
  label: string;
  value: number | null;
  onChange: (value: number | null) => void;
  /** Converte o texto digitado; null = inválido. */
  parse?: (raw: string) => number | null;
  min?: number;
  max?: number;
  description?: string;
  allowEmpty?: boolean;
  suffix?: string;
  className?: string;
  hideLabel?: boolean;
}

const defaultParse = (raw: string) => (/^\s*-?\d+\s*$/.test(raw) ? Number(raw) : null);

/**
 * Campo numérico inteiro. Mantém o texto digitado localmente e só propaga
 * valores válidos; mostra o erro em texto (nunca apenas por cor).
 */
export function NumberField({ label, value, onChange, parse = defaultParse, min, max, description, allowEmpty, suffix, className, hideLabel }: NumberFieldProps) {
  const id = useId();
  const [text, setText] = useState(value === null ? '' : String(value));
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    setText(value === null ? '' : String(value));
    setError(null);
  }, [value]);

  const commit = (raw: string) => {
    setText(raw);
    if (raw.trim() === '' && allowEmpty) {
      setError(null);
      onChange(null);
      return;
    }
    const n = parse(raw);
    if (n === null || !Number.isFinite(n)) return setError('Digite um número inteiro válido.');
    if (min !== undefined && n < min) return setError(`Mínimo: ${min}.`);
    if (max !== undefined && n > max) return setError(`Máximo: ${max}.`);
    setError(null);
    onChange(n);
  };

  return (
    <div className={cn('flex min-w-0 flex-col gap-1', className)}>
      <label htmlFor={id} className={cn('text-sm font-medium text-ink', hideLabel && 'ww-sr-only')}>
        {label}
      </label>
      <div className="flex items-center gap-2">
        <input
          id={id}
          type="text"
          inputMode="numeric"
          value={text}
          aria-invalid={error ? true : undefined}
          aria-describedby={[description && `${id}-desc`, error && `${id}-err`].filter(Boolean).join(' ') || undefined}
          onChange={(e) => commit(e.target.value)}
          className={cn('h-10 w-full min-w-0 rounded-ww border bg-bg-secondary px-3 tabular-nums text-ink focus:border-accent', error ? 'border-danger' : 'border-line-control')}
        />
        {suffix && <span className="shrink-0 text-xs text-ink-muted">{suffix}</span>}
      </div>
      {description && <p id={`${id}-desc`} className="text-xs text-ink-muted">{description}</p>}
      {error && <p id={`${id}-err`} role="alert" className="text-xs text-danger">{error}</p>}
    </div>
  );
}
