/**
 * Etapa 4 — relatórios por período (§13, §61–§64): agrupamento do relatório de um avanço e relatório
 * de desenvolvimento por intervalo, sempre a partir de registros reais (nada estimado).
 */
import { describe, expect, it } from 'vitest';
import { ATTRIBUTE_IDS } from '@/types/creationEnums';
import { InterruptionRules } from '@/data/rules/timeRules';
import { dateOf, dayNumber, minuteOfDate, weekdayOfDayNumber } from '@/engine/time/calendar';
import { defaultGroupBy, developmentReport, developmentReportFor, periodRange, reportBreakdown } from '@/engine/time/presentation/periodReport';
import { reportView } from '@/engine/time/presentation/reportView';
import type { PeriodReport } from '@/services/validation/timeSchemas';
import { advance, BIRTH_ADULT, makeSim } from './timeHelpers';

/** Veterano (atributos altos): crescimento relativo pequeno → o motor agrupa semanas em blocos. */
const VETERAN = {
  birthDate: BIRTH_ADULT, school: false, template: 'multidisciplinary',
  character: { initial: Object.fromEntries(ATTRIBUTE_IDS.map((a) => [a, 5])), current: Object.fromEntries(ATTRIBUTE_IDS.map((a) => [a, 150])) },
} as const;

const lastReport = (sim: ReturnType<typeof makeSim>): PeriodReport => {
  const r = sim.time.reports.at(-1);
  if (!r) throw new Error('relatório ausente');
  return r;
};
const sum = (xs: readonly number[]) => xs.reduce((s, x) => s + x, 0);

describe('Política → agrupamento padrão do relatório', () => {
  it('detalhado = dia, equilibrado = semana, acelerado = mês, personalizado = semana', () => {
    expect(defaultGroupBy('detailed')).toBe('day');
    expect(defaultGroupBy('balanced')).toBe('week');
    expect(defaultGroupBy('accelerated')).toBe('month');
    expect(defaultGroupBy('custom')).toBe(InterruptionRules.customReportGranularity);
  });

  it('o relatório guarda a política e o detalhe escolhidos no avanço', () => {
    const sim = advance(makeSim({ template: 'balanced-student' }), { kind: 'duration', amount: 3, unit: 'day' }, { policy: 'detailed', report: 'detailed' });
    expect(lastReport(sim)).toMatchObject({ policy: 'detailed', detail: 'detailed' });
    expect(reportView(sim)?.detail).toBe('detailed');
    expect(reportView(sim, undefined, 'summary')?.storedDetail).toBe('detailed');
  });
});

describe('Agrupamento do relatório de um avanço', () => {
  const sim = advance(makeSim({ template: 'balanced-student', school: false }), { kind: 'duration', amount: 40, unit: 'day' });
  const r = lastReport(sim);

  it('dia, semana e mês reagrupam os mesmos resumos: totais idênticos, sem contar nada em dobro', () => {
    const day = reportBreakdown(sim.time, r, 'day');
    const week = reportBreakdown(sim.time, r, 'week');
    const month = reportBreakdown(sim.time, r, 'month');
    const daySummaries = sim.time.summaries.filter((s) => s.scale === 'day' && s.end > r.start && s.start < r.end);
    expect(day.rows).toHaveLength(daySummaries.length);
    expect(sum(week.rows.map((x) => x.totalMinutes))).toBe(sum(day.rows.map((x) => x.totalMinutes)));
    expect(sum(month.rows.map((x) => x.totalMinutes))).toBe(sum(day.rows.map((x) => x.totalMinutes)));
    expect(sum(month.rows.map((x) => x.gainsUnits))).toBe(sum(day.rows.map((x) => x.gainsUnits)));
    expect(week.rows.length).toBeLessThan(day.rows.length);
    expect(month.rows.length).toBe(2); // 20/ago → 29/set
  });

  it('semanas começam na segunda-feira; o primeiro dia (avanço iniciado às 8h) é marcado como parcial', () => {
    const week = reportBreakdown(sim.time, r, 'week');
    const firstDay = reportBreakdown(sim.time, r, 'day').rows[0];
    expect(firstDay?.partial).toBe(true);
    const secondWeek = week.rows[1];
    expect(secondWeek?.period).toMatch(/^26\/08\/1991 – 01\/09\/1991$/); // segunda a domingo
    expect(weekdayOfDayNumber(dayNumber({ year: 1991, month: 8, day: 26 }))).toBe(1);
  });

  it('o dia em andamento (ainda sem resumo) é informado, não inventado', () => {
    const partial = advance(makeSim({ school: false }), { kind: 'duration', amount: 30, unit: 'hour' });
    const b = reportBreakdown(partial.time, lastReport(partial), 'day');
    expect(b.notes.some((n) => n.includes('ainda não tem resumo'))).toBe(true);
  });

  it('histórico compactado (blocos agrupados) aparece na resolução disponível, sem divisão estimada', () => {
    const long = advance(makeSim(VETERAN), { kind: 'duration', amount: 1, unit: 'year' });
    const rep = lastReport(long);
    expect(rep.batchedWeeks).toBeGreaterThan(0);
    const b = reportBreakdown(long.time, rep, 'day');
    expect(b.rows.some((x) => x.coarser)).toBe(true);
    expect(b.notes.some((n) => n.includes('resolução disponível'))).toBe(true);
    // Ganhos somados pelas linhas = ganhos dos resumos no intervalo (nada dividido nem duplicado).
    const inRange = long.time.summaries.filter((s) => s.end > rep.start && s.start < rep.end);
    expect(sum(b.rows.map((x) => x.gainsUnits))).toBe(sum(inRange.map((s) => sum(Object.values(s.gainsUnits).map((v) => v ?? 0)))));
  });
});

describe('Intervalos de calendário', () => {
  it('semana (segunda a domingo), mês (fevereiro bissexto), ano letivo, década e personalizado inclusivo', () => {
    const w = periodRange('week', { year: 1991, month: 9, day: 4 }); // quarta
    expect(dateOf(w.from)).toEqual({ year: 1991, month: 9, day: 2 });
    expect(w.to - w.from).toBe(7 * 1440);
    const feb = periodRange('month', { year: 1992, month: 2, day: 10 });
    expect((feb.to - feb.from) / 1440).toBe(29);
    const sy = periodRange('school-year', { year: 1992, month: 3, day: 1 });
    expect(dateOf(sy.from)).toEqual({ year: 1991, month: 9, day: 1 });
    expect(dateOf(sy.to)).toEqual({ year: 1992, month: 9, day: 1 });
    expect(sy.label).toBe('Ano letivo 1991–1992');
    const dec = periodRange('decade', { year: 1995, month: 6, day: 1 });
    expect(dateOf(dec.from)).toEqual({ year: 1990, month: 1, day: 1 });
    expect(dateOf(dec.to)).toEqual({ year: 2000, month: 1, day: 1 });
    const c = periodRange('custom', { year: 1991, month: 9, day: 1 }, { year: 1991, month: 9, day: 3 });
    expect((c.to - c.from) / 1440).toBe(3);
    // "Até" anterior ao início: vira um único dia (nunca um intervalo negativo).
    expect((periodRange('custom', { year: 1991, month: 9, day: 3 }, { year: 1991, month: 9, day: 1 }).to - minuteOfDate({ year: 1991, month: 9, day: 3 })) / 1440).toBe(1);
  });
});

describe('Relatório de desenvolvimento por período (§62)', () => {
  const sim = advance(makeSim({ template: 'balanced-student', school: false }), { kind: 'duration', amount: 3, unit: 'month' });

  it('mês concluído: horas e ganhos somam exatamente os resumos do mês; atributos das amostras mensais', () => {
    // Outubro ainda está em resumos diários (os 62 dias mais recentes); setembro já virou um resumo mensal.
    const range = periodRange('month', { year: 1991, month: 10, day: 15 });
    const v = developmentReport(sim.time, range);
    const inside = sim.time.summaries.filter((s) => s.start >= range.from && s.end <= range.to);
    expect(v.timing).toBe('past');
    expect(v.hasData).toBe(true);
    expect(inside).toHaveLength(31);
    expect(v.resolution).toBe('dias');
    const sep = developmentReport(sim.time, periodRange('month', { year: 1991, month: 9, day: 1 }));
    expect(sep.hasData).toBe(true);
    expect(sep.resolution).toBe('meses ou blocos agrupados');
    expect(sum(v.hours.map((h) => h.minutes))).toBe(sum(inside.map((s) => sum(Object.values(s.minutesByBucket).map((x) => x ?? 0)))));
    expect(sum(v.gains.map((g) => g.units))).toBe(sum(inside.map((s) => sum(Object.values(s.gainsUnits).map((x) => x ?? 0)))));
    expect(v.attributes?.startAt).toBe('01/10/1991');
    expect(v.attributes?.endAt).toBe('01/11/1991');
    expect(v.routines.length).toBeGreaterThan(0);
    for (const r of v.routines) expect(r.rate === '—' || /^\d+%$/.test(r.rate)).toBe(true);
  });

  it('período futuro não revela nada; período em andamento usa o valor atual dos atributos', () => {
    const future = developmentReport(sim.time, periodRange('year', { year: 1995, month: 1, day: 1 }));
    expect(future).toMatchObject({ timing: 'future', hasData: false, attributes: null });
    expect(future.notes.some((n) => n.includes('Período futuro'))).toBe(true);
    const now = dateOf(sim.time.clock.now);
    const ongoing = developmentReportFor(sim, 'month', now);
    expect(ongoing.timing).toBe('ongoing');
    expect(ongoing.attributes?.endAt).toBe(`${String(now.day).padStart(2, '0')}/${String(now.month).padStart(2, '0')}/${now.year}`);
  });

  it('resumos que atravessam os limites (resolução maior) ficam de fora e isso é informado', () => {
    const long = advance(makeSim(VETERAN), { kind: 'duration', amount: 1, unit: 'year' });
    const block = long.time.summaries.find((s) => s.id.startsWith('b-') && s.end - s.start > 2 * 1440);
    if (!block) throw new Error('nenhum bloco agrupado no histórico');
    const day = dateOf(block.start + 1440);
    const v = developmentReport(long.time, periodRange('day', day));
    expect(v.hasData).toBe(false);
    expect(v.notes.some((n) => n.includes('atravessam os limites'))).toBe(true);
  });
});
