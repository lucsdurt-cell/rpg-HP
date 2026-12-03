/** Datas do calendário do jogo (gregoriano proléptico). Simulação de tempo: etapa 4. */
export interface SimpleDate {
  year: number;
  month: number;
  day: number;
}

export const isLeapYear = (year: number): boolean => (year % 4 === 0 && year % 100 !== 0) || year % 400 === 0;

export function daysInMonth(year: number, month: number): number {
  if (month === 2) return isLeapYear(year) ? 29 : 28;
  return [4, 6, 9, 11].includes(month) ? 30 : 31;
}

export function isValidGameDate(d: SimpleDate): boolean {
  return (
    Number.isInteger(d.year) && Number.isInteger(d.month) && Number.isInteger(d.day) &&
    d.year >= 1 && d.month >= 1 && d.month <= 12 && d.day >= 1 && d.day <= daysInMonth(d.year, d.month)
  );
}

export function compareDates(a: SimpleDate, b: SimpleDate): number {
  return a.year - b.year || a.month - b.month || a.day - b.day;
}

/** Idade completa em anos na data de referência. Sempre derivada, nunca armazenada. */
export function ageAt(birth: SimpleDate, at: SimpleDate): number {
  let age = at.year - birth.year;
  if (at.month < birth.month || (at.month === birth.month && at.day < birth.day)) age -= 1;
  return age;
}

/** Data de nascimento que resulta na idade pedida na data de início (mesmo dia/mês, ajustando 29/02). */
export function birthDateForAge(start: SimpleDate, age: number, month = start.month, day = start.day): SimpleDate {
  const year = start.year - age;
  const safeDay = Math.min(day, daysInMonth(year, month));
  const candidate = { year, month, day: safeDay };
  // Se o aniversário ainda não chegou na data de início, nasce um ano antes.
  return ageAt(candidate, start) === age ? candidate : { year: year - 1, month, day: Math.min(day, daysInMonth(year - 1, month)) };
}

export type SchoolStatus =
  | { kind: 'pre-school'; yearsUntilStart: number }
  | { kind: 'in-school'; year: number }
  | { kind: 'post-school' };

/**
 * Situação escolar no modelo de Hogwarts: o ano letivo começa em 1º de setembro e
 * o aluno entra no 1º ano quando tem 11 anos nessa data (ex.: nascidos entre
 * 02/09/1979 e 01/09/1980 entram em 1991). Ano escolar = idade em 1º/set − 10.
 */
export function schoolStatusAt(birth: SimpleDate, date: SimpleDate): SchoolStatus {
  const schoolYearStart = { year: date.month >= 9 ? date.year : date.year - 1, month: 9, day: 1 };
  const ageAtSep = ageAt(birth, schoolYearStart);
  const year = ageAtSep - 10;
  if (year < 1) return { kind: 'pre-school', yearsUntilStart: 1 - year };
  if (year > 7) return { kind: 'post-school' };
  return { kind: 'in-school', year };
}

export function describeSchoolStatus(s: SchoolStatus): string {
  if (s.kind === 'in-school') return `${s.year}º ano escolar`;
  if (s.kind === 'post-school') return 'Idade posterior ao período escolar';
  return s.yearsUntilStart === 1 ? 'Ingressa no próximo ano letivo' : `Faltam ${s.yearsUntilStart} anos letivos para o ingresso`;
}
