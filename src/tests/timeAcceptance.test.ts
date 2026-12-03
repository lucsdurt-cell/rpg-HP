/**
 * Etapa 4 — cenários de aceitação do sistema temporal: primeiro ano em Hogwarts, projetos
 * simultâneos, abandono definitivo, interrupção crítica, férias e longevidade de 100 anos.
 * Somente personagens fictícios de teste.
 */
import { describe, expect, it } from 'vitest';
import { ATTRIBUTE_IDS } from '@/types/creationEnums';
import { continueAdvance, runAdvance, stepAdvance, type TimeSim } from '@/engine/time/advance';
import { dateFromDayNumber, dayNumber, formatMinute, minuteOfDate, toWorldMinute, type WorldDate } from '@/engine/time/calendar';
import { executeTimeCommand } from '@/engine/time/commands';
import { timeStateSchema, type ProjectDefinition, type TimeAdvanceInterruption, type TimeAdvanceRequest } from '@/services/validation/timeSchemas';
import { advance, BIRTH_ADULT, ctxOn, HERO, makeSim, opId, req, tcmd, withTime } from './timeHelpers';

const H = 60;
const ADULT = { birthDate: BIRTH_ADULT, school: false } as const;
const VETERAN = { ...ADULT, character: { initial: Object.fromEntries(ATTRIBUTE_IDS.map((a) => [a, 5])), current: Object.fromEntries(ATTRIBUTE_IDS.map((a) => [a, 150])) } };
const at = (y: number, month: number, day: number, hour = 0, minute = 0) => toWorldMinute({ year: y, month, day, hour, minute });

/** Avança até o destino continuando após cada interrupção (como um jogador que confirma e segue). */
function runThrough(sim0: TimeSim, target: number, policy: TimeAdvanceRequest['policy']): { sim: TimeSim; stops: TimeAdvanceInterruption[] } {
  const stops: TimeAdvanceInterruption[] = [];
  const first = runAdvance(sim0, req({ kind: 'until', at: target }, { policy }));
  if (!first.ok) throw new Error(first.message);
  let sim = first.sim;
  for (let i = 0; i < 2_000 && sim.time.advance?.status === 'interrupted'; i++) {
    const it = sim.time.advance.interruption;
    if (it) stops.push(it);
    const c = continueAdvance(sim);
    if (!c.ok) throw new Error(c.message);
    sim = c.sim;
    for (let j = 0; j < 1_000_000 && sim.time.advance?.status === 'running'; j++) {
      const st = stepAdvance(sim);
      sim = st.sim;
      if (st.error) throw new Error(st.error);
    }
  }
  return { sim, stops };
}

function countDays(sim: TimeSim, from: WorldDate, toExclusive: WorldDate, pred: (c: ReturnType<typeof ctxOn>) => boolean): number {
  let n = 0;
  for (let d = dayNumber(from); d < dayNumber(toExclusive); d++) if (pred(ctxOn(sim, dateFromDayNumber(d)))) n += 1;
  return n;
}
const isWeekday = (c: ReturnType<typeof ctxOn>) => c.weekday >= 1 && c.weekday <= 5;
const isTerm = (c: ReturnType<typeof ctxOn>) => c.academic === 'term' || c.academic === 'exams';

describe('Cenário: primeiro ano em Hogwarts', () => {
  it('viagens, aulas só no período letivo, leitura nas férias, exames, aniversário e progressão real', () => {
    const sim0 = makeSim({ template: 'balanced-student' });
    const end: WorldDate = { year: 1992, month: 7, day: 2 };
    const { sim, stops } = runThrough(sim0, minuteOfDate(end), 'balanced');
    expect(sim.time.advance?.status).toBe('completed');
    expect(sim.time.clock.now).toBe(minuteOfDate(end));

    // Exames (importantes) interrompem na política equilibrada, no horário exato.
    const exams = stops.find((s) => s.reason === 'Exames de fim de ano');
    expect(exams && formatMinute(exams.at)).toBe('1 de junho de 1992, 09:00');

    // Marcos no histórico.
    const tl = sim.time.timeline.map((e) => e.text);
    expect(tl).toContain('Início do ano letivo (Expresso de Hogwarts) — 1º ano');
    expect(tl).toContain('Aniversário de 12 anos');

    // Aulas exatamente nos dias úteis letivos em Hogwarts; leitura de férias exatamente nos dias úteis fora do período letivo.
    const classesMorning = sim.time.routines.find((r) => r.id === 't-0');
    const holidayReading = sim.time.routines.find((r) => r.id === 't-5');
    const start: WorldDate = { year: 1991, month: 8, day: 20 };
    expect(classesMorning?.stats.done).toBe(countDays(sim, start, end, (c) => isWeekday(c) && isTerm(c) && c.locationId === 'hogwarts'));
    expect(holidayReading?.stats.done).toBe(countDays(sim, start, end, (c) => isWeekday(c) && !isTerm(c)));
    expect(classesMorning?.stats.missed).toBe(0);

    // Local: Hogwarts durante o ano letivo (inclusive no Natal, regra de design); em casa no verão.
    expect(ctxOn(sim, { year: 1991, month: 12, day: 25 })).toMatchObject({ locationId: 'hogwarts', academic: 'holiday' });
    expect(ctxOn(sim, { year: 1992, month: 7, day: 1 })).toMatchObject({ locationId: 'home', previousLocationId: 'hogwarts' });

    // Progressão conquistada: aulas e estudo produziram ganhos reais; nenhum atributo caiu.
    const gainTotal = ATTRIBUTE_IDS.reduce((s, a) => s + sim.char.mechanics.attributes[a].units - sim0.char.mechanics.attributes[a].units, 0);
    expect(gainTotal).toBeGreaterThan(0);
    for (const a of ATTRIBUTE_IDS) expect(sim.char.mechanics.attributes[a].units).toBeGreaterThanOrEqual(sim0.char.mechanics.attributes[a].units);
    expect(timeStateSchema.safeParse(sim.time).success).toBe(true);
  });
});

describe('Cenário: projetos simultâneos', () => {
  it('divide o esforço sem duplicar, bloqueia por dependência, conclui só com exigência mensurável', () => {
    let sim = makeSim(ADULT);
    const project = (p: Record<string, unknown>) => {
      const out = tcmd(sim.time, { type: 'create-project', characterId: HERO, project: { priority: 'normal', ...p } });
      sim = withTime(sim, out.time);
      return (out.result as ProjectDefinition).id;
    };
    const A = project({ name: 'Tratado de runas', category: 'magical-research', stages: [{ label: 'Pesquisa', requiredMinutes: 600 }, { label: 'Redação', requiredMinutes: 600 }] });
    const B = project({ name: 'Catálogo de poções', category: 'alchemy', stages: [{ label: 'Catalogação contínua', requiredMinutes: null }] });
    const C = project({ name: 'Livro de runas', category: 'academic-study', stages: [{ label: 'Escrita', requiredMinutes: 300 }], dependencies: [A] });
    const routine = (r: Record<string, unknown>) => {
      const out = tcmd(sim.time, { type: 'create-routine', characterId: HERO, routine: { category: 'research', recurrence: { pattern: { kind: 'daily' }, academic: 'any', seasons: [] }, intensity: 'moderate', priority: 'high', ...r } });
      sim = withTime(sim, out.time);
      return (out.result as { created: string[] }).created[0] ?? '';
    };
    const R1 = routine({ name: 'Pesquisa diária', activityId: 'research', timing: { kind: 'fixed', start: 9 * H }, durationMinutes: 120, projectIds: [A, B] });
    const R2 = routine({ name: 'Escrita', activityId: 'theory-study', category: 'study', timing: { kind: 'fixed', start: 15 * H }, durationMinutes: 60, projectIds: [C] });

    const first = runAdvance(sim, req({ kind: 'until', at: at(1991, 10, 1) }, { policy: 'balanced' }));
    sim = first.sim;
    // A precisa de 1 200 min; recebe 60 min/dia (metade da pesquisa): conclui no 20º dia, às 11:00 — parada exata.
    expect(sim.time.advance?.interruption).toMatchObject({ category: 'projects', reason: 'Projeto concluído: Tratado de runas' });
    expect(formatMinute(sim.time.clock.now)).toBe('8 de setembro de 1991, 11:00');
    const p = (id: string) => sim.time.projects.find((x) => x.id === id);
    const r = (id: string) => sim.time.routines.find((x) => x.id === id);
    expect(p(A)).toMatchObject({ status: 'completed', investedMinutes: 1200 });
    expect((p(A)?.investedMinutes ?? 0) + (p(B)?.investedMinutes ?? 0)).toBe(r(R1)?.stats.minutes);
    // C ficou bloqueado: a escrita aconteceu (tempo registrado na rotina), mas nunca virou progresso falso.
    expect(p(C)).toMatchObject({ status: 'blocked', investedMinutes: 0 });
    expect(p(C)?.statusReason).toBe('Depende de “Tratado de runas”');
    expect(r(R2)?.stats.minutes).toBe(19 * 60);

    // Continua: C é desbloqueado automaticamente e conclui após 5 sessões de escrita.
    const c1 = continueAdvance(sim);
    if (!c1.ok) throw new Error(c1.message);
    sim = c1.sim;
    for (let i = 0; i < 1000 && sim.time.advance?.status === 'running'; i++) sim = stepAdvance(sim).sim;
    expect(sim.time.timeline.some((e) => e.text === 'Projeto desbloqueado: Livro de runas')).toBe(true);
    expect(sim.time.advance?.interruption?.reason).toBe('Projeto concluído: Livro de runas');
    expect(formatMinute(sim.time.clock.now)).toBe('12 de setembro de 1991, 16:00');
    const c2 = continueAdvance(sim);
    if (!c2.ok) throw new Error(c2.message);
    sim = c2.sim;
    for (let i = 0; i < 1000 && sim.time.advance?.status === 'running'; i++) sim = stepAdvance(sim).sim;
    expect(sim.time.advance?.status).toBe('completed');
    // B nunca conclui sozinho (sem exigência mensurável), mas acumula o tempo real.
    expect(p(B)?.status).toBe('active');
    expect((p(A)?.investedMinutes ?? 0) + (p(B)?.investedMinutes ?? 0)).toBe(r(R1)?.stats.minutes);
    expect(p(B)?.stages[0]?.investedMinutes).toBe(p(B)?.investedMinutes);
  });
});

describe('Cenário: abandono definitivo', () => {
  it('rotina abandonada nunca volta (nem em anos de blocos agrupados); reativar cria uma nova, vinculada', () => {
    let sim = advance(makeSim({ ...ADULT, template: 'multidisciplinary' }), { kind: 'duration', amount: 1, unit: 'month' });
    const before = sim.time.routines.find((r) => r.id === 't-3');
    expect(before?.name).toBe('Exercícios físicos');
    expect(before?.stats.done ?? 0).toBeGreaterThan(0);
    sim = withTime(sim, tcmd(sim.time, { type: 'set-routine-status', routineId: 't-3', status: 'abandoned', reason: 'Lesão antiga no joelho' }).time);
    sim = advance(sim, { kind: 'duration', amount: 2, unit: 'year' });
    const after = sim.time.routines.find((r) => r.id === 't-3');
    expect(after).toMatchObject({ status: 'abandoned', statusBy: 'player' });
    expect(after?.stats).toEqual(before?.stats);
    expect(sim.time.timeline.some((e) => e.milestone && e.text === 'Rotina abandonada definitivamente: Exercícios físicos — Lesão antiga no joelho')).toBe(true);
    // Nenhum caminho reativa a mesma rotina.
    for (const status of ['active', 'paused', 'suspended'] as const) {
      expect(executeTimeCommand(sim.time, { type: 'set-routine-status', operationId: opId(), routineId: 't-3', status })).toMatchObject({ ok: false, code: 'invalid-transition' });
    }
    expect(executeTimeCommand(sim.time, { type: 'update-routine', operationId: opId(), routineId: 't-3', patch: { durationMinutes: 30 } })).toMatchObject({ ok: false, code: 'abandoned' });
    // Reativar = nova rotina (histórico novo), a antiga continua abandonada.
    const re = tcmd(sim.time, { type: 'reactivate-routine', routineId: 't-3' });
    sim = withTime(sim, re.time);
    const fresh = re.result as { id: string; linkedFrom: string | null };
    expect(fresh.linkedFrom).toBe('t-3');
    sim = advance(sim, { kind: 'duration', amount: 2, unit: 'week' });
    expect(sim.time.routines.find((r) => r.id === fresh.id)?.stats.done ?? 0).toBeGreaterThan(0);
    expect(sim.time.routines.find((r) => r.id === 't-3')?.stats).toEqual(before?.stats);
  });
});

describe('Cenário: interrupção crítica', () => {
  it('um crítico interrompe até um avanço acelerado de 5 anos, no instante exato, mesmo com "nunca interromper"', () => {
    let sim = makeSim({ ...VETERAN, template: 'multidisciplinary' });
    // A IA não pode programar críticos.
    expect(executeTimeCommand(sim.time, { type: 'schedule-event', operationId: opId(), event: { kind: 'personal', title: 'X', at: at(1992, 1, 1), relevance: 'critical' } }, 'ai')).toMatchObject({ ok: false, code: 'forbidden-for-ai' });
    const out = tcmd(sim.time, { type: 'schedule-event', event: { kind: 'historical', title: 'Ataque ao Beco Diagonal', at: at(1992, 3, 15, 15), relevance: 'critical', interruption: 'never' } });
    sim = withTime(sim, out.time);
    const eventId = (out.result as { id: string }).id;
    const target = at(1996, 8, 20, 8);
    sim = runAdvance(sim, req({ kind: 'until', at: target }, { policy: 'accelerated' })).sim;
    expect(sim.time.advance).toMatchObject({ status: 'interrupted', interruption: { category: 'events', relevance: 'critical', reason: 'Ataque ao Beco Diagonal', canContinue: true } });
    expect(formatMinute(sim.time.clock.now)).toBe('15 de março de 1992, 15:00');
    // Blocos agrupados foram usados antes, mas nenhum atravessou o acontecimento.
    expect(sim.time.reports.at(-1)?.batchedWeeks ?? 0).toBeGreaterThan(0);
    expect(sim.time.events.find((e) => e.id === eventId)?.status).toBe('occurred');
    const c = continueAdvance(sim);
    if (!c.ok) throw new Error(c.message);
    sim = c.sim;
    for (let i = 0; i < 100_000 && sim.time.advance?.status === 'running'; i++) sim = stepAdvance(sim).sim;
    expect(sim.time.advance?.status).toBe('completed');
    expect(sim.time.clock.now).toBe(target);
  });
});

describe('Cenário: férias e feriados', () => {
  it('Natal em Hogwarts: aulas param nas férias, a leitura de férias acontece e as aulas voltam em janeiro', () => {
    const sim0 = makeSim({ template: 'balanced-student', start: { year: 1991, month: 12, day: 16 } });
    const sim = advance(sim0, { kind: 'until', at: minuteOfDate({ year: 1992, month: 1, day: 11 }) });
    const days = sim.time.summaries.filter((s) => s.scale === 'day');
    const byDate = (d: WorldDate) => days.find((s) => s.start === minuteOfDate(d));
    for (let n = dayNumber({ year: 1991, month: 12, day: 17 }); n < dayNumber({ year: 1992, month: 1, day: 11 }); n++) {
      const date = dateFromDayNumber(n);
      const ctx = ctxOn(sim, date);
      const s = byDate(date);
      expect(s, `resumo de ${date.day}/${date.month}`).toBeDefined();
      const classMinutes = s?.minutesByBucket.class ?? 0;
      if (isWeekday(ctx) && isTerm(ctx)) expect(classMinutes, `aulas em ${date.day}/${date.month}`).toBe(300);
      else expect(classMinutes, `sem aulas em ${date.day}/${date.month}`).toBe(0);
    }
    expect(ctxOn(sim, { year: 1991, month: 12, day: 25 })).toMatchObject({ academic: 'holiday', academicLabel: 'Férias de Natal' });
    expect(byDate({ year: 1991, month: 12, day: 25 })?.routines['t-5']?.done).toBe(1);
    expect(byDate({ year: 1992, month: 1, day: 6 })?.routines['t-0']?.done).toBe(1);
    expect(sim.time.routines.find((r) => r.id === 't-5')?.stats.done).toBe(10);
  });
});

describe('Cenário: longevidade de 100 anos', () => {
  it('estudante acompanhado por 100 anos: chega ao destino, estado válido e compacto, marcos preservados', () => {
    const sim0 = makeSim({ template: 'multidisciplinary' });
    const t0 = performance.now();
    const out = runAdvance(sim0, req({ kind: 'duration', amount: 100, unit: 'year' }, { policy: 'accelerated' }));
    const ms = performance.now() - t0;
    expect(out.ok).toBe(true);
    const t = out.sim.time;
    expect(t.advance?.status).toBe('completed');
    expect(formatMinute(t.clock.now)).toBe('20 de agosto de 2091, 08:00');
    const parsed = timeStateSchema.safeParse(t);
    expect(parsed.success ? 'ok' : parsed.error.issues.slice(0, 3)).toBe('ok');
    const bytes = JSON.stringify(t).length;
    expect(bytes).toBeLessThan(1_000_000);
    expect(t.timeline.length).toBeLessThanOrEqual(400);
    expect(t.summaries.length).toBeLessThanOrEqual(240);
    expect(t.series.length).toBeLessThanOrEqual(1200);
    // Marcos: 100 aniversários e os 7 inícios de ano letivo continuam no histórico.
    expect(t.timeline.filter((e) => e.category === 'birthday')).toHaveLength(100);
    expect(t.timeline.filter((e) => e.text.startsWith('Início do ano letivo'))).toHaveLength(7);
    expect(ctxOn(out.sim, { year: 2091, month: 8, day: 20 }).age).toBe(111);
    for (const a of ATTRIBUTE_IDS) {
      const u = out.sim.char.mechanics.attributes[a].units;
      expect(Number.isSafeInteger(u)).toBe(true);
      expect(u).toBeGreaterThanOrEqual(sim0.char.mechanics.attributes[a].units);
    }
    // Blocos agrupados de fato usados; o tempo de execução é medido por `npm run bench:time`.
    expect(t.reports.at(-1)?.batchedWeeks ?? 0).toBeGreaterThan(1000);
    expect(ms).toBeLessThan(120_000);
  }, 180_000);
});
