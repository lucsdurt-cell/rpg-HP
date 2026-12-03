/**
 * Calendário acadêmico configurável (etapa 4; aulas reais: etapa 10).
 *
 * Cada ano escolar tem o PRÓPRIO calendário (gerado por modelo e ajustável por campanha).
 * Toda data indica sua natureza, para nunca apresentar estimativa como fato canônico:
 *  - 'canon': data estabelecida nas obras (ex.: início do ano letivo em 1º de setembro);
 *  - 'estimated': o período existe nas obras, mas a data exata não foi estabelecida;
 *  - 'design': regra de game design (sem correspondência nas obras).
 */
import { compareDates, dateFromDayNumber, dayNumber, type WorldDate } from './calendar';

export type Certainty = 'canon' | 'estimated' | 'design';
export type AcademicPeriodKind = 'term' | 'holiday' | 'exams' | 'event';

export interface AcademicPeriod {
  id: string;
  kind: AcademicPeriodKind;
  label: string;
  /** Inclusivo. */
  start: WorldDate;
  /** Inclusivo. */
  end: WorldDate;
  certainty: Certainty;
  /** Anos escolares afetados (vazio = todos). Ex.: NOMs = [5], NIEMs = [7]. */
  schoolYears: number[];
  note: string;
}

export interface AcademicCalendar {
  id: string;
  schoolId: string;
  label: string;
  /** Ano civil em que o ano letivo começa (1991 = ano letivo 1991–92). */
  startYear: number;
  periods: AcademicPeriod[];
}

export const CERTAINTY_LABEL: Record<Certainty, string> = {
  canon: 'Data canônica',
  estimated: 'Data estimada (período existe nas obras, data não estabelecida)',
  design: 'Regra de game design',
};

/** Domingo de Páscoa (algoritmo gregoriano anônimo — fato de calendário, não do universo do jogo). */
export function easterSunday(year: number): WorldDate {
  const a = year % 19;
  const b = Math.floor(year / 100);
  const c = year % 100;
  const d = Math.floor(b / 4);
  const e = b % 4;
  const f = Math.floor((b + 8) / 25);
  const g = Math.floor((b - f + 1) / 3);
  const h = (19 * a + b - d - g + 15) % 30;
  const i = Math.floor(c / 4);
  const k = c % 4;
  const l = (32 + 2 * e + 2 * i - h - k) % 7;
  const m = Math.floor((a + 11 * h + 22 * l) / 451);
  const month = Math.floor((h + l - 7 * m + 114) / 31);
  const day = ((h + l - 7 * m + 114) % 31) + 1;
  return { year, month, day };
}

const shift = (d: WorldDate, days: number): WorldDate => dateFromDayNumber(dayNumber(d) + days);

/**
 * Modelo de Hogwarts para o ano letivo que começa em `startYear`.
 * Somente o início em 1º de setembro é canônico; férias e exames têm datas estimadas.
 */
export function hogwartsCalendar(startYear: number): AcademicCalendar {
  const y0 = startYear;
  const y1 = startYear + 1;
  const easter = easterSunday(y1);
  const easterStart = shift(easter, -9); // sábado, nove dias antes do domingo de Páscoa
  const easterEnd = shift(easter, 8); // segunda-feira seguinte à semana de Páscoa
  const p = (id: string, kind: AcademicPeriodKind, label: string, start: WorldDate, end: WorldDate, certainty: Certainty, note: string, schoolYears: number[] = []): AcademicPeriod =>
    ({ id: `${id}-${y0}`, kind, label, start, end, certainty, schoolYears, note });
  return {
    id: `hogwarts-${y0}`,
    schoolId: 'hogwarts',
    label: `Hogwarts — ano letivo ${y0}–${String(y1).slice(-2)}`,
    startYear: y0,
    periods: [
      p('start', 'event', 'Início do ano letivo (Expresso de Hogwarts)', { year: y0, month: 9, day: 1 }, { year: y0, month: 9, day: 1 }, 'canon', 'O Expresso parte de King\'s Cross em 1º de setembro.'),
      p('term1', 'term', 'Primeiro período de aulas', { year: y0, month: 9, day: 2 }, { year: y0, month: 12, day: 20 }, 'estimated', 'Término exato não estabelecido.'),
      p('christmas', 'holiday', 'Férias de Natal', { year: y0, month: 12, day: 21 }, { year: y1, month: 1, day: 5 }, 'estimated', 'Existem nas obras; datas exatas não estabelecidas.'),
      p('term2', 'term', 'Segundo período de aulas', { year: y1, month: 1, day: 6 }, shift(easterStart, -1), 'estimated', 'Limites dependem das férias de Páscoa.'),
      p('easter', 'holiday', 'Férias de Páscoa', easterStart, easterEnd, 'estimated', 'Ancoradas no domingo de Páscoa do ano; duração é regra de game design.'),
      p('term3', 'term', 'Terceiro período de aulas', shift(easterEnd, 1), { year: y1, month: 6, day: 30 }, 'estimated', 'Inclui o período de exames.'),
      p('exams', 'exams', 'Exames de fim de ano', { year: y1, month: 6, day: 1 }, { year: y1, month: 6, day: 14 }, 'estimated', 'Exames ocorrem em junho; datas exatas não estabelecidas.', [1, 2, 3, 4, 6]),
      p('owls', 'exams', 'NOMs (Níveis Ordinários em Magia)', { year: y1, month: 6, day: 1 }, { year: y1, month: 6, day: 14 }, 'estimated', 'Prestados no 5º ano, em junho.', [5]),
      p('newts', 'exams', 'NIEMs (Níveis Incrivelmente Exaustivos em Magia)', { year: y1, month: 6, day: 1 }, { year: y1, month: 6, day: 14 }, 'estimated', 'Prestados no 7º ano, em junho.', [7]),
      p('end', 'event', 'Encerramento do ano letivo', { year: y1, month: 6, day: 30 }, { year: y1, month: 6, day: 30 }, 'design', 'Data de encerramento adotada pelo jogo.'),
      p('summer', 'holiday', 'Férias de verão', { year: y1, month: 7, day: 1 }, { year: y1, month: 8, day: 31 }, 'design', 'Período entre o encerramento e o próximo 1º de setembro.'),
    ],
  };
}

/** Calendários genéricos (outras escolas): só o ciclo letivo/férias por regra de design. */
export function genericSchoolCalendar(schoolId: string, label: string, startYear: number): AcademicCalendar {
  const base = hogwartsCalendar(startYear);
  return {
    ...base,
    id: `${schoolId}-${startYear}`,
    schoolId,
    label: `${label} — ano letivo ${startYear}–${String(startYear + 1).slice(-2)}`,
    periods: base.periods
      .filter((p) => !['owls', 'newts'].includes(p.id.replace(`-${startYear}`, '')))
      .map((p) => ({ ...p, certainty: 'design' as const, note: 'Modelo genérico de game design (calendário próprio da escola: etapa 10).' })),
  };
}

export const schoolYearStartFor = (d: WorldDate): number => (d.month >= 9 ? d.year : d.year - 1);

export function calendarFor(schoolId: string, d: WorldDate, overrides: readonly AcademicCalendar[] = []): AcademicCalendar {
  const startYear = schoolYearStartFor(d);
  const custom = overrides.find((c) => c.schoolId === schoolId && c.startYear === startYear);
  if (custom) return custom;
  return schoolId === 'hogwarts' ? hogwartsCalendar(startYear) : genericSchoolCalendar(schoolId, schoolId, startYear);
}

const inPeriod = (p: AcademicPeriod, d: WorldDate) => compareDates(d, p.start) >= 0 && compareDates(d, p.end) <= 0;

export type AcademicPhase = 'term' | 'holiday' | 'exams';

export interface AcademicStatus {
  phase: AcademicPhase;
  label: string;
  periods: AcademicPeriod[];
  calendar: AcademicCalendar;
}

/**
 * Fase acadêmica em uma data (para um ano escolar opcional). Exames contam como período letivo
 * para rotinas "durante o período letivo".
 */
export function academicStatus(schoolId: string, d: WorldDate, schoolYear: number | null, overrides: readonly AcademicCalendar[] = []): AcademicStatus {
  const cal = calendarFor(schoolId, d, overrides);
  const hits = cal.periods.filter((p) => inPeriod(p, d) && (p.schoolYears.length === 0 || schoolYear === null || p.schoolYears.includes(schoolYear)));
  const holiday = hits.find((p) => p.kind === 'holiday');
  if (holiday) return { phase: 'holiday', label: holiday.label, periods: hits, calendar: cal };
  const exams = hits.find((p) => p.kind === 'exams');
  if (exams) return { phase: 'exams', label: exams.label, periods: hits, calendar: cal };
  const term = hits.find((p) => p.kind === 'term' || p.kind === 'event');
  return { phase: 'term', label: term?.label ?? 'Período letivo', periods: hits, calendar: cal };
}

export const isTermTime = (s: AcademicStatus) => s.phase === 'term' || s.phase === 'exams';

/** Próximo início/fim relevante (para avanços "até o final do ano letivo" etc.). */
export function nextAcademicBoundary(schoolId: string, d: WorldDate, kind: 'term-end' | 'year-start' | 'exams', overrides: readonly AcademicCalendar[] = []): WorldDate {
  for (let k = 0; k < 3; k++) {
    const cal = calendarFor(schoolId, { year: schoolYearStartFor(d) + k, month: 9, day: 1 }, overrides);
    const pick =
      kind === 'year-start' ? cal.periods.find((p) => p.id.startsWith('start'))?.start
        : kind === 'exams' ? cal.periods.find((p) => p.kind === 'exams')?.start
          : cal.periods.find((p) => p.id.startsWith('end'))?.start;
    if (pick && compareDates(pick, d) > 0) return pick;
  }
  return { year: d.year + 1, month: 9, day: 1 };
}

export const addDaysToDate = (d: WorldDate, n: number): WorldDate => dateFromDayNumber(dayNumber(d) + n);
