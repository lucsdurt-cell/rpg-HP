/**
 * Sequências de método de treino (etapa 4, §32). Um método da etapa 3 vira uma sequência de fases
 * (observação → estudo teórico → … → consolidação), cada uma com duração, objetivo, atividade,
 * pré-requisitos, resultado esperado e política de repetição. As fases são DISTRIBUÍDAS em dias
 * consecutivos de um ciclo (nunca executadas de uma vez): cada fase vira uma rotina comum com o
 * padrão "ciclo de N dias", executada pelo planejador como qualquer outra rotina.
 *
 * Eficiência: cada sessão de treino leva o `methodId`; o motor de progressão avalia o método pelas
 * etapas reais (bônus pequenos, limitados por `TrainingRules.method`) — nunca pelo nome.
 */
import { RoutineRules } from '@/data/rules/timeRules';
import { findTimeActivity } from '@/data/time/activityCatalog';
import type { RoutineDefinition, RoutineSequence } from '@/services/validation/timeSchemas';
import { DEFAULT_TRAINING, type RoutineSpec } from './routines';

export type MethodPhaseStep = RoutineSequence['step'];

export interface MethodPhaseInput {
  step: MethodPhaseStep;
  label: string;
  activityId: string;
  /** Minutos por sessão. */
  durationMinutes: number;
  /** Sessões (dias consecutivos de prática) por ciclo. */
  sessions: number;
  objective: string;
  prerequisites: string;
  expectedResult: string;
  repetition: RoutineSequence['repetition'];
}

export interface MethodSequenceInput {
  methodId: string;
  methodName: string;
  /** Primeiro dia do ciclo (minuto do início do dia). */
  startDay: number;
  /** Horário preferido das sessões (minuto do dia). */
  startMinute: number;
  /** Dias de pausa ao fim de cada ciclo (descanso entre ciclos). */
  restDays: number;
  /** true = o ciclo recomeça; false = uma passagem só. */
  recurring: boolean;
  intensity: RoutineDefinition['intensity'];
  priority: RoutineDefinition['priority'];
  phases: MethodPhaseInput[];
}

export interface SequenceLayout {
  /** Dias do ciclo (prática + pausa). */
  cycleLength: number;
  practiceDays: number;
  /** Primeiro dia (0-based, no ciclo) de cada fase. */
  offsets: number[];
}

const CATEGORY_BY_BUCKET: Partial<Record<string, RoutineDefinition['category']>> = { training: 'training', study: 'study', research: 'research', social: 'social', class: 'class' };

/** Posição das fases no ciclo: em ordem, uma sessão por dia, seguidas dos dias de pausa. */
export function sequenceLayout(phases: ReadonlyArray<Pick<MethodPhaseInput, 'sessions'>>, restDays: number): SequenceLayout {
  const offsets: number[] = [];
  let day = 0;
  for (const p of phases) {
    offsets.push(day);
    day += p.sessions;
  }
  return { cycleLength: day + restDays, practiceDays: day, offsets };
}

/** Problema da sequência (texto) ou null. */
export function sequenceProblem(input: MethodSequenceInput): string | null {
  const R = RoutineRules.sequence;
  if (input.phases.length === 0) return 'A sequência precisa de ao menos uma fase.';
  if (input.phases.length > R.maxPhases) return `No máximo ${R.maxPhases} fases.`;
  if (input.restDays < 0 || input.restDays > R.maxRestDays) return `Pausa entre ciclos: de 0 a ${R.maxRestDays} dias.`;
  for (const [i, p] of input.phases.entries()) {
    const a = findTimeActivity(p.activityId);
    if (!a) return `Fase ${i + 1}: atividade desconhecida.`;
    if (p.sessions < 1 || p.sessions > R.maxSessions) return `Fase ${i + 1}: de 1 a ${R.maxSessions} sessões.`;
    if (p.durationMinutes < a.duration.min || p.durationMinutes > a.duration.max) return `Fase ${i + 1}: duração entre ${a.duration.min} e ${a.duration.max} min para “${a.label}”.`;
    if (!p.label.trim()) return `Fase ${i + 1}: informe um nome.`;
  }
  const layout = sequenceLayout(input.phases, input.restDays);
  if (layout.cycleLength < 2) return 'O ciclo precisa de ao menos 2 dias (aumente as sessões ou a pausa).';
  if (layout.cycleLength > RoutineRules.maxCycleDays) return `O ciclo passa de ${RoutineRules.maxCycleDays} dias: reduza sessões ou fases.`;
  return null;
}

function describePhase(p: MethodPhaseInput): string {
  const parts = [
    p.objective.trim() && `Objetivo: ${p.objective.trim()}`,
    p.prerequisites.trim() && `Pré-requisitos: ${p.prerequisites.trim()}`,
    p.expectedResult.trim() && `Resultado esperado: ${p.expectedResult.trim()}`,
  ].filter(Boolean);
  return parts.join(' · ').slice(0, 400);
}

/**
 * Especificações das rotinas (uma por fase). Todas ancoradas no mesmo primeiro dia do ciclo; a fase
 * k ocorre nos dias [início_k, início_k + sessões_k) de cada ciclo. Sem recorrência — ou com a
 * repetição "só no primeiro ciclo" — a rotina termina no fim da sua última sessão.
 */
export function sequenceSpecs(sequenceId: string, input: MethodSequenceInput): RoutineSpec[] {
  const layout = sequenceLayout(input.phases, input.restDays);
  const n = input.phases.length;
  return input.phases.map((p, i): RoutineSpec => {
    const offset = layout.offsets[i] ?? 0;
    const days = Array.from({ length: p.sessions }, (_, k) => offset + k);
    const once = !input.recurring || p.repetition === 'first-cycle';
    const a = findTimeActivity(p.activityId);
    const windowStart = Math.max(0, input.startMinute - 120);
    const windowEnd = Math.min(1440, Math.max(input.startMinute + p.durationMinutes + 240, windowStart + p.durationMinutes));
    const sequence: RoutineSequence = {
      id: sequenceId, methodId: input.methodId, methodName: input.methodName.slice(0, 80), step: p.step, phase: i + 1, phases: n, sessions: p.sessions,
      objective: p.objective.trim().slice(0, 200), prerequisites: p.prerequisites.trim().slice(0, 200), expectedResult: p.expectedResult.trim().slice(0, 200),
      repetition: p.repetition, recurring: input.recurring,
    };
    return {
      name: `${input.methodName} — ${i + 1}/${n} ${p.label.trim()}`.slice(0, 80),
      description: describePhase(p),
      category: CATEGORY_BY_BUCKET[a?.bucket ?? ''] ?? 'training',
      activityId: p.activityId,
      recurrence: { pattern: { kind: 'cycle', length: layout.cycleLength, days }, academic: 'any', seasons: [] },
      timing: { kind: 'flexible', preferredStart: input.startMinute, windowStart, windowEnd, minUsefulMinutes: Math.min(30, p.durationMinutes), divisible: false },
      durationMinutes: p.durationMinutes,
      intensity: input.intensity,
      priority: input.priority,
      training: { ...DEFAULT_TRAINING, methodId: input.methodId },
      startAt: input.startDay,
      endAt: once ? input.startDay + (offset + p.sessions) * 1440 : null,
      sequence,
    };
  });
}
