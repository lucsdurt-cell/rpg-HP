import { useEffect, useId, useState } from 'react';
import { isValidGameDate, type SimpleDate } from '@/engine/creation/dates';
import { cn } from '@/utils/cn';

const MONTHS = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];

export interface DateFieldProps {
  legend: string;
  value: SimpleDate;
  onChange: (value: SimpleDate) => void;
  description?: string;
}

/** Data em três campos (dia, mês, ano). Só propaga datas existentes (inclui bissextos). */
export function DateField({ legend, value, onChange, description }: DateFieldProps) {
  const id = useId();
  const [day, setDay] = useState(String(value.day));
  const [month, setMonth] = useState(value.month);
  const [year, setYear] = useState(String(value.year));
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    setDay(String(value.day));
    setMonth(value.month);
    setYear(String(value.year));
    setError(null);
  }, [value]);

  const commit = (d: string, m: number, y: string) => {
    const candidate = { day: Number(d), month: m, year: Number(y) };
    if (!/^\d{1,2}$/.test(d) || !/^\d{1,4}$/.test(y) || !isValidGameDate(candidate)) {
      setError('Data inexistente. Confira dia, mês e ano (29/02 só em anos bissextos).');
      return;
    }
    setError(null);
    onChange(candidate);
  };

  const input = 'h-10 min-w-0 rounded-ww border bg-bg-secondary px-2 tabular-nums text-ink focus:border-accent';
  return (
    <fieldset className="min-w-0" aria-describedby={error ? `${id}-err` : description ? `${id}-desc` : undefined}>
      <legend className="mb-1.5 text-sm font-medium text-ink">{legend}</legend>
      <div className="grid grid-cols-[4.5rem_1fr_5.5rem] gap-2">
        <label className="flex flex-col gap-1 text-xs text-ink-muted">
          Dia
          <input inputMode="numeric" value={day} className={cn(input, error ? 'border-danger' : 'border-line-control')}
            onChange={(e) => { setDay(e.target.value); commit(e.target.value, month, year); }} />
        </label>
        <label className="flex flex-col gap-1 text-xs text-ink-muted">
          Mês
          <select value={month} className={cn(input, 'border-line-control')}
            onChange={(e) => { const m = Number(e.target.value); setMonth(m); commit(day, m, year); }}>
            {MONTHS.map((name, i) => <option key={name} value={i + 1}>{name}</option>)}
          </select>
        </label>
        <label className="flex flex-col gap-1 text-xs text-ink-muted">
          Ano
          <input inputMode="numeric" value={year} className={cn(input, error ? 'border-danger' : 'border-line-control')}
            onChange={(e) => { setYear(e.target.value); commit(day, month, e.target.value); }} />
        </label>
      </div>
      {description && !error && <p id={`${id}-desc`} className="mt-1 text-xs text-ink-muted">{description}</p>}
      {error && <p id={`${id}-err`} role="alert" className="mt-1 text-xs text-danger">{error}</p>}
    </fieldset>
  );
}
