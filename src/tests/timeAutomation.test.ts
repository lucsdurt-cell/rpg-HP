/**
 * Etapa 4 — Automação por campanha (§84): cada opção tem efeito real no planejador e no avanço,
 * ligada × desligada. Desligar nunca muda regras; só deixa a decisão para o jogador.
 */
import { describe, expect, it } from 'vitest';
import { ATTRIBUTE_IDS } from '@/types/creationEnums';
import { FIXED_SCALE } from '@/data/rules/mechanicsRules';
import { AutomationRules, NeedsRules } from '@/data/rules/timeRules';
import { AUTOMATION_OFF_REASON, planDay } from '@/engine/scheduler/planner';
import { profileOf, runAdvance, type TimeSim } from '@/engine/time/advance';
import { dayNumber, minuteOfDate, type WorldDate } from '@/engine/time/calendar';
import { automationView } from '@/engine/time/presentation/advanceView';
import { dayAgendaView } from '@/engine/time/presentation/agendaView';
import type { AutomationSettings } from '@/services/validation/timeSchemas';
import { addRoutines, advance, BIRTH_ADULT, flexible, HERO, makeSim, req, spec, tcmd, withTime } from './timeHelpers';

const H = 60;
const ADULT = { birthDate: BIRTH_ADULT, school: false } as const;
const AUG_21: WorldDate = { year: 1991, month: 8, day: 21 };
const SEP_3: WorldDate = { year: 1991, month: 9, day: 3 }; // terça-feira, período letivo em Hogwarts
const A = ATTRIBUTE_IDS[0];

const withAuto = (sim: TimeSim, patch: Partial<AutomationSettings>): TimeSim =>
  withTime(sim, tcmd(sim.time, { type: 'set-automation', automation: { ...sim.time.automation, ...patch } }).time);

const plan = (sim: TimeSim, d: WorldDate, keepRoutines = true) => {
  const day = dayNumber(d);
  return planDay({ state: sim.time, profile: profileOf(sim.time, HERO), ch: sim.tc, mech: sim.char, dayIndex: day, from: day * 1440, busyUntil: 0, executed: new Set(), keepRoutines });
};
type Plan = ReturnType<typeof plan>;
const seg = (p: Plan, sourceId: string) => p.segments.find((s) => s.sourceId === sourceId);
const unplacedOf = (p: Plan, sourceId: string) => p.unplaced.find((u) => u.sourceId === sourceId);
const routineStats = (sim: TimeSim, id: string) => sim.time.routines.find((r) => r.id === id)?.stats;

const tired = (sim: TimeSim, f: number): TimeSim => ({
  ...sim,
  char: { ...sim.char, mechanics: { ...sim.char.mechanics, vitals: { ...sim.char.mechanics.vitals, fatigue: { physical: f * 100, mental: 0, magical: 0 } } } },
});
const withPending = (sim: TimeSim, points: number): TimeSim => ({
  ...sim,
  char: { ...sim.char, mechanics: { ...sim.char.mechanics, attributes: { ...sim.char.mechanics.attributes, [A]: { ...sim.char.mechanics.attributes[A], pending: Math.round(points * FIXED_SCALE) } } } },
});

describe('Automação — padrões e interface', () => {
  it('nova campanha: tudo ligado, exceto a revisão automática (opcional)', () => {
    expect(makeSim().time.automation).toMatchObject({
      runRoutines: true, rescheduleFlexible: true, prioritizeRest: true, adjustIntensity: true, consolidate: false, attendClassesAutomatically: true,
    });
  });

  it('cada opção exibida tem rótulo e descrição do efeito real', () => {
    const v = automationView(makeSim());
    expect(v.toggles.map((t) => t.key).sort()).toEqual(['adjustIntensity', 'attendClassesAutomatically', 'consolidate', 'prioritizeRest', 'rescheduleFlexible', 'runRoutines']);
    for (const t of v.toggles) expect(t.description.length).toBeGreaterThan(40);
  });
});

describe('Executar rotinas automaticamente', () => {
  it('desligada: rotinas não acontecem nem contam como perdidas; necessidades básicas continuam', () => {
    const on = addRoutines(makeSim(ADULT), [spec({ name: 'Estudo' })]);
    expect(seg(plan(on, AUG_21), 'x-1')).toBeDefined();

    const off = withAuto(on, { runRoutines: false });
    const p = plan(off, AUG_21);
    expect(seg(p, 'x-1')).toBeUndefined();
    expect(unplacedOf(p, 'x-1')).toMatchObject({ outcome: 'not-today', reason: AUTOMATION_OFF_REASON.routines });
    expect(p.segments.some((s) => s.sourceKind === 'need' && s.activityId === 'sleep')).toBe(true);
    expect(p.segments.some((s) => s.sourceKind === 'need' && s.activityId === 'meal')).toBe(true);

    const after = advance(off, { kind: 'duration', amount: 3, unit: 'day' });
    expect(routineStats(after, 'x-1')).toMatchObject({ done: 0, missed: 0, planned: 0 });

    // A agenda mostra o motivo (nada some sem explicação).
    const view = dayAgendaView(off, dayNumber(AUG_21));
    expect(view.unplaced.find((u) => u.reason === AUTOMATION_OFF_REASON.routines)).toBeDefined();
  });

  it('a opção "manter rotinas" de um avanço tem motivo próprio e não altera a campanha', () => {
    const sim = addRoutines(makeSim(ADULT), [spec({ name: 'Estudo' })]);
    expect(unplacedOf(plan(sim, AUG_21, false), 'x-1')?.reason).toBe(AUTOMATION_OFF_REASON.routinesThisAdvance);
    expect(sim.time.automation.runRoutines).toBe(true);
  });

  it('o plano em cache respeita a opção do avanço: depois de um avanço sem rotinas, o seguinte replaneja o dia', () => {
    let sim = addRoutines(makeSim(ADULT), [spec({ name: 'Estudo da tarde', timing: { kind: 'fixed', start: 15 * H } })]);
    sim = advance(sim, { kind: 'until', at: minuteOfDate(AUG_21) + 12 * H }, { keepRoutines: false });
    expect(sim.time.dayPlan?.keepRoutines).toBe(false);
    expect(routineStats(sim, 'x-1')?.done).toBe(0);
    sim = advance(sim, { kind: 'until', at: minuteOfDate(AUG_21) + 18 * H });
    expect(routineStats(sim, 'x-1')?.done).toBe(1);
  });
});

describe('Reagendar atividades flexíveis', () => {
  const blocker = spec({ name: 'Ocupa a manhã', priority: 'high', timing: { kind: 'fixed', start: 9 * H }, durationMinutes: 3 * H });
  const flex = spec({ name: 'Flexível', timing: flexible(10 * H, 8 * H, 20 * H, 30), durationMinutes: 60 });
  const fixedReschedule = spec({ name: 'Fixa reagendável', priority: 'low', timing: { kind: 'fixed', start: 10 * H }, durationMinutes: 60, policies: { conflict: 'reschedule' } });
  const at10 = dayNumber(AUG_21) * 1440 + 10 * H;

  it('ligada: conflitos movem a flexível e a fixa com política "reagendar"', () => {
    const p = plan(addRoutines(makeSim(ADULT), [blocker, flex, fixedReschedule]), AUG_21);
    expect(seg(p, 'x-2')).toBeDefined();
    expect(seg(p, 'x-2')?.start).not.toBe(at10);
    expect(seg(p, 'x-3')).toBeDefined();
    expect(seg(p, 'x-3')?.start).not.toBe(at10);
  });

  it('desligada: nada muda de lugar; sem espaço no próprio horário, a ocorrência é perdida (sem adiamento)', () => {
    const on = addRoutines(makeSim(ADULT), [blocker, flex, fixedReschedule]);
    const off = withAuto(on, { rescheduleFlexible: false });
    const p = plan(off, AUG_21);
    expect(seg(p, 'x-2')).toBeUndefined();
    expect(unplacedOf(p, 'x-2')).toMatchObject({ outcome: 'missed' });
    expect(unplacedOf(p, 'x-2')?.reason).toContain(AUTOMATION_OFF_REASON.reschedule);
    expect(unplacedOf(p, 'x-3')).toMatchObject({ outcome: 'missed' });
    expect(unplacedOf(p, 'x-3')?.reason).toContain(AUTOMATION_OFF_REASON.reschedule);
    // Necessidades básicas continuam se ajustando.
    const needs = (x: Plan) => x.segments.filter((s) => s.sourceKind === 'need').length;
    expect(needs(p)).toBe(needs(plan(on, AUG_21)));

    const after = advance(off, { kind: 'duration', amount: 2, unit: 'day' });
    expect(after.time.routines.find((r) => r.id === 'x-3')?.backlogMinutes).toBe(0);
    expect(routineStats(after, 'x-3')?.rescheduled).toBe(0);
    expect(routineStats(after, 'x-3')?.missed).toBeGreaterThan(0);
  });

  it('desligada e sem conflito: a flexível acontece exatamente no horário preferido', () => {
    const sim = withAuto(addRoutines(makeSim(ADULT), [flex]), { rescheduleFlexible: false });
    expect(seg(plan(sim, AUG_21), 'x-1')?.start).toBe(at10);
  });
});

describe('Priorizar descanso e Ajustar intensidade', () => {
  const base = () => addRoutines(makeSim(ADULT), [spec({ name: 'Treino', activityId: 'physical-training', category: 'physical', intensity: 'intense' })]);

  it('controlam separadamente as adaptações por fadiga', () => {
    expect(seg(plan(tired(base(), 90), AUG_21), 'x-1')).toMatchObject({ activityId: 'rest' });
    expect(seg(plan(tired(withAuto(base(), { prioritizeRest: false }), 90), AUG_21), 'x-1')).toMatchObject({ activityId: 'physical-training', intensity: 'moderate' });
    expect(seg(plan(tired(withAuto(base(), { adjustIntensity: false }), 65), AUG_21), 'x-1')).toMatchObject({ intensity: 'intense', adaptation: '' });
    // Ambas desligadas: o treino acontece como planejado (a fadiga continua valendo no motor).
    expect(seg(plan(tired(withAuto(base(), { prioritizeRest: false, adjustIntensity: false }), 90), AUG_21), 'x-1')).toMatchObject({
      activityId: 'physical-training', intensity: 'intense', adaptation: '',
    });
  });

  it('"priorizar descanso" também controla o sono de recuperação da dívida de sono', () => {
    const indebted = (sim: TimeSim): TimeSim => withTime(sim, { ...sim.time, profiles: sim.time.profiles.map((p) => ({ ...p, sleepDebtMinutes: 5 * H })) });
    const sleepOf = (sim: TimeSim) => plan(sim, AUG_21).segments.find((s) => s.sourceKind === 'need' && s.activityId === 'sleep');
    const on = sleepOf(indebted(makeSim(ADULT)));
    const off = sleepOf(indebted(withAuto(makeSim(ADULT), { prioritizeRest: false })));
    if (!on || !off) throw new Error('sono ausente do plano');
    expect(on.end - on.start - (off.end - off.start)).toBe(NeedsRules.sleepDebt.recoveryExtraHoursPerNight * H);
    expect(on.end).toBe(off.end); // o horário de despertar não muda
    expect(on.adaptation).toMatch(/Sono de recuperação/);
    expect(off.adaptation).toBe('');
  });
});

describe('Consolidar conhecimentos (revisão automática)', () => {
  const R = AutomationRules.autoReview;
  const autoSegs = (p: Plan) => p.segments.filter((s) => s.sourceKind === 'automation');

  it('desligada (padrão) ou sem esforço pendente: nenhuma revisão automática', () => {
    expect(autoSegs(plan(withPending(makeSim(ADULT), 5), AUG_21))).toHaveLength(0);
    expect(autoSegs(plan(withPending(withAuto(makeSim(ADULT), { consolidate: true }), 0), AUG_21))).toHaveLength(0);
  });

  it('ligada: uma revisão de 30 min na primeira lacuna da janela, sem sobrepor nada', () => {
    const p = plan(withPending(withAuto(makeSim(ADULT), { consolidate: true }), 5), AUG_21);
    const reviews = autoSegs(p);
    expect(reviews).toHaveLength(1);
    const r = reviews[0];
    if (!r) throw new Error('revisão ausente');
    const dayStart = dayNumber(AUG_21) * 1440;
    expect(r).toMatchObject({ activityId: 'review', key: `c:${dayNumber(AUG_21)}` });
    expect(r.end - r.start).toBe(R.minutes);
    expect(r.start).toBeGreaterThanOrEqual(dayStart + R.windowStartMinute);
    expect(r.end).toBeLessThanOrEqual(dayStart + R.windowEndMinute);
    for (const s of p.segments) if (s !== r && !s.secondary && s.sourceKind !== 'free') expect(s.end <= r.start || s.start >= r.end).toBe(true);
    // A agenda identifica a origem.
    const item = dayAgendaView(withPending(withAuto(makeSim(ADULT), { consolidate: true }), 5), dayNumber(AUG_21)).items.find((i) => i.kind === 'automation');
    expect(item?.title).toBe('Revisão automática');
  });

  it('efeito real no avanço: mais esforço consolidado e horas de estudo registradas', () => {
    const start = withPending(makeSim(ADULT), 5);
    const off = advance(start, { kind: 'duration', amount: 1, unit: 'day' });
    const on = advance(withAuto(start, { consolidate: true }), { kind: 'duration', amount: 1, unit: 'day' });
    expect(on.char.mechanics.attributes[A].pending).toBeLessThan(off.char.mechanics.attributes[A].pending);
    expect(on.char.mechanics.attributes[A].units).toBeGreaterThan(off.char.mechanics.attributes[A].units);
    const study = (sim: TimeSim) => sim.time.reports.at(-1)?.minutesByBucket.study ?? 0;
    expect(study(on) - study(off)).toBe(R.minutes);
  });
});

describe('Ir às aulas automaticamente', () => {
  const classRoutine = spec({ name: 'Aula de Feitiços', activityId: 'class', category: 'class', timing: { kind: 'fixed', start: 14 * H }, durationMinutes: 90 });

  it('ligada: a rotina de aula acontece; desligada: aguarda o jogador e, sem confirmação, conta como perdida', () => {
    const on = addRoutines(makeSim(), [classRoutine]);
    expect(seg(plan(on, SEP_3), 'x-1')).toMatchObject({ activityId: 'class' });
    const off = withAuto(on, { attendClassesAutomatically: false });
    const p = plan(off, SEP_3);
    expect(seg(p, 'x-1')).toBeUndefined();
    expect(unplacedOf(p, 'x-1')).toMatchObject({ outcome: 'ask', reason: AUTOMATION_OFF_REASON.classes });
  });

  it('desligada: o avanço para no início de um compromisso de aula; confirmado, ele acontece', () => {
    const at = minuteOfDate(SEP_3) + 10 * H;
    const off = withAuto(makeSim(), { attendClassesAutomatically: false });
    const created = tcmd(off.time, {
      type: 'create-appointment', characterId: HERO,
      appointment: { title: 'Aula extra', category: 'class', activityId: 'class', start: at, durationMinutes: 60, locationId: null, priority: 'normal', fixed: true, secondary: false, execution: 'auto', interruption: 'routine', intensity: 'light' },
    });
    const id = (created.result as { appointment: { id: string } }).appointment.id;
    const r = runAdvance(withTime(off, created.time), req({ kind: 'until', at: at + 4 * H }));
    if (!r.ok) throw new Error(r.message);
    expect(r.sim.time.advance?.status).toBe('interrupted');
    expect(r.sim.time.clock.now).toBe(at);
    expect(r.sim.time.advance?.interruption?.reason).toMatch(/aguarda confirmação/);

    const confirmed = withTime(r.sim, tcmd(r.sim.time, { type: 'set-appointment-status', appointmentId: id, status: 'confirmed' }).time);
    const done = advance(confirmed, { kind: 'until', at: at + 4 * H });
    expect(done.time.appointments.find((a) => a.id === id)?.status).toBe('done');
  });

  it('ligada: o mesmo compromisso de aula acontece sem parar o avanço', () => {
    const at = minuteOfDate(SEP_3) + 10 * H;
    const sim = makeSim();
    const created = tcmd(sim.time, {
      type: 'create-appointment', characterId: HERO,
      appointment: { title: 'Aula extra', category: 'class', activityId: 'class', start: at, durationMinutes: 60, locationId: null, priority: 'normal', fixed: true, secondary: false, execution: 'auto', interruption: 'routine', intensity: 'light' },
    });
    const id = (created.result as { appointment: { id: string } }).appointment.id;
    const done = advance(withTime(sim, created.time), { kind: 'until', at: at + 4 * H });
    expect(done.time.advance?.status).toBe('completed');
    expect(done.time.appointments.find((a) => a.id === id)?.status).toBe('done');
  });
});
