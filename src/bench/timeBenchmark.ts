/**
 * Medições reais do sistema temporal (etapa 4), executadas por `npm run bench:time`.
 * Usa apenas personagens fictícios de teste e as mesmas funções do jogo (avanço completo:
 * planejamento, motor de progressão via executeCommand, acontecimentos e agregação).
 * O relógio de parede é injetado pelo script (o motor nunca lê o relógio real).
 */
import { buildTestCharacter, type TestCharacterSpec } from '@/engine/mechanics/factory';
import { profileOf, runAdvance, type TimeSim } from '@/engine/time/advance';
import { dayIndexOf, type WorldDate } from '@/engine/time/calendar';
import { executeTimeCommand } from '@/engine/time/commands';
import { addDuration } from '@/engine/time/duration';
import { queueBetween } from '@/engine/time/events';
import { createInitialTimeState } from '@/engine/time/initialState';
import { buildRoutine } from '@/engine/time/routines';
import { dayAgendaView } from '@/engine/time/presentation/agendaView';
import { reportView, seriesChart, summaryRows, timelineView } from '@/engine/time/presentation/reportView';
import { findTemplate, ROUTINE_TEMPLATES } from '@/data/time/routineTemplates';
import { ATTRIBUTE_IDS } from '@/types/creationEnums';
import type { AdvanceTarget, TimeState } from '@/services/validation/timeSchemas';

export interface BenchRow {
  id: string;
  label: string;
  /** Mediana do tempo de parede (ms). */
  ms: number;
  runs: number;
  blocks: number;
  batchedWeeks: number;
  stateKB: number;
}

interface Case {
  id: string;
  label: string;
  template: string;
  student: boolean;
  veteran?: boolean;
  target: AdvanceTarget;
  runs: number;
}

const CASES: Case[] = [
  { id: '1d', label: '1 dia — adulto, multidisciplinar', template: 'multidisciplinary', student: false, target: { kind: 'duration', amount: 1, unit: 'day' }, runs: 15 },
  { id: '1w', label: '1 semana — adulto, multidisciplinar', template: 'multidisciplinary', student: false, target: { kind: 'duration', amount: 1, unit: 'week' }, runs: 9 },
  { id: '1mo', label: '1 mês — estudante, equilibrado', template: 'balanced-student', student: true, target: { kind: 'duration', amount: 1, unit: 'month' }, runs: 7 },
  { id: '1y-student', label: '1 ano — estudante, equilibrado (ano letivo completo)', template: 'balanced-student', student: true, target: { kind: 'duration', amount: 1, unit: 'year' }, runs: 5 },
  { id: '1y-adult', label: '1 ano — adulto em crescimento rápido (semanas reais)', template: 'multidisciplinary', student: false, target: { kind: 'duration', amount: 1, unit: 'year' }, runs: 5 },
  { id: '1y-veteran', label: '1 ano — veterano (blocos extrapolados)', template: 'multidisciplinary', student: false, veteran: true, target: { kind: 'duration', amount: 1, unit: 'year' }, runs: 5 },
  { id: '10y', label: '10 anos — estudante → adulto, multidisciplinar', template: 'multidisciplinary', student: true, target: { kind: 'duration', amount: 10, unit: 'year' }, runs: 3 },
  { id: '100y', label: '100 anos — estudante → idoso, multidisciplinar', template: 'multidisciplinary', student: true, target: { kind: 'duration', amount: 100, unit: 'year' }, runs: 1 },
];

const START: WorldDate = { year: 1991, month: 8, day: 20 };

function simFor(c: Case): TimeSim {
  let time = createInitialTimeState({ characterId: 'hero', regionId: 'gb', startDate: START });
  if (!c.student) time = { ...time, profiles: time.profiles.map((p) => ({ ...p, schoolId: null, termLocationId: null })) };
  const tpl = findTemplate(c.template);
  if (tpl) time = { ...time, routines: [...time.routines, ...tpl.routines.map((s, i) => buildRoutine(`t-${i}`, 'hero', s, time.clock.now))] };
  const spec: TestCharacterSpec = { id: 'hero', name: 'Personagem de medição' };
  if (c.veteran) {
    spec.initial = Object.fromEntries(ATTRIBUTE_IDS.map((a) => [a, 5]));
    spec.current = Object.fromEntries(ATTRIBUTE_IDS.map((a) => [a, 150]));
  }
  return { time, char: buildTestCharacter(spec), tc: { id: 'hero', birthDate: c.student ? { year: 1980, month: 3, day: 1 } : { year: 1960, month: 5, day: 10 }, regionId: 'gb' } };
}

const median = (xs: number[]) => {
  const s = [...xs].sort((a, b) => a - b);
  return s[Math.floor(s.length / 2)] ?? 0;
};

export function runTimeBenchmarks(now: () => number, only: readonly string[] = []): BenchRow[] {
  const rows: BenchRow[] = [];
  for (const c of CASES) {
    if (only.length && !only.includes(c.id)) continue;
    const times: number[] = [];
    let last: TimeSim | null = null;
    for (let i = 0; i < c.runs; i++) {
      const sim = simFor(c);
      const t0 = now();
      const out = runAdvance(sim, { operationId: `bench-${c.id}-${i}`, target: c.target, policy: 'accelerated', stopOn: [], keepRoutines: true, report: 'summary' });
      times.push(now() - t0);
      if (!out.ok) throw new Error(`${c.id}: ${out.message}`);
      last = out.sim;
    }
    const rep = last?.time.reports.at(-1);
    rows.push({
      id: c.id, label: c.label, ms: Math.round(median(times) * 10) / 10, runs: c.runs, blocks: rep?.blocks ?? 0, batchedWeeks: rep?.batchedWeeks ?? 0,
      stateKB: last ? Math.round(JSON.stringify(last.time).length / 102.4) / 10 : 0,
    });
  }
  return rows;
}

/* ---------- Operações (agenda grande, fila grande, histórico agregado, relatório) ---------- */

export interface OperationRow {
  id: string;
  label: string;
  /** Mediana do tempo de parede (ms). */
  ms: number;
  runs: number;
  /** Quantidades medidas (operações, itens, tamanho). */
  detail: string;
}

const kb = (t: TimeState) => (Math.round(JSON.stringify(t).length / 102.4) / 10).toLocaleString('pt-BR');

function timed<T>(now: () => number, runs: number, fn: () => T): { ms: number; last: T } {
  const times: number[] = [];
  let last: T | undefined;
  for (let i = 0; i < runs; i++) {
    const t0 = now();
    last = fn();
    times.push(now() - t0);
  }
  return { ms: Math.round(median(times) * 10) / 10, last: last as T };
}

/** Adulto com MUITAS rotinas (todas as dos modelos, repetidas até `count`). */
function manyRoutines(count: number): TimeSim {
  const base = simFor({ id: 'x', label: '', template: 'custom', student: false, target: { kind: 'duration', amount: 1, unit: 'day' }, runs: 1 });
  const specs = ROUTINE_TEMPLATES.flatMap((t) => t.routines);
  const routines = Array.from({ length: count }, (_, i) => {
    const spec = specs[i % specs.length];
    if (!spec) throw new Error('sem modelos');
    return buildRoutine(`m-${i}`, 'hero', { ...spec, name: `${spec.name} ${i + 1}` }, base.time.clock.now);
  });
  return { ...base, time: { ...base.time, routines: [...base.time.routines, ...routines] } };
}

/** Fila com `count` acontecimentos pessoais espalhados por um ano (não interrompem). */
function manyEvents(count: number): TimeSim {
  const sim = simFor({ id: 'x', label: '', template: 'multidisciplinary', student: false, target: { kind: 'duration', amount: 1, unit: 'day' }, runs: 1 });
  let time = sim.time;
  const step = Math.floor((365 * 1440) / count);
  for (let i = 0; i < count; i++) {
    const r = executeTimeCommand(time, {
      type: 'schedule-event', operationId: `bench-ev-${i}`, origin: 'test',
      event: { kind: 'personal', title: `Acontecimento de medição ${i + 1}`, at: time.clock.now + 60 + i * step, relevance: 'informative', interruption: 'never', visibility: 'public' },
    }, 'test');
    if (!r.ok) throw new Error(r.message);
    time = r.time;
  }
  return { ...sim, time };
}

export function runOperationBenchmarks(now: () => number, only: readonly string[] = []): OperationRow[] {
  const rows: OperationRow[] = [];
  const want = (id: string) => !only.length || only.includes(id);
  const advance = (sim: TimeSim, target: AdvanceTarget, id: string) => {
    const out = runAdvance(sim, { operationId: id, target, policy: 'accelerated', stopOn: [], keepRoutines: true, report: 'summary' });
    if (!out.ok) throw new Error(`${id}: ${out.message}`);
    return out.sim;
  };

  if (want('agenda')) {
    const sim = manyRoutines(100);
    const today = dayIndexOf(sim.time.clock.now);
    const plan = timed(now, 9, () => dayAgendaView(sim, today + 3));
    rows.push({ id: 'agenda', label: 'Agenda com 100 rotinas — previsão de um dia', ms: plan.ms, runs: 9, detail: `${sim.time.routines.length} rotinas; ${plan.last.items.length} itens no plano` });
    let n = 0;
    const week = timed(now, 3, () => advance(sim, { kind: 'duration', amount: 1, unit: 'week' }, `bench-agenda-${n++}`));
    rows.push({ id: 'agenda-week', label: 'Agenda com 100 rotinas — avanço de 1 semana', ms: week.ms, runs: 3, detail: `${week.last.time.reports.at(-1)?.blocks ?? 0} blocos; estado ${kb(week.last.time)} KB` });
  }

  if (want('queue')) {
    const sim = manyEvents(500);
    const p = profileOf(sim.time, 'hero');
    const q = timed(now, 9, () => queueBetween(sim.time, p, sim.tc, sim.time.clock.now, sim.time.clock.now + 365 * 1440));
    rows.push({ id: 'queue', label: 'Fila com 500 acontecimentos — consulta de 1 ano', ms: q.ms, runs: 9, detail: `${q.last.length} acontecimentos ordenados (inclui virtuais)` });
    let n = 0;
    const year = timed(now, 3, () => advance(sim, { kind: 'duration', amount: 1, unit: 'year' }, `bench-queue-${n++}`));
    const occurred = year.last.time.events.filter((e) => e.status === 'occurred').length;
    rows.push({ id: 'queue-year', label: 'Fila com 500 acontecimentos — avanço de 1 ano', ms: year.ms, runs: 3, detail: `${occurred} ocorridos; ${year.last.time.reports.at(-1)?.blocks ?? 0} blocos; estado ${kb(year.last.time)} KB` });
  }

  if (want('history') || want('report')) {
    const long = advance(simFor(CASES.find((c) => c.id === '100y') as Case), { kind: 'duration', amount: 100, unit: 'year' }, 'bench-history');
    const t = long.time;
    if (want('history')) {
      const h = timed(now, 9, () => ({ timeline: timelineView(t, { category: 'all', milestonesOnly: false }), summaries: summaryRows(t), chart: seriesChart(t, 'total') }));
      rows.push({
        id: 'history', label: 'Histórico agregado de 100 anos — linha do tempo, resumos e gráfico', ms: h.ms, runs: 9,
        detail: `${t.timeline.length} linhas, ${t.summaries.length} resumos, ${t.series.length} pontos mensais → ${h.last.chart.points.length} no gráfico; estado ${kb(t)} KB`,
      });
    }
    if (want('report')) {
      const r = timed(now, 9, () => reportView(long));
      rows.push({ id: 'report', label: 'Relatório do avanço de 100 anos', ms: r.ms, runs: 9, detail: `${r.last?.attributes.length ?? 0} atributos, ${r.last?.routines.length ?? 0} rotinas, ${r.last?.events.length ?? 0} acontecimentos/marcos` });
    }
  }

  if (want('equivalence')) {
    // Mesmo personagem e mesmo intervalo: 182 avanços de 1 dia × um avanço único (blocos agrupados).
    const base = simFor(CASES.find((c) => c.id === '1y-veteran') as Case);
    const target = addDuration(base.time.clock.now, { amount: 26, unit: 'week' });
    let n = 0;
    const daily = timed(now, 1, () => {
      let s = base;
      while (s.time.clock.now < target) s = advance(s, { kind: 'duration', amount: 1, unit: 'day' }, `bench-eq-d-${n++}`);
      return s;
    });
    const batched = timed(now, 1, () => advance(base, { kind: 'until', at: target }, 'bench-eq-b'));
    let maxRel = 0;
    for (const a of ATTRIBUTE_IDS) {
      const d = daily.last.char.mechanics.attributes[a].units;
      const b = batched.last.char.mechanics.attributes[a].units;
      maxRel = Math.max(maxRel, Math.abs(b - d) / Math.max(1, Math.abs(d)));
    }
    const counts = (s: TimeSim) => JSON.stringify(s.time.routines.map((r) => [r.id, r.stats.done, r.stats.minutes]));
    rows.push({
      id: 'equivalence', label: 'Equivalência — 26 semanas, veterano: avanço único (blocos agrupados) × 182 avanços de 1 dia', ms: batched.ms, runs: 1,
      detail: `dia a dia ${daily.ms.toLocaleString('pt-BR')} ms; diferença máxima entre atributos ${(maxRel * 100).toLocaleString('pt-BR', { maximumFractionDigits: 3 })}% (tolerância 1%); ${batched.last.time.reports.at(-1)?.batchedWeeks ?? 0} semanas agrupadas; contagens de rotinas ${counts(daily.last) === counts(batched.last) ? 'idênticas' : 'DIFERENTES'}`,
    });
  }
  return rows;
}
