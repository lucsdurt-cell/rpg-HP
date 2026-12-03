import { cn } from '@/utils/cn';

export interface ChipSelectProps<T extends string> {
  legend: string;
  values: readonly T[];
  options: ReadonlyArray<{ value: T; label: string }>;
  onChange: (values: T[]) => void;
  max?: number;
  description?: string;
}

/** Seleção múltipla em "chips" (botões com aria-pressed). */
export function ChipSelect<T extends string>({ legend, values, options, onChange, max, description }: ChipSelectProps<T>) {
  const full = max !== undefined && values.length >= max;
  return (
    <fieldset className="min-w-0">
      <legend className="mb-2 text-sm font-medium text-ink">
        {legend}
        {max !== undefined && <span className="ml-2 text-xs font-normal text-ink-muted">({values.length}/{max})</span>}
      </legend>
      {description && <p className="-mt-1 mb-2 text-xs text-ink-muted">{description}</p>}
      <div className="flex flex-wrap gap-2">
        {options.map((o) => {
          const on = values.includes(o.value);
          return (
            <button
              key={o.value}
              type="button"
              aria-pressed={on}
              disabled={!on && full}
              onClick={() => onChange(on ? values.filter((v) => v !== o.value) : [...values, o.value])}
              className={cn(
                'rounded-full border px-3 py-1 text-xs transition-colors disabled:opacity-disabled',
                on ? 'border-accent bg-accent/15 text-ink' : 'border-line text-ink-muted hover:border-ink-muted',
              )}
            >
              {on && <span aria-hidden>✓ </span>}
              {o.label}
            </button>
          );
        })}
      </div>
    </fieldset>
  );
}
