import { useId } from 'react';
import { cn } from '@/utils/cn';

export interface TimeFieldProps {
  label: string;
  /** Minuto do dia (0–1439; 1440 = 24:00 quando `allowEndOfDay`). */
  value: number;
  onChange: (minute: number) => void;
  /** Passo dos minutos oferecidos (o valor atual sempre aparece, mesmo fora do passo). */
  step?: number;
  /** Oferece 24:00 (fim do dia) — usado no fim de janelas de horário. */
  allowEndOfDay?: boolean;
  description?: string;
  disabled?: boolean;
  className?: string;
}

const pad = (n: number) => String(n).padStart(2, '0');

/** Horário (hora e minuto) em dois seletores nativos — acessível por teclado e leitor de tela. */
export function TimeField({ label, value, onChange, step = 5, allowEndOfDay = false, description, disabled, className }: TimeFieldProps) {
  const id = useId();
  const hour = Math.floor(value / 60);
  const minute = value % 60;
  const hours = Array.from({ length: allowEndOfDay ? 25 : 24 }, (_, h) => h);
  const minutes = [...new Set([...Array.from({ length: Math.ceil(60 / step) }, (_, i) => i * step), minute])].sort((a, b) => a - b);
  const set = (h: number, m: number) => onChange(h >= 24 ? 1440 : h * 60 + m);
  const control = 'h-10 min-w-0 rounded-ww border border-line-control bg-bg-secondary px-2 tabular-nums text-ink focus:border-accent disabled:opacity-disabled';
  return (
    <fieldset className={cn('min-w-0', className)} aria-describedby={description ? `${id}-desc` : undefined} disabled={disabled}>
      <legend className="mb-1.5 text-sm font-medium text-ink">{label}</legend>
      <div className="flex items-center gap-1.5">
        <label htmlFor={`${id}-h`} className="ww-sr-only">Hora</label>
        <select id={`${id}-h`} value={hour} className={control} onChange={(e) => set(Number(e.target.value), minute)}>
          {hours.map((h) => <option key={h} value={h}>{pad(h)}</option>)}
        </select>
        <span aria-hidden className="text-ink-muted">:</span>
        <label htmlFor={`${id}-m`} className="ww-sr-only">Minuto</label>
        <select id={`${id}-m`} value={minute} className={control} disabled={hour >= 24} onChange={(e) => set(hour, Number(e.target.value))}>
          {minutes.map((m) => <option key={m} value={m}>{pad(m)}</option>)}
        </select>
      </div>
      {description && <p id={`${id}-desc`} className="mt-1 text-xs text-ink-muted">{description}</p>}
    </fieldset>
  );
}
