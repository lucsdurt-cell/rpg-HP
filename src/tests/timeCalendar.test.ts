/**
 * Etapa 4A — calendário e relógio do mundo. O calendário é gregoriano proléptico, puro e
 * determinístico: nada aqui pode depender do relógio real do dispositivo.
 */
import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  addMonthsToDate,
  addYearsToDate,
  dateFromDayNumber,
  dateOf,
  dayNumber,
  dayOfYear,
  daysInMonth,
  formatMinute,
  formatShortDate,
  fromWorldMinute,
  isLeapYear,
  isValidDate,
  MAX_WORLD_MINUTE,
  minuteOfDate,
  startOfNextDay,
  toWorldMinute,
  weekdayOf,
  weekdayOfDate,
} from '@/engine/time/calendar';
import { addDuration, formatDurationMinutes, overlap, safeAddDuration, validateDuration } from '@/engine/time/duration';
import { seasonAt, seasonInfo } from '@/engine/time/seasons';
import { DEFAULT_DAY_PERIODS, nextPeriodStart, periodAt, validateDayPeriods } from '@/engine/time/dayPeriods';
import { ageInYears, birthdayInYear, detailedAge, formatAge, nextBirthday } from '@/engine/time/age';
import {
  academicStatus,
  calendarFor,
  CERTAINTY_LABEL,
  easterSunday,
  genericSchoolCalendar,
  hogwartsCalendar,
  nextAcademicBoundary,
} from '@/engine/time/academic';
import { createInitialTimeState } from '@/engine/time/initialState';
import { timeStateSchema } from '@/services/validation/timeSchemas';

const plusDay = (y: number, m: number, d: number) => dateFromDayNumber(dayNumber({ year: y, month: m, day: d }) + 1);

afterEach(() => vi.restoreAllMocks());

describe('Calendário gregoriano proléptico', () => {
  it('reconhece anos bissextos pelas regras gregorianas', () => {
    expect(isLeapYear(1992)).toBe(true);
    expect(isLeapYear(1991)).toBe(false);
    expect(isLeapYear(1900)).toBe(false);
    expect(isLeapYear(2000)).toBe(true);
    expect(isLeapYear(2100)).toBe(false);
    expect(daysInMonth(1992, 2)).toBe(29);
    expect(daysInMonth(1991, 2)).toBe(28);
    expect(daysInMonth(1991, 4)).toBe(30);
  });

  it('passa corretamente pelas viradas de mês, de fevereiro e de ano', () => {
    expect(plusDay(1992, 2, 28)).toEqual({ year: 1992, month: 2, day: 29 });
    expect(plusDay(1992, 2, 29)).toEqual({ year: 1992, month: 3, day: 1 });
    expect(plusDay(1991, 2, 28)).toEqual({ year: 1991, month: 3, day: 1 });
    expect(plusDay(1999, 12, 31)).toEqual({ year: 2000, month: 1, day: 1 });
    expect(plusDay(1991, 4, 30)).toEqual({ year: 1991, month: 5, day: 1 });
  });

  it('calcula o dia da semana de datas conhecidas', () => {
    expect(weekdayOfDate({ year: 1991, month: 9, day: 1 })).toBe(0); // domingo
    expect(weekdayOfDate({ year: 2000, month: 1, day: 1 })).toBe(6); // sábado
    expect(weekdayOfDate({ year: 1980, month: 7, day: 31 })).toBe(4); // quinta-feira
    expect(weekdayOfDate({ year: 1582, month: 10, day: 15 })).toBe(5); // sexta-feira
    expect(weekdayOfDate({ year: 1, month: 1, day: 1 })).toBe(1); // segunda (proléptico)
  });

  it('converte datas ↔ números de dia sem perda em todo o intervalo suportado', () => {
    const samples = [
      { year: 1, month: 1, day: 1 }, { year: 4, month: 2, day: 29 }, { year: 1066, month: 10, day: 14 }, { year: 1582, month: 10, day: 4 },
      { year: 1600, month: 2, day: 29 }, { year: 1991, month: 7, day: 31 }, { year: 2024, month: 12, day: 31 }, { year: 9999, month: 12, day: 31 },
    ];
    for (const d of samples) expect(dateFromDayNumber(dayNumber(d))).toEqual(d);
    // varredura contínua de 30 anos: cada dia é o anterior + 1
    const first = dayNumber({ year: 1980, month: 1, day: 1 });
    for (let n = first + 1; n < first + 365 * 30; n++) expect(dayNumber(dateFromDayNumber(n))).toBe(n);
    expect(dayOfYear({ year: 1992, month: 12, day: 31 })).toBe(366);
    expect(dayOfYear({ year: 1991, month: 12, day: 31 })).toBe(365);
  });

  it('valida datas e horários e recusa valores fora dos limites técnicos', () => {
    expect(isValidDate({ year: 1991, month: 2, day: 29 })).toBe(false);
    expect(isValidDate({ year: 1992, month: 2, day: 29 })).toBe(true);
    expect(isValidDate({ year: 0, month: 1, day: 1 })).toBe(false);
    expect(isValidDate({ year: 10_000, month: 1, day: 1 })).toBe(false);
    expect(isValidDate({ year: 1991, month: 13, day: 1 })).toBe(false);
    expect(() => toWorldMinute({ year: 1991, month: 2, day: 30, hour: 0, minute: 0 })).toThrow(RangeError);
    expect(() => toWorldMinute({ year: 1991, month: 1, day: 1, hour: 24, minute: 0 })).toThrow(RangeError);
    expect(() => fromWorldMinute(MAX_WORLD_MINUTE + 1)).toThrow(RangeError);
    expect(() => fromWorldMinute(-1)).toThrow(RangeError);
    expect(Number.isSafeInteger(MAX_WORLD_MINUTE)).toBe(true);
  });

  it('representa instantes como minutos inteiros e formata em pt-BR', () => {
    const m = toWorldMinute({ year: 1991, month: 9, day: 1, hour: 11, minute: 0 });
    expect(Number.isInteger(m)).toBe(true);
    expect(fromWorldMinute(m)).toEqual({ year: 1991, month: 9, day: 1, hour: 11, minute: 0 });
    expect(formatMinute(m)).toBe('1 de setembro de 1991, 11:00');
    expect(formatShortDate(dateOf(m))).toBe('01/09/1991');
    expect(weekdayOf(m)).toBe(0);
    expect(startOfNextDay(m)).toBe(minuteOfDate({ year: 1991, month: 9, day: 2 }));
  });

  it('soma meses ajustando ao último dia válido (31/jan + 1 mês)', () => {
    expect(addMonthsToDate({ year: 1992, month: 1, day: 31 }, 1)).toEqual({ year: 1992, month: 2, day: 29 });
    expect(addMonthsToDate({ year: 1991, month: 1, day: 31 }, 1)).toEqual({ year: 1991, month: 2, day: 28 });
    expect(addMonthsToDate({ year: 1991, month: 3, day: 31 }, -1)).toEqual({ year: 1991, month: 2, day: 28 });
    expect(addMonthsToDate({ year: 1991, month: 12, day: 15 }, 1)).toEqual({ year: 1992, month: 1, day: 15 });
    expect(addYearsToDate({ year: 1992, month: 2, day: 29 }, 1)).toEqual({ year: 1993, month: 2, day: 28 });
    const jan31 = toWorldMinute({ year: 1992, month: 1, day: 31, hour: 9, minute: 30 });
    expect(fromWorldMinute(addDuration(jan31, { amount: 1, unit: 'month' }))).toEqual({ year: 1992, month: 2, day: 29, hour: 9, minute: 30 });
  });

  it('soma durações de 15 minutos a 1 século e recusa durações inválidas', () => {
    const start = toWorldMinute({ year: 1991, month: 8, day: 20, hour: 8, minute: 0 });
    expect(addDuration(start, { amount: 15, unit: 'minute' }) - start).toBe(15);
    expect(addDuration(start, { amount: 2, unit: 'hour' }) - start).toBe(120);
    expect(addDuration(start, { amount: 1, unit: 'week' }) - start).toBe(7 * 1440);
    expect(dateOf(addDuration(start, { amount: 1, unit: 'year' }))).toEqual({ year: 1992, month: 8, day: 20 });
    expect(dateOf(addDuration(start, { amount: 1, unit: 'decade' }))).toEqual({ year: 2001, month: 8, day: 20 });
    expect(dateOf(addDuration(start, { amount: 1, unit: 'century' }))).toEqual({ year: 2091, month: 8, day: 20 });
    expect(validateDuration({ amount: 0, unit: 'day' })).toMatch(/positiva/);
    expect(validateDuration({ amount: -3, unit: 'day' })).toMatch(/positiva/);
    expect(validateDuration({ amount: 1.5, unit: 'day' })).toMatch(/inteiro/);
    expect(() => addDuration(start, { amount: 0, unit: 'hour' })).toThrow(RangeError);
    expect(safeAddDuration(toWorldMinute({ year: 9990, month: 1, day: 1, hour: 0, minute: 0 }), { amount: 1, unit: 'century' })).toBeNull();
    expect(formatDurationMinutes(1500)).toBe('1 dia 1 h');
    expect(formatDurationMinutes(0)).toBe('0 min');
    expect(overlap({ start: 0, end: 60 }, { start: 30, end: 90 })).toBe(30);
  });

  it('nunca consulta o relógio real do dispositivo', () => {
    const now = vi.spyOn(Date, 'now').mockImplementation(() => {
      throw new Error('relógio real consultado');
    });
    const t = createInitialTimeState({ characterId: 'hero', regionId: 'gb', startDate: { year: 1991, month: 8, day: 20 } });
    expect(formatMinute(t.clock.now)).toBe('20 de agosto de 1991, 08:00');
    addDuration(t.clock.now, { amount: 3, unit: 'month' });
    nextBirthday({ year: 1980, month: 7, day: 31 }, dateOf(t.clock.now));
    expect(now).not.toHaveBeenCalled();
    expect(timeStateSchema.safeParse(t).success).toBe(true);
  });
});

describe('Estações do ano por hemisfério', () => {
  it('inverte as estações entre os hemisférios norte e sul', () => {
    const jul = { year: 1991, month: 7, day: 10 };
    const jan = { year: 1992, month: 1, day: 10 };
    expect(seasonAt(jul, 'north')).toBe('summer');
    expect(seasonAt(jul, 'south')).toBe('winter');
    expect(seasonAt(jan, 'north')).toBe('winter');
    expect(seasonAt(jan, 'south')).toBe('summer');
    expect(seasonAt({ year: 1991, month: 4, day: 1 }, 'north')).toBe('spring');
    expect(seasonAt({ year: 1991, month: 10, day: 1 }, 'south')).toBe('spring');
  });

  it('usa a região da criação e sinaliza clima tropical', () => {
    expect(seasonInfo({ year: 1991, month: 12, day: 25 }, 'gb')).toMatchObject({ season: 'winter', label: 'Inverno', note: null });
    const br = seasonInfo({ year: 1991, month: 12, day: 25 }, 'br');
    expect(br.season).toBe('summer');
    expect(br.note).toMatch(/tropical/i);
    expect(seasonInfo({ year: 1991, month: 12, day: 25 }, 'desconhecida').region.id).toBe('other');
  });
});

describe('Períodos do dia', () => {
  const at = (h: number, m = 0) => toWorldMinute({ year: 1991, month: 9, day: 2, hour: h, minute: m });
  it('rotula o período sem substituir o horário exato', () => {
    expect(periodAt(at(5, 59)).id).toBe('dawn');
    expect(periodAt(at(6)).id).toBe('morning');
    expect(periodAt(at(12, 30)).id).toBe('noon');
    expect(periodAt(at(14, 30)).id).toBe('afternoon');
    expect(periodAt(at(19)).id).toBe('dusk');
    expect(periodAt(at(23, 59)).id).toBe('night');
    expect(formatMinute(at(14, 30)).endsWith('14:30')).toBe(true);
  });
  it('encontra o início do próximo período e valida configurações', () => {
    expect(nextPeriodStart(at(14, 30))).toBe(at(18));
    expect(nextPeriodStart(at(21))).toBe(minuteOfDate({ year: 1991, month: 9, day: 3 }));
    expect(validateDayPeriods(DEFAULT_DAY_PERIODS)).toBeNull();
    expect(validateDayPeriods([{ id: 'a', label: 'A', start: 60 }])).toMatch(/meia-noite/);
    expect(validateDayPeriods([{ id: 'a', label: 'A', start: 0 }, { id: 'b', label: 'B', start: 0 }])).toMatch(/crescente/);
  });
});

describe('Idade derivada da data de nascimento', () => {
  const harryLike = { year: 1980, month: 7, day: 31 };
  it('calcula a idade a partir da data atual do mundo', () => {
    expect(ageInYears(harryLike, { year: 1991, month: 7, day: 30 })).toBe(10);
    expect(ageInYears(harryLike, { year: 1991, month: 7, day: 31 })).toBe(11);
    expect(detailedAge(harryLike, { year: 1991, month: 9, day: 1 })).toEqual({ years: 11, months: 1, days: 1 });
    expect(formatAge({ years: 11, months: 1, days: 1 })).toBe('11 anos, 1 mês e 1 dia');
  });

  it('trata o aniversário de 29 de fevereiro em anos comuns (28/fev)', () => {
    const leap = { year: 1992, month: 2, day: 29 };
    expect(birthdayInYear(leap, 1993)).toEqual({ year: 1993, month: 2, day: 28 });
    expect(birthdayInYear(leap, 1996)).toEqual({ year: 1996, month: 2, day: 29 });
    expect(ageInYears(leap, { year: 1993, month: 2, day: 27 })).toBe(0);
    expect(ageInYears(leap, { year: 1993, month: 2, day: 28 })).toBe(1);
    expect(ageInYears(leap, { year: 1996, month: 2, day: 28 })).toBe(3);
    expect(ageInYears(leap, { year: 1996, month: 2, day: 29 })).toBe(4);
  });

  it('informa o próximo aniversário (dias restantes e idade que fará)', () => {
    expect(nextBirthday(harryLike, { year: 1991, month: 7, day: 31 })).toMatchObject({ isToday: true, daysUntil: 0, turning: 11 });
    const nb = nextBirthday(harryLike, { year: 1991, month: 8, day: 1 });
    expect(nb.next).toEqual({ year: 1992, month: 7, day: 31 });
    expect(nb.turning).toBe(12);
    expect(nb.daysUntil).toBe(365);
  });
});

describe('Calendário acadêmico configurável', () => {
  it('marca o início em 1º de setembro como canônico e as férias como estimadas', () => {
    const cal = hogwartsCalendar(1991);
    const start = cal.periods.find((p) => p.id === 'start-1991');
    expect(start).toMatchObject({ certainty: 'canon', start: { year: 1991, month: 9, day: 1 } });
    expect(cal.periods.find((p) => p.id === 'christmas-1991')?.certainty).toBe('estimated');
    expect(cal.periods.find((p) => p.id === 'summer-1991')?.certainty).toBe('design');
    for (const p of cal.periods) expect(Object.keys(CERTAINTY_LABEL)).toContain(p.certainty);
  });

  it('ancora a Páscoa no algoritmo gregoriano', () => {
    expect(easterSunday(1992)).toEqual({ year: 1992, month: 4, day: 19 });
    expect(easterSunday(2000)).toEqual({ year: 2000, month: 4, day: 23 });
    expect(easterSunday(2024)).toEqual({ year: 2024, month: 3, day: 31 });
  });

  it('determina a fase acadêmica por data e ano escolar', () => {
    expect(academicStatus('hogwarts', { year: 1991, month: 10, day: 15 }, 1).phase).toBe('term');
    expect(academicStatus('hogwarts', { year: 1991, month: 12, day: 25 }, 1).phase).toBe('holiday');
    expect(academicStatus('hogwarts', { year: 1992, month: 6, day: 5 }, 1).phase).toBe('exams');
    expect(academicStatus('hogwarts', { year: 1992, month: 7, day: 15 }, 1).phase).toBe('holiday');
    // NOMs só no 5º ano; NIEMs só no 7º.
    expect(academicStatus('hogwarts', { year: 1996, month: 6, day: 5 }, 5).periods.some((p) => p.id.startsWith('owls'))).toBe(true);
    expect(academicStatus('hogwarts', { year: 1996, month: 6, day: 5 }, 4).periods.some((p) => p.id.startsWith('owls'))).toBe(false);
  });

  it('aceita calendário próprio da campanha e modelos genéricos marcados como design', () => {
    const custom = { ...hogwartsCalendar(1991), label: 'Ajustado' };
    expect(calendarFor('hogwarts', { year: 1991, month: 10, day: 1 }, [custom]).label).toBe('Ajustado');
    expect(calendarFor('hogwarts', { year: 1992, month: 10, day: 1 }, [custom]).label).not.toBe('Ajustado');
    const generic = genericSchoolCalendar('beauxbatons', 'Beauxbatons', 1991);
    expect(generic.periods.every((p) => p.certainty === 'design')).toBe(true);
    expect(generic.periods.some((p) => p.id.startsWith('owls'))).toBe(false);
    expect(nextAcademicBoundary('hogwarts', { year: 1991, month: 8, day: 20 }, 'year-start')).toEqual({ year: 1991, month: 9, day: 1 });
    expect(nextAcademicBoundary('hogwarts', { year: 1991, month: 9, day: 2 }, 'term-end')).toEqual({ year: 1992, month: 6, day: 30 });
  });
});
