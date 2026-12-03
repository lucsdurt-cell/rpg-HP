/**
 * Etapa 4B — agenda, rotinas permanentes, prioridades, conflitos, multitarefa, orçamento diário,
 * modelos, planos e projetos (sem progresso falso).
 */
import { describe, expect, it } from 'vitest';
import { RoutineRules, SchedulingRules } from '@/data/rules/timeRules';
import { profileOf } from '@/engine/time/advance';
import { dayNumber, minuteOfDate, toWorldMinute } from '@/engine/time/calendar';
import { executeTimeCommand } from '@/engine/time/commands';
import { nextOccurrences, occurrenceOn, patternMatches } from '@/engine/scheduler/recurrence';
import { dailyBudget, planDay } from '@/engine/scheduler/planner';
import { buildRoutine, multidisciplinaryPlan, progressiveTraining, transitionError } from '@/engine/time/routines';
import { ROUTINE_TEMPLATES } from '@/data/time/routineTemplates';
import { dayContext } from '@/engine/time/context';
import type { TimeSim } from '@/engine/time/advance';
import type { RoutineDefinition } from '@/services/validation/timeSchemas';
import { addRoutines, advance, BIRTH_ADULT, ctxOn, daily, flexible, HERO, makeSim, opId, spec, tcmd, withTime } from './timeHelpers';

const H = 60;
const plan = (sim: TimeSim, d: { year: number; month: number; day: number }, from?: number) => {
  const day = dayNumber(d);
  return planDay({ state: sim.time, profile: profileOf(sim.time, HERO), ch: sim.tc, mech: sim.char, dayIndex: day, from: from ?? day * 1440, busyUntil: 0, executed: new Set(), keepRoutines: true });
};
const seg = (p: ReturnType<typeof plan>, sourceId: string) => p.segments.find((s) => s.sourceId === sourceId);
const routine = (sim: TimeSim, id: string): RoutineDefinition => {
  const r = sim.time.routines.find((x) => x.id === id);
  if (!r) throw new Error(`rotina ${id} ausente`);
  return r;
};
const AUG_21 = { year: 1991, month: 8, day: 21 }; // quarta-feira, antes do ano letivo
const ADULT = { birthDate: BIRTH_ADULT, school: false } as const;

describe('Recorrência (calculada sob demanda, nunca pré-gerada)', () => {
  const ctx = (d: { year: number; month: number; day: number }) => ({ date: d, weekday: dayContext({ academicOverrides: [] }, profileOf(makeSim().time, HERO), makeSim().tc, dayNumber(d)).weekday });
  it('suporta diária, dias da semana, semanal com intervalo, intervalo em dias e quando houver tempo', () => {
    const start = dayNumber({ year: 1991, month: 9, day: 2 }); // segunda
    const mon = ctx({ year: 1991, month: 9, day: 2 });
    const tue = ctx({ year: 1991, month: 9, day: 3 });
    expect(patternMatches({ kind: 'daily' }, start, start, mon)).toBe(true);
    expect(patternMatches({ kind: 'weekdays', days: [1, 3, 5] }, start, start, mon)).toBe(true);
    expect(patternMatches({ kind: 'weekdays', days: [1, 3, 5] }, start + 1, start, tue)).toBe(false);
    expect(patternMatches({ kind: 'weekly', interval: 2, weekday: 1 }, start + 7, start, ctx({ year: 1991, month: 9, day: 9 }))).toBe(false);
    expect(patternMatches({ kind: 'weekly', interval: 2, weekday: 1 }, start + 14, start, ctx({ year: 1991, month: 9, day: 16 }))).toBe(true);
    expect(patternMatches({ kind: 'interval', everyDays: 3 }, start + 6, start, ctx({ year: 1991, month: 9, day: 8 }))).toBe(true);
    expect(patternMatches({ kind: 'interval', everyDays: 3 }, start + 4, start, ctx({ year: 1991, month: 9, day: 6 }))).toBe(false);
    expect(patternMatches({ kind: 'when-free' }, start, start, mon)).toBe(true);
  });

  it('ajusta mensal e anual ao último dia válido (31 → 29/fev; 29/fev → 28/fev)', () => {
    const d = (y: number, m: number, day: number) => ({ date: { year: y, month: m, day }, weekday: 0 });
    expect(patternMatches({ kind: 'monthly', dayOfMonth: 31 }, 0, 0, d(1992, 2, 29))).toBe(true);
    expect(patternMatches({ kind: 'monthly', dayOfMonth: 31 }, 0, 0, d(1992, 2, 28))).toBe(false);
    expect(patternMatches({ kind: 'monthly', dayOfMonth: 31 }, 0, 0, d(1991, 4, 30))).toBe(true);
    expect(patternMatches({ kind: 'yearly', month: 2, day: 29 }, 0, 0, d(1993, 2, 28))).toBe(true);
    expect(patternMatches({ kind: 'yearly', month: 2, day: 29 }, 0, 0, d(1992, 2, 28))).toBe(false);
    expect(patternMatches({ kind: 'yearly', month: 2, day: 29 }, 0, 0, d(1992, 2, 29))).toBe(true);
  });

  it('respeita período letivo, férias, estações, início e fim da rotina', () => {
    const sim = makeSim();
    const termOnly = buildRoutine('r1', HERO, spec({ recurrence: { ...daily, academic: 'term' } }), sim.time.clock.now);
    expect(occurrenceOn(termOnly, ctxOn(sim, AUG_21), { recovery: false })).toMatchObject({ occurs: false, reason: 'Somente no período letivo' });
    expect(occurrenceOn(termOnly, ctxOn(sim, { year: 1991, month: 9, day: 3 }), { recovery: false }).occurs).toBe(true);
    expect(occurrenceOn(termOnly, ctxOn(sim, { year: 1991, month: 12, day: 25 }), { recovery: false }).occurs).toBe(false);
    const summer = buildRoutine('r2', HERO, spec({ recurrence: { ...daily, seasons: ['summer'] } }), sim.time.clock.now);
    expect(occurrenceOn(summer, ctxOn(sim, AUG_21), { recovery: false }).occurs).toBe(true);
    expect(occurrenceOn(summer, ctxOn(sim, { year: 1991, month: 12, day: 2 }), { recovery: false }).occurs).toBe(false);
    const bounded = buildRoutine('r3', HERO, spec({ startAt: minuteOfDate({ year: 1991, month: 8, day: 25 }), endAt: minuteOfDate({ year: 1991, month: 8, day: 28 }) }), sim.time.clock.now);
    expect(occurrenceOn(bounded, ctxOn(sim, AUG_21), { recovery: false }).occurs).toBe(false);
    expect(occurrenceOn(bounded, ctxOn(sim, { year: 1991, month: 8, day: 26 }), { recovery: false }).occurs).toBe(true);
    expect(occurrenceOn(bounded, ctxOn(sim, { year: 1991, month: 8, day: 28 }), { recovery: false }).occurs).toBe(false);
    const days = nextOccurrences(bounded, dayNumber(AUG_21), 10, (d) => dayContext(sim.time, profileOf(sim.time, HERO), sim.tc, d));
    expect(days).toEqual([dayNumber({ year: 1991, month: 8, day: 25 }), dayNumber({ year: 1991, month: 8, day: 26 }), dayNumber({ year: 1991, month: 8, day: 27 })]);
  });

  it('aplica variantes por contexto (recuperação > viagem > férias/letivo > fim de semana)', () => {
    const sim = makeSim();
    const v = (context: 'weekend' | 'holiday' | 'term' | 'travel' | 'recovery', o: { start?: number | null; occurs?: boolean } = {}) =>
      ({ id: `v-${context}`, context, label: context, enabled: true, durationMinutes: null, start: o.start ?? null, intensity: null, occurs: o.occurs ?? true });
    const r = buildRoutine('r1', HERO, spec({ variants: [v('weekend', { start: 11 * H }), v('travel', { occurs: false }), v('recovery', { start: 15 * H }), v('term', { start: 19 * H })] }), sim.time.clock.now);
    const sat = ctxOn(sim, { year: 1991, month: 8, day: 24 });
    const weekend = occurrenceOn(r, sat, { recovery: false });
    expect(weekend.occurs && weekend.occurrence.start).toBe(11 * H);
    const rec = occurrenceOn(r, sat, { recovery: true });
    expect(rec.occurs && rec.occurrence.start).toBe(15 * H);
    // 1º/set: dia de viagem para Hogwarts — a variante de viagem cancela a ocorrência.
    expect(occurrenceOn(r, ctxOn(sim, { year: 1991, month: 9, day: 1 }), { recovery: false })).toMatchObject({ occurs: false });
    const term = occurrenceOn(r, ctxOn(sim, { year: 1991, month: 9, day: 7 }), { recovery: false });
    expect(term.occurs && term.occurrence.start).toBe(19 * H); // letivo vence fim de semana
  });

  it('só gera ocorrências para rotinas ativas ou bloqueadas', () => {
    const sim = makeSim();
    const base = buildRoutine('r1', HERO, spec(), sim.time.clock.now);
    const c = ctxOn(sim, AUG_21);
    for (const status of ['paused', 'suspended', 'completed', 'abandoned'] as const) expect(occurrenceOn({ ...base, status }, c, { recovery: false }).occurs).toBe(false);
    expect(occurrenceOn({ ...base, status: 'blocked' }, c, { recovery: false }).occurs).toBe(true);
  });
});

describe('Ciclo de vida das rotinas (seis estados)', () => {
  it('permite pausar, retomar e concluir; abandono é definitivo', () => {
    let { time } = tcmd(makeSim().time, { type: 'create-routine', characterId: HERO, routine: { ...spec(), name: 'Feitiços', description: '' } });
    const id = time.routines.at(-1)?.id ?? '';
    time = tcmd(time, { type: 'set-routine-status', routineId: id, status: 'paused', reason: 'Viagem' }).time;
    time = tcmd(time, { type: 'set-routine-status', routineId: id, status: 'active' }).time;
    time = tcmd(time, { type: 'set-routine-status', routineId: id, status: 'abandoned', reason: 'Perdi o interesse' }).time;
    const r = time.routines.find((x) => x.id === id);
    expect(r?.status).toBe('abandoned');
    expect(time.timeline.at(-1)).toMatchObject({ milestone: true });
    for (const status of ['active', 'paused', 'completed'] as const) {
      const out = executeTimeCommand(time, { type: 'set-routine-status', operationId: opId(), routineId: id, status }, 'player');
      expect(out.ok).toBe(false);
    }
    expect(executeTimeCommand(time, { type: 'update-routine', operationId: opId(), routineId: id, patch: { durationMinutes: 30 } }).ok).toBe(false);
  });

  it('reativar uma abandonada cria uma NOVA rotina vinculada, preservando o histórico', () => {
    let { time } = tcmd(makeSim().time, { type: 'create-routine', characterId: HERO, routine: { ...spec(), name: 'Duelos', description: '', objectives: [{ id: 'o1', label: '10 horas', kind: 'hours', target: 'hours', value: 10, onReached: 'continue', reached: true, reachedAt: 5 }] } });
    const id = time.routines.at(-1)?.id ?? '';
    time = tcmd(time, { type: 'set-routine-status', routineId: id, status: 'abandoned' }).time;
    const before = time.routines.find((x) => x.id === id);
    const out = tcmd(time, { type: 'reactivate-routine', routineId: id });
    const fresh = out.result as RoutineDefinition;
    expect(fresh.id).not.toBe(id);
    expect(fresh).toMatchObject({ linkedFrom: id, status: 'active', stats: { planned: 0, done: 0, minutes: 0 } });
    expect(fresh.objectives[0]).toMatchObject({ reached: false, reachedAt: null });
    expect(out.time.routines.find((x) => x.id === id)).toEqual(before);
    expect(executeTimeCommand(out.time, { type: 'reactivate-routine', operationId: opId(), routineId: fresh.id }).ok).toBe(false);
  });

  it('necessidade básica só sai com uma substituta', () => {
    const t = makeSim().time;
    const sleep = t.routines.find((r) => r.activityId === 'sleep');
    expect(sleep && transitionError(sleep, 'abandoned', t.routines)).toMatch(/substituta/);
    const withNap = { ...t, routines: [...t.routines, buildRoutine('sono-2', HERO, spec({ activityId: 'sleep', category: 'sleep', timing: { kind: 'fixed', start: 22 * H }, durationMinutes: 9 * H }), t.clock.now)] };
    expect(sleep && transitionError(sleep, 'abandoned', withNap.routines)).toBeNull();
  });

  it('rotina abandonada NUNCA é retomada automaticamente', () => {
    let sim = addRoutines(makeSim(ADULT), [spec({ name: 'Concentração', conditions: [{ kind: 'no-severe-injury' }] })]);
    sim = withTime(sim, tcmd(sim.time, { type: 'set-routine-status', routineId: 'x-1', status: 'abandoned' }).time);
    sim = advance(sim, { kind: 'duration', amount: 3, unit: 'month' });
    const r = routine(sim, 'x-1');
    expect(r.status).toBe('abandoned');
    expect(r.stats.planned).toBe(0);
    expect(sim.time.summaries.every((s) => !s.routines['x-1'])).toBe(true);
  });

  it('suspensão pelo motor retoma sozinha quando a causa desaparece; a do jogador não', () => {
    const termCond = { conditions: [{ kind: 'academic' as const, phase: 'term' as const }], policies: { onConditionFail: 'suspend' as const } };
    let sim = addRoutines(makeSim(), [spec({ name: 'Grupo de estudo', ...termCond }), spec({ name: 'Manual', timing: { kind: 'fixed', start: 16 * H } })]);
    sim = withTime(sim, tcmd(sim.time, { type: 'set-routine-status', routineId: 'x-2', status: 'suspended', reason: 'Escolha do jogador' }).time);
    sim = advance(sim, { kind: 'until', at: minuteOfDate({ year: 1991, month: 8, day: 25 }) });
    expect(routine(sim, 'x-1')).toMatchObject({ status: 'suspended', statusBy: 'engine' });
    sim = advance(sim, { kind: 'until', at: minuteOfDate({ year: 1991, month: 9, day: 4 }) });
    expect(routine(sim, 'x-1')).toMatchObject({ status: 'active', statusBy: 'engine' });
    expect(routine(sim, 'x-1').stats.done).toBeGreaterThan(0);
    expect(routine(sim, 'x-2')).toMatchObject({ status: 'suspended', statusBy: 'player' });
    expect(sim.time.timeline.some((e) => e.text === 'Rotina retomada automaticamente: Grupo de estudo')).toBe(true);
  });

  it('bloqueio por condição volta a ativa ao ser cumprida', () => {
    let sim = addRoutines(makeSim(), [spec({ name: 'Estudo letivo', conditions: [{ kind: 'academic', phase: 'term' }], policies: { onConditionFail: 'block' } })]);
    sim = advance(sim, { kind: 'until', at: minuteOfDate({ year: 1991, month: 8, day: 23 }) });
    expect(routine(sim, 'x-1').status).toBe('blocked');
    expect(routine(sim, 'x-1').stats.blocked).toBeGreaterThan(0);
    sim = advance(sim, { kind: 'until', at: minuteOfDate({ year: 1991, month: 9, day: 4 }) });
    expect(routine(sim, 'x-1').status).toBe('active');
  });
});

describe('Planejamento diário', () => {
  it('posiciona fixas antes das flexíveis e respeita a janela da flexível', () => {
    const sim = addRoutines(makeSim(ADULT), [
      spec({ name: 'Fixa', timing: { kind: 'fixed', start: 10 * H } }),
      spec({ name: 'Flexível', timing: flexible(10 * H, 8 * H, 14 * H) }),
    ]);
    const p = plan(sim, AUG_21);
    expect(seg(p, 'x-1')).toMatchObject({ start: dayNumber(AUG_21) * 1440 + 10 * H });
    const flex = seg(p, 'x-2');
    expect(flex).toBeDefined();
    const s = (flex?.start ?? 0) - dayNumber(AUG_21) * 1440;
    expect(s).toBeGreaterThanOrEqual(8 * H);
    expect(s + 60).toBeLessThanOrEqual(14 * H);
    expect(s).not.toBe(10 * H);
  });

  it('resolve conflitos pela prioridade e pela política de cada rotina', () => {
    const at10 = { timing: { kind: 'fixed' as const, start: 10 * H } };
    const sim = addRoutines(makeSim(ADULT), [
      spec({ name: 'Importante', priority: 'high', ...at10 }),
      spec({ name: 'Pular', priority: 'low', ...at10, policies: { conflict: 'skip' } }),
      spec({ name: 'Perguntar', priority: 'low', ...at10, policies: { conflict: 'ask' } }),
      spec({ name: 'Reagendar', priority: 'low', ...at10, policies: { conflict: 'reschedule' } }),
    ]);
    const p = plan(sim, AUG_21);
    expect(seg(p, 'x-1')?.adaptation).toBe('');
    expect(p.unplaced.find((u) => u.sourceId === 'x-2')).toMatchObject({ outcome: 'missed' });
    expect(p.unplaced.find((u) => u.sourceId === 'x-3')).toMatchObject({ outcome: 'ask' });
    expect(seg(p, 'x-4')?.adaptation).toMatch(/Reagendada/);
  });

  it('encurta quando a política é encurtar e há tempo útil', () => {
    const sim = addRoutines(makeSim(ADULT), [
      spec({ name: 'Bloco', priority: 'high', timing: { kind: 'fixed', start: 10 * H }, durationMinutes: 60 }),
      spec({ name: 'Encurtável', priority: 'normal', timing: { kind: 'fixed', start: 10 * H + 30 }, durationMinutes: 60, policies: { conflict: 'shorten' } }),
    ]);
    const p = plan(sim, AUG_21);
    const short = seg(p, 'x-2');
    expect(short?.adaptation).toMatch(/Encurtada/);
    expect((short?.end ?? 0) - (short?.start ?? 0)).toBe(30);
  });

  it('multitarefa só entre atividades compatíveis: refeição durante a viagem do Expresso', () => {
    const p = plan(makeSim(), { year: 1991, month: 9, day: 1 });
    const travel = p.segments.filter((s) => s.sourceKind === 'travel');
    expect(travel.map((s) => s.end - s.start)).toEqual([60, 480]);
    const lunch = p.segments.find((s) => s.sourceId === 'basic-4');
    expect(lunch).toMatchObject({ secondary: true, productivity: SchedulingRules.secondaryProductivity });
    expect(lunch?.adaptation).toMatch(/Junto com/);
    // Nenhum tempo é criado: a refeição está DENTRO da viagem.
    const express = travel[1];
    expect((lunch?.start ?? 0) >= (express?.start ?? 0) && (lunch?.end ?? 0) <= (express?.end ?? 0)).toBe(true);
  });

  it('detecta sobrecarga e sono insuficiente no orçamento diário', () => {
    const sim = addRoutines(makeSim(ADULT), [
      spec({ name: 'Maratona', timing: { kind: 'fixed', start: 8 * H }, durationMinutes: 13 * H, priority: 'high' }),
    ]);
    const p = plan(sim, AUG_21);
    const b = dailyBudget(p, 8 * H);
    expect(b.overloaded).toBe(true);
    expect(b.warnings.join(' ')).toMatch(/Sobrecarga/);
    const calm = dailyBudget(plan(makeSim(ADULT), AUG_21), 8 * H);
    expect(calm.overloaded).toBe(false);
    expect(calm.totalMinutes).toBe(24 * H);
  });

  it('adapta por condições: substituir, reduzir, adiar', () => {
    const sim = addRoutines(makeSim(ADULT), [
      spec({ name: 'Biblioteca', requirements: ['library'], substituteActivityId: 'review', policies: { onConditionFail: 'substitute' } }),
      spec({ name: 'Reduzir', timing: { kind: 'fixed', start: 14 * H }, durationMinutes: 120, conditions: [{ kind: 'academic', phase: 'term' }], policies: { onConditionFail: 'reduce' } }),
      spec({ name: 'Adiar', timing: { kind: 'fixed', start: 16 * H }, requirements: ['library'], policies: { onConditionFail: 'postpone' } }),
    ]);
    const p = plan(sim, AUG_21);
    expect(seg(p, 'x-1')).toMatchObject({ activityId: 'review' });
    expect(seg(p, 'x-1')?.adaptation).toMatch(/Substituída por revisão/);
    const reduced = seg(p, 'x-2');
    expect((reduced?.end ?? 0) - (reduced?.start ?? 0)).toBe(60);
    expect(reduced).toMatchObject({ intensity: 'light' });
    expect(p.unplaced.find((u) => u.sourceId === 'x-3')).toMatchObject({ outcome: 'rescheduled' });
  });

  it('ocorrência adiada vira recuperação no dia seguinte (sem ultrapassar uma ocorrência)', () => {
    let sim = addRoutines(makeSim(ADULT), [spec({ name: 'Adiável', priority: 'low', timing: { kind: 'fixed', start: 10 * H }, policies: { conflict: 'reschedule' } }), spec({ name: 'Ocupa', priority: 'high', timing: { kind: 'fixed', start: 0 }, durationMinutes: 16 * H })]);
    // Dia 21 inteiro ocupado: "Adiável" não cabe → reagendada (backlog); no dia 22 a "Ocupa" é pausada.
    sim = advance(sim, { kind: 'until', at: minuteOfDate({ year: 1991, month: 8, day: 22 }) });
    sim = withTime(sim, tcmd(sim.time, { type: 'set-routine-status', routineId: 'x-2', status: 'paused' }).time);
    const r = routine(sim, 'x-1');
    expect(r.backlogMinutes).toBeLessThanOrEqual(60);
    sim = advance(sim, { kind: 'until', at: minuteOfDate({ year: 1991, month: 8, day: 23 }) });
    expect(routine(sim, 'x-1').backlogMinutes).toBe(0);
  });

  it('adapta treinos à fadiga (intensidade reduzida ou descanso), de forma transparente', () => {
    const base = addRoutines(makeSim(ADULT), [spec({ name: 'Treino', activityId: 'physical-training', category: 'physical', intensity: 'intense' })]);
    const tired = (f: number): TimeSim => ({ ...base, char: { ...base.char, mechanics: { ...base.char.mechanics, vitals: { ...base.char.mechanics.vitals, fatigue: { physical: f * 100, mental: 0, magical: 0 } } } } });
    expect(seg(plan(tired(65), AUG_21), 'x-1')).toMatchObject({ intensity: 'moderate' });
    expect(seg(plan(tired(90), AUG_21), 'x-1')).toMatchObject({ activityId: 'rest' });
    expect(seg(plan(tired(90), AUG_21), 'x-1')?.adaptation).toMatch(/Descanso no lugar do treino/);
  });

  it('"quando houver tempo livre" só ocupa lacunas e nunca conta como perdida', () => {
    const sim = addRoutines(makeSim(ADULT), [
      spec({ name: 'Ocupa', priority: 'high', timing: { kind: 'fixed', start: 0 }, durationMinutes: 16 * H }),
      spec({ name: 'Leitura livre', activityId: 'leisure-reading', recurrence: { ...daily, pattern: { kind: 'when-free' } }, durationMinutes: 600 }),
    ]);
    const p = plan(sim, AUG_21);
    expect(p.unplaced.find((u) => u.sourceId === 'x-2')).toMatchObject({ outcome: 'not-today' });
  });

  it('o mesmo plano é produzido para as mesmas entradas (determinismo)', () => {
    const sim = makeSim({ template: 'balanced-student' });
    expect(plan(sim, { year: 1991, month: 9, day: 3 })).toEqual(plan(sim, { year: 1991, month: 9, day: 3 }));
  });
});

describe('Projetos — sem progresso falso', () => {
  const project = (name: string, stages: Array<{ label: string; requiredMinutes: number | null }>, extra: Record<string, unknown> = {}) => ({
    type: 'create-project', characterId: HERO, project: { name, description: '', category: 'magical-research', objective: '', priority: 'normal', stages, ...extra },
  });

  it('acumula tempo real; estágio sem exigência mensurável nunca conclui sozinho', () => {
    let sim = addRoutines(makeSim(ADULT), [spec({ name: 'Pesquisa', activityId: 'concentration', durationMinutes: 120 })]);
    let out = tcmd(sim.time, project('Teoria', [{ label: 'Hipótese', requiredMinutes: null }]));
    const pid = (out.result as { id: string }).id;
    out = tcmd(out.time, { type: 'link-project', routineId: 'x-1', projectId: pid, linked: true });
    sim = advance(withTime(sim, out.time), { kind: 'duration', amount: 2, unit: 'week' });
    const p = sim.time.projects.find((x) => x.id === pid);
    expect(p?.investedMinutes).toBe(14 * 120);
    expect(p?.stages[0]).toMatchObject({ done: false, investedMinutes: 14 * 120 });
    expect(p?.status).toBe('active');
  });

  it('conclui estágios mensuráveis exatamente quando o tempo exigido é investido', () => {
    let sim = addRoutines(makeSim(ADULT), [spec({ name: 'Projeto', activityId: 'concentration', durationMinutes: 60 })]);
    let out = tcmd(sim.time, project('Poção', [{ label: 'Base', requiredMinutes: 180 }, { label: 'Refino', requiredMinutes: 120 }]));
    const pid = (out.result as { id: string }).id;
    out = tcmd(out.time, { type: 'link-project', routineId: 'x-1', projectId: pid, linked: true });
    sim = withTime(sim, out.time);
    sim = advance(sim, { kind: 'until', at: toWorldMinute({ year: 1991, month: 8, day: 23, hour: 23, minute: 0 }) });
    let p = sim.time.projects.find((x) => x.id === pid);
    expect(p?.stages.map((s) => s.done)).toEqual([true, false]);
    sim = advance(sim, { kind: 'duration', amount: 1, unit: 'week' });
    p = sim.time.projects.find((x) => x.id === pid);
    expect(p?.status).toBe('completed');
    expect(p?.history.some((h) => h.text === 'Estágio concluído: Refino')).toBe(true);
  });

  it('dependência não concluída bloqueia o projeto (nenhum minuto vira progresso) até liberar', () => {
    let sim = addRoutines(makeSim(ADULT), [spec({ name: 'A', activityId: 'concentration', durationMinutes: 60 }), spec({ name: 'B', activityId: 'concentration', timing: { kind: 'fixed', start: 15 * H }, durationMinutes: 60 })]);
    let out = tcmd(sim.time, project('Fundação', [{ label: 'Única', requiredMinutes: 240 }]));
    const a = (out.result as { id: string }).id;
    out = tcmd(out.time, project('Torre', [{ label: 'Única', requiredMinutes: 600 }], { dependencies: [a] }));
    const b = (out.result as { id: string }).id;
    out = tcmd(out.time, { type: 'link-project', routineId: 'x-1', projectId: a, linked: true });
    out = tcmd(out.time, { type: 'link-project', routineId: 'x-2', projectId: b, linked: true });
    sim = advance(withTime(sim, out.time), { kind: 'until', at: minuteOfDate({ year: 1991, month: 8, day: 22 }) });
    expect(sim.time.projects.find((x) => x.id === b)).toMatchObject({ status: 'blocked', investedMinutes: 0 });
    sim = advance(sim, { kind: 'duration', amount: 1, unit: 'week' });
    expect(sim.time.projects.find((x) => x.id === a)?.status).toBe('completed');
    const tower = sim.time.projects.find((x) => x.id === b);
    expect(tower?.status).toBe('active');
    expect(tower?.investedMinutes).toBeGreaterThan(0);
  });

  it('divide o esforço entre projetos vinculados sem duplicar tempo', () => {
    let sim = addRoutines(makeSim(ADULT), [spec({ name: 'Oficina', activityId: 'concentration', durationMinutes: 90 })]);
    let out = tcmd(sim.time, project('P1', []));
    const p1 = (out.result as { id: string }).id;
    out = tcmd(out.time, project('P2', []));
    const p2 = (out.result as { id: string }).id;
    out = tcmd(out.time, { type: 'link-project', routineId: 'x-1', projectId: p1, linked: true });
    out = tcmd(out.time, { type: 'link-project', routineId: 'x-1', projectId: p2, linked: true });
    sim = advance(withTime(sim, out.time), { kind: 'duration', amount: 3, unit: 'day' });
    const total = sim.time.projects.reduce((s, p) => s + p.investedMinutes, 0);
    expect(total).toBe(3 * 90);
    expect(Math.abs((sim.time.projects[0]?.investedMinutes ?? 0) - (sim.time.projects[1]?.investedMinutes ?? 0))).toBeLessThanOrEqual(3);
  });

  it('projeto pausado ou abandonado não recebe esforço; encerrado não muda de estado', () => {
    let sim = addRoutines(makeSim(ADULT), [spec({ name: 'Oficina', activityId: 'concentration' })]);
    let out = tcmd(sim.time, project('Parado', []));
    const pid = (out.result as { id: string }).id;
    out = tcmd(out.time, { type: 'link-project', routineId: 'x-1', projectId: pid, linked: true });
    out = tcmd(out.time, { type: 'set-project-status', projectId: pid, status: 'abandoned', reason: 'Sem tempo' });
    sim = advance(withTime(sim, out.time), { kind: 'duration', amount: 3, unit: 'day' });
    expect(sim.time.projects[0]).toMatchObject({ status: 'abandoned', investedMinutes: 0 });
    expect(executeTimeCommand(sim.time, { type: 'set-project-status', operationId: opId(), projectId: pid, status: 'active' }).ok).toBe(false);
  });
});

describe('Modelos, plano multidisciplinar e treinamento progressivo', () => {
  it('aplica modelos criando rotinas comuns e editáveis', () => {
    for (const tpl of ROUTINE_TEMPLATES) {
      const out = executeTimeCommand(makeSim().time, { type: 'apply-template', operationId: opId(), characterId: HERO, templateId: tpl.id }, 'player');
      expect(out.ok).toBe(true);
      if (out.ok) expect(out.time.routines.length).toBe(6 + tpl.routines.length);
    }
    expect(executeTimeCommand(makeSim().time, { type: 'apply-template', operationId: opId(), characterId: HERO, templateId: 'inexistente' }).ok).toBe(false);
  });

  it('distribui o plano multidisciplinar em dias diferentes, dentro dos limites das atividades', () => {
    const specs = multidisciplinaryPlan([
      { activityId: 'theory-study', hoursPerWeek: 6 },
      { activityId: 'channeling', hoursPerWeek: 3 },
      { activityId: 'physical-training', hoursPerWeek: 3 },
      { activityId: 'inexistente', hoursPerWeek: 5 },
    ]);
    expect(specs).toHaveLength(3);
    for (const s of specs) {
      expect(s.recurrence.pattern.kind).toBe('weekdays');
      expect(s.durationMinutes).toBeGreaterThanOrEqual(20);
    }
    expect(new Set(specs.map((s) => (s.timing.kind === 'flexible' ? s.timing.preferredStart : 0))).size).toBe(3);
  });

  it('encadeia as fases do treinamento progressivo sem sobreposição', () => {
    const start = minuteOfDate({ year: 1991, month: 9, day: 2 });
    const phases = progressiveTraining(spec({ name: 'Voo', activityId: 'flight-practice' }), start, 4);
    expect(phases.map((p) => p.intensity)).toEqual(['light', 'moderate', 'intense']);
    expect(phases[0]?.endAt).toBe(phases[1]?.startAt);
    expect(phases[1]?.endAt).toBe(phases[2]?.startAt);
    expect(phases[2]?.endAt).toBeNull();
  });
});

describe('Comandos temporais: validação, idempotência, IA e textos como dados', () => {
  it('recusa operação repetida e entradas inválidas', () => {
    const t = makeSim().time;
    const cmd = { type: 'create-routine', operationId: 'dup-1', characterId: HERO, routine: { ...spec(), description: '' } };
    const first = executeTimeCommand(t, cmd);
    expect(first.ok).toBe(true);
    if (first.ok) expect(executeTimeCommand(first.time, cmd)).toMatchObject({ ok: false, code: 'duplicate-operation' });
    expect(executeTimeCommand(t, { ...cmd, operationId: 'x-2', routine: { ...cmd.routine, timing: flexible(9 * H, 10 * H, 9 * H) } }).ok).toBe(false);
    expect(executeTimeCommand(t, { ...cmd, operationId: 'x-3', routine: { ...cmd.routine, activityId: 'inexistente' } }).ok).toBe(false);
    expect(executeTimeCommand(t, { ...cmd, operationId: 'x-4', routine: { ...cmd.routine, durationMinutes: 0 } }).ok).toBe(false);
    expect(executeTimeCommand(t, { type: 'set-profile', operationId: 'x-5', characterId: HERO, patch: { transports: ['apparition'] } })).toMatchObject({ ok: false, code: 'transport-unavailable' });
  });

  it('a IA só consulta, propõe compromissos (sempre com confirmação) e programa acontecimentos não críticos', () => {
    const t = makeSim().time;
    expect(executeTimeCommand(t, { type: 'create-routine', operationId: opId(), characterId: HERO, routine: { ...spec(), description: '' } }, 'ai')).toMatchObject({ ok: false, code: 'forbidden-for-ai' });
    expect(executeTimeCommand(t, { type: 'set-automation', operationId: opId(), automation: t.automation }, 'ai')).toMatchObject({ ok: false, code: 'forbidden-for-ai' });
    const appt = executeTimeCommand(t, {
      type: 'create-appointment', operationId: opId(), characterId: HERO,
      appointment: { title: 'Encontro proposto', category: 'meeting', activityId: 'conversation', start: t.clock.now + 600, durationMinutes: 60, locationId: null, priority: 'normal', fixed: true, secondary: false, execution: 'auto', interruption: 'relevant', intensity: 'light' },
    }, 'ai');
    expect(appt.ok).toBe(true);
    if (appt.ok) expect(appt.time.appointments.at(-1)).toMatchObject({ execution: 'ask', origin: 'ai', status: 'planned' });
    const ev = (relevance: string, effect: Record<string, unknown> = { kind: 'none' }) => ({ type: 'schedule-event', operationId: opId(), event: { kind: 'personal', title: 'Algo', at: t.clock.now + 60, relevance, effect } });
    expect(executeTimeCommand(t, ev('critical'), 'ai')).toMatchObject({ ok: false, code: 'forbidden-for-ai' });
    expect(executeTimeCommand(t, ev('relevant', { kind: 'set-flags', flags: { mundo: true } }), 'ai')).toMatchObject({ ok: false, code: 'forbidden-for-ai' });
    expect(executeTimeCommand(t, ev('relevant'), 'ai').ok).toBe(true);
  });

  it('textos do jogador são guardados como dados, nunca interpretados', () => {
    const evil = '<img src=x onerror="alert(1)"> {{constructor}} ${process.exit()}';
    const out = tcmd(makeSim().time, { type: 'create-routine', characterId: HERO, routine: { ...spec(), name: evil.slice(0, 80), description: evil } });
    expect(out.time.routines.at(-1)).toMatchObject({ name: evil.slice(0, 80), description: evil });
  });

  it('recusa alterações de agenda durante um avanço em andamento', () => {
    const t = makeSim().time;
    const running = { ...t, advance: { id: 'a1', request: { operationId: 'a1', target: { kind: 'tomorrow' as const }, policy: 'balanced' as const, stopOn: [], keepRoutines: true, report: 'summary' as const }, startedAt: t.clock.now, target: t.clock.now + 1440, processedUntil: t.clock.now, status: 'running' as const, interruption: null, blocksConfirmed: 0, reportId: 'r1' } };
    expect(executeTimeCommand(running, { type: 'create-routine', operationId: opId(), characterId: HERO, routine: { ...spec(), description: '' } })).toMatchObject({ ok: false, code: 'advance-running' });
    expect(executeTimeCommand(running, { type: 'query-time', topic: 'now' }).ok).toBe(true);
  });
});

describe('Histórico resumido da rotina (§68, §78)', () => {
  it('registra mudanças de estado do jogador e edições, mantendo só as linhas mais recentes', () => {
    const sim = addRoutines(makeSim(ADULT), [spec({ name: 'Estudo' })]);
    let t = tcmd(sim.time, { type: 'set-routine-status', routineId: 'x-1', status: 'paused', reason: 'Viagem' }).time;
    t = tcmd(t, { type: 'set-routine-status', routineId: 'x-1', status: 'active' }).time;
    t = tcmd(t, { type: 'update-routine', routineId: 'x-1', patch: { durationMinutes: 90 } }).time;
    const texts = t.routines.find((r) => r.id === 'x-1')?.notes.map((n) => n.text) ?? [];
    expect(texts).toEqual(['Pausada pelo jogador: Viagem', 'Retomada pelo jogador', 'Configuração alterada pelo jogador (histórico anterior preservado)']);
    for (let i = 0; i < RoutineRules.maxNotes + 5; i++) t = tcmd(t, { type: 'update-routine', routineId: 'x-1', patch: { durationMinutes: 60 + i } }).time;
    expect(t.routines.find((r) => r.id === 'x-1')?.notes).toHaveLength(RoutineRules.maxNotes);
  });

  it('suspensão pelo motor guarda motivo e data; a retomada automática também fica registrada', () => {
    // Estudante em casa até 1º/set; a rotina só pode acontecer em Hogwarts.
    let sim = addRoutines(makeSim(), [spec({ name: 'Prática no castelo', conditions: [{ kind: 'location', locationIds: ['hogwarts'] }], policies: { onConditionFail: 'suspend' } })]);
    sim = advance(sim, { kind: 'until', at: minuteOfDate({ year: 1991, month: 9, day: 3 }) });
    const r = routine(sim, 'x-1');
    expect(r.status).toBe('active');
    const texts = r.notes.map((n) => n.text);
    expect(texts.some((x) => x.startsWith('Suspensa pelo motor: Fora do local exigido'))).toBe(true);
    expect(texts.some((x) => x.startsWith('Retomada automaticamente'))).toBe(true);
    const suspendedAt = r.notes.find((n) => n.text.startsWith('Suspensa'))?.at ?? 0;
    expect(suspendedAt).toBeGreaterThan(0);
  });
});
