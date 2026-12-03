import { useId } from 'react';
import { ChevronDown } from 'lucide-react';
import { cn } from '@/utils/cn';

export interface SelectOption<T extends string> {
  value: T;
  label: string;
  disabled?: boolean;
}

export interface SelectProps<T extends string> {
  label: string;
  value: T;
  options: ReadonlyArray<SelectOption<T>>;
  onChange: (value: T) => void;
  description?: string;
  disabled?: boolean;
  className?: string;
}

/** Select nativo estilizado (melhor acessibilidade em celulares e leitores). */
export function Select<T extends string>({ label, value, options, onChange, description, disabled, className }: SelectProps<T>) {
  const id = useId();
  const descId = `${id}-desc`;
  return (
    <div className={cn('flex flex-col gap-1.5', className)}>
      <label htmlFor={id} className="text-sm font-medium text-ink">
        {label}
      </label>
      <div className="relative">
        <select
          id={id}
          value={value}
          disabled={disabled}
          aria-describedby={description ? descId : undefined}
          onChange={(e) => onChange(e.target.value as T)}
          className="h-10 w-full appearance-none rounded-ww border border-line-control bg-bg-secondary pl-3 pr-9 text-ink hover:border-ink-muted focus:border-accent disabled:opacity-disabled"
        >
          {options.map((o) => (
            <option key={o.value} value={o.value} disabled={o.disabled}>
              {o.label}
            </option>
          ))}
        </select>
        <ChevronDown aria-hidden className="pointer-events-none absolute right-3 top-1/2 size-4 -translate-y-1/2 text-ink-muted" />
      </div>
      {description && (
        <p id={descId} className="text-xs text-ink-muted">
          {description}
        </p>
      )}
    </div>
  );
}
