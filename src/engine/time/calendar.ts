/**
 * Calendário do mundo (etapa 4) — gregoriano PROLÉPTICO para todas as épocas.
 *
 * Convenção interna (documentada em docs/TIME_SYSTEM.md): datas anteriores à adoção histórica
 * do calendário gregoriano (1582 e depois, conforme o país) são representadas como se ele já
 * existisse. Não é uma reconstrução histórica: campanhas medievais usam a mesma aritmética.
 *
 * Representação: "minuto do mundo" = minutos inteiros desde 0001-01-01 00:00 (dia 0).
 * Anos 1–9999 ⇒ no máximo ~5,26 × 10⁹ minutos, exatos em números do JavaScript.
 * Nada aqui depende do relógio real nem do fuso horário do dispositivo.
 */
import { CalendarRules, MINUTES } from '@/data/rules/timeRules';

export interface WorldDate {
  year: number;
  month: number;
  day: number;
}

export interface WorldDateTime extends WorldDate {
  hour: number;
  minute: number;
}

/** Minutos absolutos do mundo (inteiro ≥ 0). */
export type WorldMinute = number;

export const isLeapYear = (y: number): boolean => (y % 4 === 0 && y % 100 !== 0) || y % 400 === 0;

const MONTH_DAYS = [31, 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
export function daysInMonth(year: number, month: number): number {
  if (month === 2) return isLeapYear(year) ? 29 : 28;
  return MONTH_DAYS[month - 1] ?? 0;
}
export const daysInYear = (y: number) => (isLeapYear(y) ? 366 : 365);

export function isValidDate(d: WorldDate): boolean {
  return (
    Number.isInteger(d.year) && Number.isInteger(d.month) && Number.isInteger(d.day) &&
    d.year >= CalendarRules.minYear && d.year <= CalendarRules.maxYear &&
    d.month >= 1 && d.month <= 12 && d.day >= 1 && d.day <= daysInMonth(d.year, d.month)
  );
}

export function isValidDateTime(d: WorldDateTime): boolean {
  return isValidDate(d) && Number.isInteger(d.hour) && Number.isInteger(d.minute) && d.hour >= 0 && d.hour <= 23 && d.minute >= 0 && d.minute <= 59;
}

/**
 * Dias desde 0001-01-01 (algoritmo civil de H. Hinnant, exato e sem tabelas).
 * Funciona para todo o intervalo suportado; anos fora dele são recusados antes.
 */
export function dayNumber(d: WorldDate): number {
  const y = d.month <= 2 ? d.year - 1 : d.year;
  const era = Math.floor(y / 400);
  const yoe = y - era * 400;
  const mp = (d.month + 9) % 12;
  const doy = Math.floor((153 * mp + 2) / 5) + d.day - 1;
  const doe = yoe * 365 + Math.floor(yoe / 4) - Math.floor(yoe / 100) + doy;
  // era*146097 + doe = dias desde 0000-03-01; 0001-01-01 = dia 306.
  return era * 146_097 + doe - 306;
}

export function dateFromDayNumber(n: number): WorldDate {
  const z = n + 306;
  const era = Math.floor(z / 146_097);
  const doe = z - era * 146_097;
  const yoe = Math.floor((doe - Math.floor(doe / 1460) + Math.floor(doe / 36_524) - Math.floor(doe / 146_096)) / 365);
  const doy = doe - (365 * yoe + Math.floor(yoe / 4) - Math.floor(yoe / 100));
  const mp = Math.floor((5 * doy + 2) / 153);
  const day = doy - Math.floor((153 * mp + 2) / 5) + 1;
  const month = mp < 10 ? mp + 3 : mp - 9;
  const year = yoe + era * 400 + (month <= 2 ? 1 : 0);
  return { year, month, day };
}

export const MIN_WORLD_MINUTE: WorldMinute = 0;
export const MAX_WORLD_MINUTE: WorldMinute = (dayNumber({ year: CalendarRules.maxYear, month: 12, day: 31 }) + 1) * MINUTES.day - 1;

export const isWorldMinute = (m: number): boolean => Number.isSafeInteger(m) && m >= MIN_WORLD_MINUTE && m <= MAX_WORLD_MINUTE;

export function toWorldMinute(d: WorldDateTime): WorldMinute {
  if (!isValidDateTime(d)) throw new RangeError(`Data/hora inválida: ${JSON.stringify(d)}`);
  return dayNumber(d) * MINUTES.day + d.hour * 60 + d.minute;
}

/** Converte uma data (sem hora) em instante, com hora opcional. */
export const minuteOfDate = (d: WorldDate, hour = 0, minute = 0): WorldMinute => toWorldMinute({ ...d, hour, minute });

export function fromWorldMinute(m: WorldMinute): WorldDateTime {
  if (!isWorldMinute(m)) throw new RangeError(`Instante fora do calendário suportado: ${m}`);
  const dn = Math.floor(m / MINUTES.day);
  const rest = m - dn * MINUTES.day;
  return { ...dateFromDayNumber(dn), hour: Math.floor(rest / 60), minute: rest % 60 };
}

export const dateOf = (m: WorldMinute): WorldDate => dateFromDayNumber(Math.floor(m / MINUTES.day));
export const dayIndexOf = (m: WorldMinute): number => Math.floor(m / MINUTES.day);
export const minuteOfDay = (m: WorldMinute): number => m - dayIndexOf(m) * MINUTES.day;
export const startOfDay = (m: WorldMinute): WorldMinute => dayIndexOf(m) * MINUTES.day;
export const startOfNextDay = (m: WorldMinute): WorldMinute => (dayIndexOf(m) + 1) * MINUTES.day;

/** Dia da semana: 0 = domingo … 6 = sábado. (0001-01-01 proléptico foi uma segunda-feira.) */
export const weekdayOfDayNumber = (dn: number): number => (((dn + 1) % 7) + 7) % 7;
export const weekdayOf = (m: WorldMinute): number => weekdayOfDayNumber(dayIndexOf(m));
export const weekdayOfDate = (d: WorldDate): number => weekdayOfDayNumber(dayNumber(d));

export function compareDates(a: WorldDate, b: WorldDate): number {
  return a.year - b.year || a.month - b.month || a.day - b.day;
}

export const dayOfYear = (d: WorldDate): number => dayNumber(d) - dayNumber({ year: d.year, month: 1, day: 1 }) + 1;

/** Soma meses respeitando a duração real do mês de destino (31/jan + 1 mês = 28 ou 29/fev). */
export function addMonthsToDate(d: WorldDate, months: number): WorldDate {
  if (!Number.isInteger(months)) throw new RangeError('Meses devem ser inteiros.');
  const total = d.year * 12 + (d.month - 1) + months;
  const year = Math.floor(total / 12);
  const month = (total % 12) + 1;
  return { year, month, day: Math.min(d.day, daysInMonth(year, month)) };
}

export const addYearsToDate = (d: WorldDate, years: number): WorldDate => addMonthsToDate(d, years * 12);

export function addMonths(m: WorldMinute, months: number): WorldMinute {
  const dt = fromWorldMinute(m);
  const d = addMonthsToDate(dt, months);
  return toWorldMinute({ ...d, hour: dt.hour, minute: dt.minute });
}

export const addDays = (m: WorldMinute, days: number): WorldMinute => m + days * MINUTES.day;

export function diffDays(a: WorldDate, b: WorldDate): number {
  return dayNumber(b) - dayNumber(a);
}

/* ---------- Rótulos (pt-BR) ---------- */
export const MONTH_LABEL = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'] as const;
export const MONTH_SHORT = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'] as const;
export const WEEKDAY_LABEL = ['domingo', 'segunda-feira', 'terça-feira', 'quarta-feira', 'quinta-feira', 'sexta-feira', 'sábado'] as const;
export const WEEKDAY_SHORT = ['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sáb'] as const;

const pad = (n: number) => String(n).padStart(2, '0');
export const formatTime = (m: WorldMinute): string => {
  const mod = minuteOfDay(m);
  return `${pad(Math.floor(mod / 60))}:${pad(mod % 60)}`;
};
export const formatDate = (d: WorldDate): string => `${d.day} de ${MONTH_LABEL[d.month - 1]} de ${d.year}`;
export const formatShortDate = (d: WorldDate): string => `${pad(d.day)}/${pad(d.month)}/${d.year}`;
export const formatMinute = (m: WorldMinute): string => `${formatDate(dateOf(m))}, ${formatTime(m)}`;
export const formatWeekday = (m: WorldMinute): string => WEEKDAY_LABEL[weekdayOf(m)] ?? '';
