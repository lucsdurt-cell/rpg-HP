import { useId, type ReactNode } from 'react';
import { Check } from 'lucide-react';
import { cn } from '@/utils/cn';

export interface OptionCardItem<T extends string> {
  value: T;
  label: string;
  description?: string;
  /** Rótulo textual extra (ex.: raridade), nunca apenas cor. */
  tag?: string;
  disabled?: boolean;
  disabledReason?: string;
}

export interface OptionCardsProps<T extends string> {
  legend: string;
  value: T;
  options: ReadonlyArray<OptionCardItem<T>>;
  onChange: (value: T) => void;
  description?: ReactNode;
  columns?: 1 | 2 | 3;
  hideLegend?: boolean;
}

/** Grupo de opções em cartões (radio nativo: setas do teclado funcionam). */
export function OptionCards<T extends string>({ legend, value, options, onChange, description, columns = 2, hideLegend }: OptionCardsProps<T>) {
  const name = useId();
  return (
    <fieldset className="min-w-0">
      <legend className={cn('mb-2 text-sm font-medium text-ink', hideLegend && 'ww-sr-only')}>{legend}</legend>
      {description && <p className="-mt-1 mb-2 text-xs text-ink-muted">{description}</p>}
      <div className={cn('grid gap-2', columns === 2 && 'sm:grid-cols-2', columns === 3 && 'sm:grid-cols-2 lg:grid-cols-3')}>
        {options.map((o) => {
          const selected = o.value === value;
          const id = `${name}-${o.value}`;
          return (
            <label
              key={o.value}
              htmlFor={id}
              className={cn(
                'relative flex min-w-0 cursor-pointer flex-col gap-1 rounded-ww border p-3 text-left transition-colors has-[:focus-visible]:outline has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-accent',
                selected ? 'border-accent bg-accent/10' : 'border-line bg-bg-secondary/60 hover:border-ink-muted',
                o.disabled && 'cursor-not-allowed opacity-disabled',
              )}
            >
              <input
                id={id}
                type="radio"
                name={name}
                value={o.value}
                checked={selected}
                disabled={o.disabled}
                onChange={() => onChange(o.value)}
                className="ww-sr-only"
              />
              <span className="flex items-start justify-between gap-2">
                <span className="text-sm font-semibold text-ink">{o.label}</span>
                {selected && (
                  <span className="flex shrink-0 items-center gap-1 text-[0.7rem] text-accent-strong">
                    <Check aria-hidden className="size-3.5" />
                    Selecionado
                  </span>
                )}
              </span>
              {o.tag && <span className="text-[0.7rem] uppercase tracking-wider text-ink-muted">{o.tag}</span>}
              {o.description && <span className="text-xs leading-relaxed text-ink-muted">{o.description}</span>}
              {o.disabled && o.disabledReason && <span className="text-xs text-danger">{o.disabledReason}</span>}
            </label>
          );
        })}
      </div>
    </fieldset>
  );
}
