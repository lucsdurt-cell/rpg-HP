/**
 * Etapa 4 — métodos personalizados nas rotinas (§32): criar/atualizar métodos da etapa 3 pelo
 * motor, sequências de fases distribuídas em ciclos de dias (nunca todas de uma vez), execução
 * real pelo planejador com o método no treino e eficiência que não depende do nome.
 */
import { describe, expect, it } from 'vitest';
import { executeCommand } from '@/engine/mechanics/commands';
import { evaluateMethod, STRUCTURED_METHOD_EXAMPLE } from '@/engine/mechanics/methods';
import { patternMatches } from '@/engine/scheduler/recurrence';
import { dayIndexOf } from '@/engine/time/calendar';
import { executeTimeCommand } from '@/engine/time/commands';
import { sequenceLayout } from '@/engine/time/methodSequence';
import { describeRecurrence } from '@/engine/time/presentation/labels';
import { TrainingRules } from '@/data/rules/mechanicsRules';
import { advance, BIRTH_ADULT, HERO, makeSim, opId, tcmd, withTime } from './timeHelpers';
import type { TimeSim } from '@/engine/time/advance';

const CTX = { worldDate: null };
const ADULT = { birthDate: BIRTH_ADULT, school: false } as const;

const methodInput = (o: Record<string, unknown> = {}) => {
  const { observedEfficiency: _o, results: _r, ...rest } = STRUCTURED_METHOD_EXAMPLE;
  void _o;
  void _r;
  return { ...rest, id: 'met-1', name: 'Método da coruja', ...o };
};

function withMethod(sim: TimeSim, o: Record<string, unknown> = {}): TimeSim {
  const r = executeCommand(sim.char, { type: 'define-method', operationId: opId('met'), method: methodInput(o) }, CTX);
  if (!r.ok) throw new Error(r.message);
  return { ...sim, char: { ...sim.char, mechanics: r.mechanics } };
}

/** Fases sem exigência de recursos (o teste não depende do local). */
const PHASES = [
  { step: 'observation', label: 'Observação', activityId: 'reflection', durationMinutes: 30, sessions: 1, objective: 'Ver como funciona', prerequisites: '', expectedResult: 'Notas', repetition: 'first-cycle' },
  { step: 'theory', label: 'Estudo teórico', activityId: 'problem-solving', durationMinutes: 60, sessions: 1, objective: '', prerequisites: 'Observação feita', expectedResult: '', repetition: 'every-cycle' },
  { step: 'execution', label: 'Execução', activityId: 'concentration', durationMinutes: 45, sessions: 2, objective: 'Praticar', prerequisites: '', expectedResult: 'Controle', repetition: 'every-cycle' },
  { step: 'consolidation', label: 'Consolidação', activityId: 'meditation', durationMinutes: 30, sessions: 1, objective: '', prerequisites: '', expectedResult: '', repetition: 'every-cycle' },
] as const;

const sequenceCmd = (sim: TimeSim, o: Record<string, unknown> = {}) => ({
  type: 'create-method-sequence', characterId: HERO,
  sequence: { methodId: 'met-1', methodName: 'Método da coruja', startDay: (dayIndexOf(sim.time.clock.now) + 1) * 1440, startMinute: 15 * 60, restDays: 1, recurring: true, intensity: 'moderate', phases: PHASES, ...o },
});

describe('Métodos de treino pelo motor (§32 + etapa 3)', () => {
  it('define-method cria, atualiza preservando resultados, respeita o limite e é proibido à IA', () => {
    let sim = withMethod(makeSim(ADULT));
    expect(sim.char.mechanics.methods.map((m) => m.name)).toEqual(['Método da coruja']);
    const withResults = { ...sim.char, mechanics: { ...sim.char.mechanics, methods: sim.char.mechanics.methods.map((m) => ({ ...m, results: [{ operationId: 'x', gainPerHour: 2 }], observedEfficiency: 2 })) } };
    const upd = executeCommand(withResults, { type: 'define-method', operationId: opId(), method: methodInput({ name: 'Método da coruja II', steps: ['execution', 'analysis'] }) }, CTX);
    expect(upd.ok && upd.mechanics.methods[0]).toMatchObject({ name: 'Método da coruja II', steps: ['execution', 'analysis'], observedEfficiency: 2 });
    expect(executeCommand(sim.char, { type: 'define-method', operationId: opId(), method: methodInput({ steps: [] }) }, CTX)).toMatchObject({ ok: false, code: 'invalid-command' });
    expect(executeCommand(sim.char, { type: 'define-method', operationId: opId(), method: methodInput({ id: 'met-2' }) }, CTX, 'ai')).toMatchObject({ ok: false, code: 'forbidden-for-ai' });
    for (let i = 2; i <= 20; i++) sim = withMethod(sim, { id: `met-${i}` });
    expect(sim.char.mechanics.methods).toHaveLength(20);
    expect(executeCommand(sim.char, { type: 'define-method', operationId: opId(), method: methodInput({ id: 'met-21' }) }, CTX)).toMatchObject({ ok: false, code: 'too-many-methods' });
  });

  it('o nome não dá eficiência: mesmas etapas, mesmo fator — e o fator é limitado pelas regras', () => {
    const a = evaluateMethod({ ...STRUCTURED_METHOD_EXAMPLE, name: 'Método secreto do maior bruxo de todos os tempos' }, true);
    const b = evaluateMethod({ ...STRUCTURED_METHOD_EXAMPLE, name: 'x' }, true);
    expect(a.factor).toBe(b.factor);
    expect(a.factor).toBeLessThanOrEqual(TrainingRules.method.max);
  });
});

describe('Sequências de fases distribuídas em ciclos (§32)', () => {
  it('cria uma rotina por fase (atômico), em dias consecutivos do ciclo, com o método no treino', () => {
    const sim = withMethod(makeSim(ADULT));
    const out = tcmd(sim.time, sequenceCmd(sim));
    const created = (out.result as { created: string[] }).created;
    expect(created).toHaveLength(4);
    const routines = out.time.routines.filter((r) => created.includes(r.id));
    expect(routines.map((r) => r.name)).toEqual(['Método da coruja — 1/4 Observação', 'Método da coruja — 2/4 Estudo teórico', 'Método da coruja — 3/4 Execução', 'Método da coruja — 4/4 Consolidação']);
    expect(routines.map((r) => r.recurrence.pattern)).toEqual([
      { kind: 'cycle', length: 6, days: [0] }, { kind: 'cycle', length: 6, days: [1] }, { kind: 'cycle', length: 6, days: [2, 3] }, { kind: 'cycle', length: 6, days: [4] },
    ]);
    expect(routines.every((r) => r.training.methodId === 'met-1' && r.sequence?.id === routines[0]?.sequence?.id)).toBe(true);
    expect(routines[0]?.sequence).toMatchObject({ phase: 1, phases: 4, step: 'observation', repetition: 'first-cycle', objective: 'Ver como funciona', expectedResult: 'Notas' });
    expect(routines[0]?.description).toBe('Objetivo: Ver como funciona · Resultado esperado: Notas');
    // "Só no primeiro ciclo" termina ao fim da sua sessão; as demais seguem os ciclos.
    const start = (dayIndexOf(sim.time.clock.now) + 1) * 1440;
    expect(routines[0]?.endAt).toBe(start + 1440);
    expect(routines.slice(1).every((r) => r.endAt === null)).toBe(true);
    expect(describeRecurrence(routines[2]!.recurrence)).toBe('Ciclo de 6 dias: dias 3 e 4 do ciclo');
    expect(sequenceLayout(PHASES, 1)).toEqual({ cycleLength: 6, practiceDays: 5, offsets: [0, 1, 2, 4] });
  });

  it('o planejador executa uma fase por vez ao longo dos dias, com ganhos registrados no método', () => {
    let sim = withMethod(makeSim(ADULT));
    sim = withTime(sim, tcmd(sim.time, sequenceCmd(sim)).time);
    sim = advance(sim, { kind: 'duration', amount: 13, unit: 'day' });
    const phase = (n: number) => sim.time.routines.find((r) => r.sequence?.phase === n);
    // Dois ciclos de 6 dias começando amanhã (dias 1–12): observação só no 1º ciclo.
    expect(phase(1)?.stats.done).toBe(1);
    expect(phase(2)?.stats.done).toBe(2);
    expect(phase(3)?.stats.done).toBe(4);
    expect(phase(4)?.stats.done).toBe(2);
    expect(phase(3)?.stats.minutes).toBe(4 * 45);
    const method = sim.char.mechanics.methods.find((m) => m.id === 'met-1');
    expect(method?.results.length).toBeGreaterThan(0);
    // Nunca duas fases no mesmo dia: a cada dia do ciclo corresponde no máximo uma fase.
    const days = [0, 1, 2, 3, 4, 5].map((d) => sim.time.routines.filter((r) => r.sequence && r.recurrence.pattern.kind === 'cycle' && r.recurrence.pattern.days.includes(d)).length);
    expect(days).toEqual([1, 1, 1, 1, 1, 0]);
  });

  it('uma passagem só: depois do ciclo nenhuma fase volta a ocorrer', () => {
    let sim = withMethod(makeSim(ADULT));
    sim = withTime(sim, tcmd(sim.time, sequenceCmd(sim, { recurring: false })).time);
    sim = advance(sim, { kind: 'duration', amount: 20, unit: 'day' });
    expect(sim.time.routines.filter((r) => r.sequence).map((r) => r.stats.done)).toEqual([1, 1, 2, 1]);
  });

  it('recusas: passado, ciclo longo demais, atividade desconhecida e duração fora do catálogo — nada é criado', () => {
    const sim = withMethod(makeSim(ADULT));
    const before = sim.time.routines.length;
    const run = (o: Record<string, unknown>) => executeTimeCommand(sim.time, { operationId: opId(), ...sequenceCmd(sim, o) });
    expect(run({ startDay: (dayIndexOf(sim.time.clock.now) - 1) * 1440 })).toMatchObject({ ok: false, code: 'in-past' });
    expect(run({ startDay: dayIndexOf(sim.time.clock.now) * 1440 + 60 })).toMatchObject({ ok: false, code: 'invalid-start' });
    const long = Array.from({ length: 9 }, () => ({ ...PHASES[2], sessions: 14 }));
    expect(run({ phases: long })).toMatchObject({ ok: false, code: 'invalid-sequence' });
    expect(run({ phases: [{ ...PHASES[0], activityId: 'teleporte' }] })).toMatchObject({ ok: false, code: 'invalid-sequence' });
    expect(run({ phases: [{ ...PHASES[2], durationMinutes: 600 }] })).toMatchObject({ ok: false, code: 'invalid-sequence' });
    expect(run({ phases: [{ ...PHASES[0], sessions: 1 }], restDays: 0 })).toMatchObject({ ok: false, code: 'invalid-sequence' });
    expect(executeTimeCommand(sim.time, { operationId: opId(), ...sequenceCmd(sim) }, 'ai')).toMatchObject({ ok: false, code: 'forbidden-for-ai' });
    expect(sim.time.routines).toHaveLength(before);
  });

  it('padrão de ciclo: conta a partir do início da rotina e nunca antes dele', () => {
    const ctx = { date: { year: 1991, month: 8, day: 20 }, weekday: 2 };
    expect(patternMatches({ kind: 'cycle', length: 3, days: [0, 2] }, 100, 100, ctx)).toBe(true);
    expect(patternMatches({ kind: 'cycle', length: 3, days: [0, 2] }, 101, 100, ctx)).toBe(false);
    expect(patternMatches({ kind: 'cycle', length: 3, days: [0, 2] }, 105, 100, ctx)).toBe(true);
    expect(patternMatches({ kind: 'cycle', length: 3, days: [0, 2] }, 97, 100, ctx)).toBe(false);
  });
});
