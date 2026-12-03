import { useId } from 'react';
import { cn } from '@/utils/cn';

export interface RangeFieldProps {
  label: string;
  value: number;
  min: number;
  max: number;
  step?: number;
  onChange: (value: number) => void;
  valueText?: (v: number) => string;
  className?: string;
}

/** Controle deslizante acessível com valor textual visível. */
export function RangeField({ label, value, min, max, step = 1, onChange, valueText, className }: RangeFieldProps) {
  const id = useId();
  const text = valueText ? valueText(value) : String(value);
  return (
    <div className={cn('flex min-w-0 flex-col gap-1', className)}>
      <div className="flex items-baseline justify-between gap-2">
        <label htmlFor={id} className="text-sm text-ink">{label}</label>
        <span className="text-xs tabular-nums text-ink-muted" aria-hidden>{text}</span>
      </div>
      <input
        id={id}
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        aria-valuetext={text}
        onChange={(e) => onChange(Number(e.target.value))}
        className="w-full accent-[var(--ww-accent)]"
      />
    </div>
  );
}
