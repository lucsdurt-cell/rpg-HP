/**
 * Apresentação dos métodos de treino (etapa 3) e das sequências de fases (etapa 4, §32):
 * rótulos das etapas, linhas da lista de métodos (com o fator avaliado pelo motor), formulários de
 * método e de sequência e o resumo do ciclo. Nada aqui altera estado; os comandos validam tudo.
 */
import { RoutineRules } from '@/data/rules/timeRules';
import { findTimeActivity } from '@/data/time/activityCatalog';
import { evaluateMethod } from '@/engine/mechanics/methods';
import type { TrainingMethod } from '@/services/validation/mechanicsSchemas';
import type { RoutineDefinition, RoutineSequence } from '@/services/validation/timeSchemas';
import type { TimeSim } from '../advance';
import { dateOf, dayIndexOf, formatDate, minuteOfDate, type WorldDate } from '../calendar';
import { sequenceLayout, sequenceProblem, type MethodPhaseInput, type MethodPhaseStep, type MethodSequenceInput } from '../methodSequence';
import { minuteOfDayText } from './labels';

type Option<T extends string = string> = { value: T; label: string };

export const METHOD_STEP_ORDER: readonly MethodPhaseStep[] = ['observation', 'theory', 'guidance', 'execution', 'analysis', 'correction', 'optimization', 'consolidation'];

export const METHOD_STEP_LABEL: Record<MethodPhaseStep, string> = {
  observation: 'Observação', theory: 'Estudo teórico', guidance: 'Orientação', execution: 'Execução',
  analysis: 'Análise', correction: 'Correção', optimization: 'Otimização', consolidation: 'Consolidação',
};

/** Atividade sugerida para cada etapa (o jogador pode trocar; requisitos seguem o catálogo). */
export const METHOD_STEP_ACTIVITY: Record<MethodPhaseStep, string> = {
  observation: 'reflection', theory: 'theory-study', guidance: 'guided-study', execution: 'spell-practice',
  analysis: 'problem-solving', correction: 'precision-drills', optimization: 'concentration', consolidation: 'review',
};

export const METHOD_STEP_OPTIONS: Array<Option<MethodPhaseStep>> = METHOD_STEP_ORDER.map((s) => ({ value: s, label: METHOD_STEP_LABEL[s] }));

export const REST_STRATEGY_OPTIONS: Array<Option<TrainingMethod['restStrategy']>> = [
  { value: 'none', label: 'Sem pausas previstas' }, { value: 'regular', label: 'Pausas regulares' }, { value: 'planned', label: 'Descanso planejado' },
];
export const REVIEW_STRATEGY_OPTIONS: Array<Option<TrainingMethod['reviewStrategy']>> = [
  { value: 'none', label: 'Sem revisão' }, { value: 'regular', label: 'Revisão regular' }, { value: 'spaced', label: 'Revisão espaçada' },
];
export const EVALUATION_STRATEGY_OPTIONS: Array<Option<TrainingMethod['evaluationStrategy']>> = [
  { value: 'none', label: 'Sem avaliação' }, { value: 'self', label: 'Autoavaliação' }, { value: 'mentor', label: 'Avaliação por mentor' }, { value: 'measured', label: 'Resultados medidos' },
];
export const REPETITION_OPTIONS: Array<Option<RoutineSequence['repetition']>> = [
  { value: 'every-cycle', label: 'Repete a cada ciclo' }, { value: 'first-cycle', label: 'Só no primeiro ciclo' },
];

const pct = (n: number) => `${n >= 0 ? '+' : ''}${Math.round(n * 100).toLocaleString('pt-BR')}%`;

export interface MethodRowView {
  id: string;
  name: string;
  steps: string;
  objectives: string;
  /** "Eficiência pelas etapas: +12% (limite das regras: +15%)". */
  effect: string;
  notes: string[];
  observed: string;
}

export function methodRows(methods: readonly TrainingMethod[]): MethodRowView[] {
  return methods.map((m) => {
    const ev = evaluateMethod(m, true);
    return {
      id: m.id,
      name: m.name,
      steps: m.steps.map((s) => METHOD_STEP_LABEL[s]).join(' → '),
      objectives: m.objectives.join('; '),
      effect: `Efeito das etapas no treino: ${pct(ev.factor - 1)} (com orientador disponível; avaliado pelo motor, nunca pelo nome)`,
      notes: ev.notes,
      observed: m.observedEfficiency === null ? 'Ainda sem resultados observados.' : `Resultado observado: ${m.observedEfficiency.toLocaleString('pt-BR', { maximumFractionDigits: 3 })} de ganho por hora (média das últimas ${m.results.length} sessões).`,
    };
  });
}

export const methodOptions = (methods: readonly TrainingMethod[]): Option[] => methods.map((m) => ({ value: m.id, label: m.name }));

/* ---------- Formulário de método ---------- */

export interface MethodForm {
  id: string | null;
  name: string;
  objective: string;
  steps: MethodPhaseStep[];
  intensity: TrainingMethod['intensity'];
  requirements: string;
  restStrategy: TrainingMethod['restStrategy'];
  reviewStrategy: TrainingMethod['reviewStrategy'];
  evaluationStrategy: TrainingMethod['evaluationStrategy'];
}

export const defaultMethodForm = (): MethodForm => ({
  id: null, name: '', objective: '', steps: [...METHOD_STEP_ORDER], intensity: 'moderate', requirements: '', restStrategy: 'planned', reviewStrategy: 'spaced', evaluationStrategy: 'self',
});

export const methodFormFrom = (m: TrainingMethod): MethodForm => ({
  id: m.id, name: m.name, objective: m.objectives.join('; '), steps: [...m.steps], intensity: m.intensity, requirements: m.requirements.join('; '),
  restStrategy: m.restStrategy, reviewStrategy: m.reviewStrategy, evaluationStrategy: m.evaluationStrategy,
});

const splitList = (raw: string, max: number, len: number) => raw.split(';').map((x) => x.trim()).filter(Boolean).slice(0, max).map((x) => x.slice(0, len));

/** Entrada do comando `define-method` (novo método recebe um identificador a partir do nome). */
export function methodInputFromForm(f: MethodForm, existingIds: readonly string[]) {
  let id = f.id;
  if (!id) {
    const base = `metodo-${f.name.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 40) || 'novo'}`;
    id = base;
    for (let n = 2; existingIds.includes(id); n++) id = `${base}-${n}`;
  }
  return {
    id, name: f.name.trim().slice(0, 80), objectives: splitList(f.objective, 8, 120), steps: METHOD_STEP_ORDER.filter((s) => f.steps.includes(s)), activityMix: {},
    intensity: f.intensity, requirements: splitList(f.requirements, 8, 80), restStrategy: f.restStrategy, reviewStrategy: f.reviewStrategy, evaluationStrategy: f.evaluationStrategy,
  };
}

/* ---------- Formulário de sequência ---------- */

export interface PhaseForm extends MethodPhaseInput {
  key: string;
}

export interface SequenceForm {
  methodId: string;
  methodName: string;
  startDate: WorldDate;
  startMinute: number;
  restDays: number;
  recurring: boolean;
  intensity: RoutineDefinition['intensity'];
  phases: PhaseForm[];
}

/** Uma fase por etapa do método, com atividade e duração sugeridas (sempre editáveis). */
export function sequenceFormFrom(m: TrainingMethod, now: number): SequenceForm {
  return {
    methodId: m.id, methodName: m.name, startDate: dateOf(now + 1440), startMinute: 15 * 60, restDays: 1, recurring: true, intensity: m.intensity,
    phases: m.steps.map((step, i) => {
      const activityId = METHOD_STEP_ACTIVITY[step];
      const a = findTimeActivity(activityId);
      return {
        key: `${step}-${i}`, step, label: METHOD_STEP_LABEL[step], activityId, durationMinutes: Math.min(a?.duration.default ?? 60, 90), sessions: step === 'execution' ? 2 : 1,
        objective: '', prerequisites: i === 0 ? '' : `Fase anterior (${METHOD_STEP_LABEL[m.steps[i - 1] ?? step]}) no mesmo ciclo`, expectedResult: '',
        repetition: step === 'observation' ? 'first-cycle' : 'every-cycle',
      };
    }),
  };
}

export function sequenceInputFromForm(f: SequenceForm): MethodSequenceInput {
  return {
    methodId: f.methodId, methodName: f.methodName, startDay: minuteOfDate(f.startDate), startMinute: f.startMinute, restDays: f.restDays, recurring: f.recurring,
    intensity: f.intensity, priority: 'normal',
    phases: f.phases.map(({ key: _key, ...p }) => {
      void _key;
      return p;
    }),
  };
}

export interface SequenceSummaryView {
  problem: string | null;
  /** "Ciclo de 11 dias: 10 de prática e 1 de pausa; recomeça ao fim." */
  cycle: string;
  /** Uma linha por fase: "Dias 1–2 · Execução · Prática de feitiços · 60 min · repete a cada ciclo". */
  phases: string[];
  start: string;
}

export function sequenceSummary(f: SequenceForm, now: number): SequenceSummaryView {
  const input = sequenceInputFromForm(f);
  let problem = sequenceProblem(input);
  try {
    if (!problem && minuteOfDate(f.startDate) < dayIndexOf(now) * 1440) problem = 'O ciclo não pode começar no passado.';
  } catch {
    problem = 'Data de início inválida.';
  }
  const layout = sequenceLayout(f.phases, f.restDays);
  const cycle = `Ciclo de ${layout.cycleLength} dia(s): ${layout.practiceDays} de prática e ${f.restDays} de pausa; ${f.recurring ? 'recomeça ao fim de cada ciclo' : 'uma passagem só'}. Uma fase por vez — nunca todas no mesmo dia.`;
  const phases = f.phases.map((p, i) => {
    const from = (layout.offsets[i] ?? 0) + 1;
    const to = from + p.sessions - 1;
    const days = from === to ? `Dia ${from}` : `Dias ${from}–${to}`;
    const once = !f.recurring || p.repetition === 'first-cycle';
    return `${days} · ${p.label || METHOD_STEP_LABEL[p.step]} · ${findTimeActivity(p.activityId)?.label ?? p.activityId} · ${p.durationMinutes} min${once ? ' · só no primeiro ciclo' : ' · repete a cada ciclo'}`;
  });
  let start = '';
  try {
    start = `Começa em ${formatDate(f.startDate)}, por volta das ${minuteOfDayText(f.startMinute)} (horário flexível).`;
  } catch {
    start = '';
  }
  return { problem, cycle, phases, start };
}

export const SEQUENCE_LIMITS = RoutineRules.sequence;

/* ---------- Sequências existentes ---------- */

export interface SequenceGroupView {
  id: string;
  methodName: string;
  methodExists: boolean;
  phases: Array<{ routineId: string; label: string; status: string; done: number }>;
  summary: string;
}

/** Sequências criadas (agrupadas pelas rotinas de fase), avisando quando o método não existe mais. */
export function sequenceGroups(sim: TimeSim): SequenceGroupView[] {
  const byId = new Map<string, RoutineDefinition[]>();
  for (const r of sim.time.routines) if (r.sequence && r.characterId === sim.tc.id) byId.set(r.sequence.id, [...(byId.get(r.sequence.id) ?? []), r]);
  return [...byId.entries()].map(([id, rs]) => {
    const sorted = [...rs].sort((a, b) => (a.sequence?.phase ?? 0) - (b.sequence?.phase ?? 0));
    const first = sorted[0]?.sequence;
    const done = sorted.reduce((s, r) => s + r.stats.done, 0);
    const active = sorted.filter((r) => r.status === 'active').length;
    return {
      id,
      methodName: first?.methodName ?? 'Método',
      methodExists: sim.char.mechanics.methods.some((m) => m.id === first?.methodId),
      phases: sorted.map((r) => ({ routineId: r.id, label: r.name, status: r.status, done: r.stats.done })),
      summary: `${sorted.length} fase(s) · ${active} ativa(s) · ${done} sessão(ões) realizada(s)${first?.recurring ? ' · em ciclos' : ' · uma passagem'}`,
    };
  });
}
