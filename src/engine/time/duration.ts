/**
 * Durações e intervalos. Unidades fixas (minuto, hora, dia, semana) são somadas em minutos;
 * unidades de calendário (mês, ano, década, século) respeitam a duração real dos meses.
 */
import { MINUTES } from '@/data/rules/timeRules';
import { addMonths, isWorldMinute, MAX_WORLD_MINUTE, type WorldMinute } from './calendar';

export const TIME_UNITS = ['minute', 'hour', 'day', 'week', 'month', 'year', 'decade', 'century'] as const;
export type TimeUnit = (typeof TIME_UNITS)[number];

export interface TimeDuration {
  amount: number;
  unit: TimeUnit;
}

/** Intervalo semiaberto [start, end). */
export interface TimeInterval {
  start: WorldMinute;
  end: WorldMinute;
}

export const UNIT_LABEL: Record<TimeUnit, [string, string]> = {
  minute: ['minuto', 'minutos'],
  hour: ['hora', 'horas'],
  day: ['dia', 'dias'],
  week: ['semana', 'semanas'],
  month: ['mês', 'meses'],
  year: ['ano', 'anos'],
  decade: ['década', 'décadas'],
  century: ['século', 'séculos'],
};

const MONTHS_PER: Partial<Record<TimeUnit, number>> = { month: 1, year: 12, decade: 120, century: 1200 };

export function validateDuration(d: TimeDuration): string | null {
  if (!TIME_UNITS.includes(d.unit)) return 'Unidade de tempo inválida.';
  if (!Number.isFinite(d.amount) || !Number.isInteger(d.amount)) return 'A quantidade deve ser um número inteiro.';
  if (d.amount <= 0) return 'A duração deve ser positiva (não é possível voltar no tempo).';
  return null;
}

/** Soma uma duração a um instante. Lança RangeError fora dos limites do calendário. */
export function addDuration(m: WorldMinute, d: TimeDuration): WorldMinute {
  const err = validateDuration(d);
  if (err) throw new RangeError(err);
  const months = MONTHS_PER[d.unit];
  const out = months !== undefined ? addMonths(m, d.amount * months) : m + d.amount * MINUTES[d.unit as keyof typeof MINUTES];
  if (!isWorldMinute(out)) throw new RangeError('Destino fora dos limites técnicos do calendário.');
  return out;
}

export const safeAddDuration = (m: WorldMinute, d: TimeDuration): WorldMinute | null => {
  try {
    return addDuration(m, d);
  } catch {
    return null;
  }
};

export const overlap = (a: TimeInterval, b: TimeInterval): number => Math.max(0, Math.min(a.end, b.end) - Math.max(a.start, b.start));
export const overlaps = (a: TimeInterval, b: TimeInterval): boolean => overlap(a, b) > 0;
export const contains = (i: TimeInterval, m: WorldMinute): boolean => m >= i.start && m < i.end;
export const intervalMinutes = (i: TimeInterval): number => Math.max(0, i.end - i.start);

export function formatDurationMinutes(total: number): string {
  if (total <= 0) return '0 min';
  const days = Math.floor(total / MINUTES.day);
  const hours = Math.floor((total % MINUTES.day) / 60);
  const mins = total % 60;
  const parts: string[] = [];
  if (days) parts.push(`${days.toLocaleString('pt-BR')} ${days === 1 ? 'dia' : 'dias'}`);
  if (hours) parts.push(`${hours} h`);
  if (mins) parts.push(`${mins} min`);
  return parts.join(' ');
}

export const formatDuration = (d: TimeDuration): string => `${d.amount.toLocaleString('pt-BR')} ${UNIT_LABEL[d.unit][d.amount === 1 ? 0 : 1]}`;

export const clampMinute = (m: number): WorldMinute => Math.max(0, Math.min(MAX_WORLD_MINUTE, Math.floor(m)));
