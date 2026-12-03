/**
 * Idade CRONOLÓGICA, sempre derivada da data de nascimento e da data atual do mundo (nunca
 * incrementada manualmente). Idade biológica, longevidade e rejuvenescimento ficam em campos
 * separados preparados para a etapa 19 — nesta etapa não há decadência física.
 */
import { CalendarRules } from '@/data/rules/timeRules';
import { compareDates, dayNumber, daysInMonth, isLeapYear, type WorldDate } from './calendar';

export function ageInYears(birth: WorldDate, at: WorldDate): number {
  let age = at.year - birth.year;
  const bd = birthdayInYear(birth, at.year);
  if (compareDates(at, bd) < 0) age -= 1;
  return age;
}

/** Aniversário em um ano. 29/fev em ano comum → 28/fev (política documentada). */
export function birthdayInYear(birth: WorldDate, year: number): WorldDate {
  if (birth.month === 2 && birth.day === 29 && !isLeapYear(year)) {
    return CalendarRules.leapBirthdayPolicy === 'feb-28' ? { year, month: 2, day: 28 } : { year, month: 3, day: 1 };
  }
  return { year, month: birth.month, day: Math.min(birth.day, daysInMonth(year, birth.month)) };
}

export interface DetailedAge {
  years: number;
  months: number;
  days: number;
}

/** Idade detalhada (anos, meses e dias completos). */
export function detailedAge(birth: WorldDate, at: WorldDate): DetailedAge {
  if (compareDates(at, birth) < 0) return { years: 0, months: 0, days: 0 };
  let years = at.year - birth.year;
  let months = at.month - birth.month;
  let days = at.day - birth.day;
  if (days < 0) {
    months -= 1;
    const pm = at.month === 1 ? 12 : at.month - 1;
    const py = at.month === 1 ? at.year - 1 : at.year;
    days += daysInMonth(py, pm);
  }
  if (months < 0) {
    years -= 1;
    months += 12;
  }
  return { years, months, days };
}

export interface BirthdayInfo {
  next: WorldDate;
  daysUntil: number;
  turning: number;
  isToday: boolean;
}

export function nextBirthday(birth: WorldDate, at: WorldDate): BirthdayInfo {
  let bd = birthdayInYear(birth, at.year);
  if (compareDates(bd, at) < 0) bd = birthdayInYear(birth, at.year + 1);
  const daysUntil = dayNumber(bd) - dayNumber(at);
  return { next: bd, daysUntil, turning: bd.year - birth.year, isToday: daysUntil === 0 };
}

/** Campos reservados para a etapa 19 (envelhecimento). Nesta etapa: nenhum efeito mecânico. */
export interface LongevityState {
  /** Diferença em anos entre idade biológica e cronológica (0 = sem alteração). */
  biologicalOffsetYears: number;
  /** Condições de longevidade/rejuvenescimento registradas (ids), sem efeito nesta etapa. */
  conditions: string[];
}

export const NEUTRAL_LONGEVITY: LongevityState = { biologicalOffsetYears: 0, conditions: [] };

export const formatAge = (a: DetailedAge): string =>
  `${a.years} ${a.years === 1 ? 'ano' : 'anos'}, ${a.months} ${a.months === 1 ? 'mês' : 'meses'} e ${a.days} ${a.days === 1 ? 'dia' : 'dias'}`;
