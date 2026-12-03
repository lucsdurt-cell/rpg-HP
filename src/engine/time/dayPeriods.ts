/**
 * Períodos do dia (configuráveis). São RÓTULOS de contexto para sistemas futuros (NPCs,
 * comércio, aulas, criaturas noturnas): nunca substituem o horário exato — um evento das 14:30
 * continua às 14:30.
 */
import { MINUTES } from '@/data/rules/timeRules';
import { minuteOfDay, startOfDay, type WorldMinute } from './calendar';

export interface DayPeriod {
  id: string;
  label: string;
  /** Minuto do dia em que o período começa (0–1439). */
  start: number;
}

/** Padrão: ordenado por início; o último período continua até a meia-noite. */
export const DEFAULT_DAY_PERIODS: readonly DayPeriod[] = [
  { id: 'dawn', label: 'Madrugada', start: 0 },
  { id: 'morning', label: 'Manhã', start: 6 * 60 },
  { id: 'noon', label: 'Meio-dia', start: 12 * 60 },
  { id: 'afternoon', label: 'Tarde', start: 13 * 60 },
  { id: 'dusk', label: 'Anoitecer', start: 18 * 60 },
  { id: 'night', label: 'Noite', start: 20 * 60 },
];

export function validateDayPeriods(p: readonly DayPeriod[]): string | null {
  if (p.length === 0) return 'É preciso ao menos um período.';
  if (p[0]?.start !== 0) return 'O primeiro período deve começar à meia-noite.';
  for (let i = 1; i < p.length; i++) if ((p[i]?.start ?? 0) <= (p[i - 1]?.start ?? 0)) return 'Os períodos devem estar em ordem crescente.';
  if (p.some((x) => x.start < 0 || x.start >= MINUTES.day)) return 'Início fora do dia.';
  return null;
}

export function periodAt(m: WorldMinute, periods: readonly DayPeriod[] = DEFAULT_DAY_PERIODS): DayPeriod {
  const mod = minuteOfDay(m);
  let current = periods[0] as DayPeriod;
  for (const p of periods) if (p.start <= mod) current = p;
  return current;
}

/** Instante de início do próximo período (estritamente após `m`). */
export function nextPeriodStart(m: WorldMinute, periods: readonly DayPeriod[] = DEFAULT_DAY_PERIODS): WorldMinute {
  const mod = minuteOfDay(m);
  const next = periods.find((p) => p.start > mod);
  return next ? startOfDay(m) + next.start : startOfDay(m) + MINUTES.day;
}
