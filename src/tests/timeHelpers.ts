/** Utilitários compartilhados pelos testes do sistema temporal (etapa 4). Somente personagens fictícios. */
import { buildTestCharacter, type TestCharacterSpec } from '@/engine/mechanics/factory';
import { createInitialTimeState } from '@/engine/time/initialState';
import { profileOf, runAdvance, type TimeSim } from '@/engine/time/advance';
import { executeTimeCommand, type TimeCommandSource } from '@/engine/time/commands';
import { dayContext, type DayContext } from '@/engine/time/context';
import { dayNumber, type WorldDate } from '@/engine/time/calendar';
import { buildRoutine, type RoutineSpec } from '@/engine/time/routines';
import { findTemplate } from '@/data/time/routineTemplates';
import type { TimeAdvanceRequest, TimeState } from '@/services/validation/timeSchemas';
import { applyPreset, createDefaultDraft } from '@/engine/creation/defaults';
import { buildCampaign } from '@/engine/creation/buildCampaign';

export const HERO = 'hero';
export const START: WorldDate = { year: 1991, month: 8, day: 20 };
/** 11 anos em 1º/set/1991 → 1º ano escolar em 1991–92. */
export const BIRTH_STUDENT: WorldDate = { year: 1980, month: 3, day: 1 };
/** Adulto (fora da idade escolar). */
export const BIRTH_ADULT: WorldDate = { year: 1960, month: 5, day: 10 };

let n = 0;
export const opId = (p = 'op') => `${p}-${++n}`;

export interface SimOptions {
  birthDate?: WorldDate | null;
  start?: WorldDate;
  template?: string;
  /** false = sem escola (sem calendário acadêmico nem viagens para Hogwarts). */
  school?: boolean;
  character?: Partial<TestCharacterSpec>;
}

export function makeSim(o: SimOptions = {}): TimeSim {
  let time = createInitialTimeState({ characterId: HERO, regionId: 'gb', startDate: o.start ?? START });
  if (o.school === false) time = { ...time, profiles: time.profiles.map((p) => ({ ...p, schoolId: null, termLocationId: null })) };
  if (o.template) {
    const t = findTemplate(o.template);
    if (!t) throw new Error(`Modelo inexistente: ${o.template}`);
    time = { ...time, routines: [...time.routines, ...t.routines.map((s, i) => buildRoutine(`t-${i}`, HERO, s, time.clock.now))] };
  }
  return {
    time,
    char: buildTestCharacter({ id: HERO, name: 'Herói de teste', ...o.character }),
    tc: { id: HERO, birthDate: o.birthDate === undefined ? BIRTH_STUDENT : o.birthDate, regionId: 'gb' },
  };
}

/** Executa um comando temporal e falha o teste se for recusado. */
export function tcmd(t: TimeState, command: Record<string, unknown>, source: TimeCommandSource = 'test'): { time: TimeState; result: unknown } {
  const r = executeTimeCommand(t, { operationId: opId(String(command.type)), ...command }, source);
  if (!r.ok) throw new Error(`${r.code}: ${r.message}`);
  return { time: r.time, result: r.result };
}

export const withTime = (sim: TimeSim, time: TimeState): TimeSim => ({ ...sim, time });

export const req = (target: TimeAdvanceRequest['target'], o: Partial<TimeAdvanceRequest> = {}): TimeAdvanceRequest => ({
  operationId: opId('adv'), target, policy: 'accelerated', stopOn: [], keepRoutines: true, report: 'summary', ...o,
});

/** Avança até o fim (ou até a primeira interrupção) e falha o teste se houver erro. */
export function advance(sim: TimeSim, target: TimeAdvanceRequest['target'], o: Partial<TimeAdvanceRequest> = {}): TimeSim {
  const r = runAdvance(sim, req(target, o));
  if (!r.ok) throw new Error(r.message);
  return r.sim;
}

export const ctxOn = (sim: TimeSim, d: WorldDate): DayContext => dayContext(sim.time, profileOf(sim.time, sim.tc.id), sim.tc, dayNumber(d));

export const daily = { pattern: { kind: 'daily' as const }, academic: 'any' as const, seasons: [] };

export const flexible = (preferredStart: number, windowStart: number, windowEnd: number, minUsefulMinutes = 30, divisible = false) =>
  ({ kind: 'flexible' as const, preferredStart, windowStart, windowEnd, minUsefulMinutes, divisible });

/** Especificação mínima de rotina (sobrescrevível). */
export const spec = (o: Partial<RoutineSpec> = {}): RoutineSpec => ({
  name: 'Rotina de teste', category: 'study', activityId: 'concentration', recurrence: daily, timing: { kind: 'fixed', start: 10 * 60 }, durationMinutes: 60,
  intensity: 'moderate', priority: 'normal', ...o,
});

/** Acrescenta rotinas diretamente (atalho de teste; o jogo usa comandos). */
export function addRoutines(sim: TimeSim, specs: RoutineSpec[], prefix = 'x'): TimeSim {
  const t = sim.time;
  return withTime(sim, { ...t, routines: [...t.routines, ...specs.map((s, i) => buildRoutine(`${prefix}-${i + 1}`, HERO, s, t.clock.now))], planVersion: t.planVersion + 1 });
}

export const attrPoints = (sim: TimeSim) => Object.fromEntries(Object.entries(sim.char.mechanics.attributes).map(([k, v]) => [k, v.units / 10_000]));

/** Campanha real mínima (criação completa) para testes de integração com a interface. */
export function campaignFixture(seed = 'TEMPO-4') {
  const d = applyPreset(createDefaultDraft(seed), 'zero-to-unlimited');
  const r = buildCampaign({ ...d, identity: { ...d.identity, firstName: 'Teste', lastName: 'Tempo' } }, { now: new Date('2026-12-03T12:00:00Z') });
  if (!r.ok) throw new Error(JSON.stringify(r.issues));
  return r.campaign;
}
