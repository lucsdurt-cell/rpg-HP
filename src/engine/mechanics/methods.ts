/**
 * Métodos de treino personalizados: apenas DADOS (nunca código executável). A eficiência vem
 * das características reais do método (etapas, revisão), nunca do nome escolhido.
 */
import { TrainingRules } from '@/data/rules/mechanicsRules';
import { trainingMethodSchema, type TrainingMethod } from '@/services/validation/mechanicsSchemas';
import { clamp } from './curve';

export interface MethodEvaluation {
  factor: number;
  /** Prática deliberada (análise/correção): reduz a estagnação por repetição. */
  deliberate: boolean;
  /** Etapas de consolidação/revisão espaçada aumentam a parcela consolidada. */
  consolidationBonus: number;
  notes: string[];
}

export const NO_METHOD: MethodEvaluation = { factor: 1, deliberate: false, consolidationBonus: 0, notes: [] };

export function evaluateMethod(method: TrainingMethod | undefined | null, guidanceAvailable: boolean): MethodEvaluation {
  if (!method) return NO_METHOD;
  const r = TrainingRules.method;
  const unique = [...new Set(method.steps)];
  const notes: string[] = [];
  let bonus = 0;
  for (const s of unique) {
    if (s === 'guidance' && !guidanceAvailable) {
      notes.push('Etapa de orientação sem orientador disponível: sem efeito.');
      continue;
    }
    bonus += r.stepBonus[s];
  }
  if (method.reviewStrategy === 'spaced') bonus += r.spacedReviewBonus;
  let factor = 1 + bonus;
  if (!unique.includes('execution')) {
    factor *= r.noExecutionPenalty;
    notes.push('Sem etapa de execução: prática reduzida.');
  }
  factor = clamp(factor, r.min, r.max);
  return {
    factor,
    deliberate: unique.includes('correction') || unique.includes('analysis'),
    consolidationBonus: (unique.includes('consolidation') ? 0.05 : 0) + (method.reviewStrategy === 'spaced' ? 0.05 : 0),
    notes,
  };
}

export function validateMethod(input: unknown): { ok: true; method: TrainingMethod } | { ok: false; message: string } {
  const parsed = trainingMethodSchema.safeParse(input);
  if (!parsed.success) return { ok: false, message: parsed.error.issues[0]?.message ?? 'Método inválido' };
  const mixTotal = Object.values(parsed.data.activityMix).reduce((s, v) => s + v, 0);
  if (Object.keys(parsed.data.activityMix).length > 0 && Math.abs(mixTotal - 1) > 1e-6)
    return { ok: false, message: 'A distribuição de atividades do método deve somar 100%.' };
  return { ok: true, method: parsed.data };
}

/** Registra o resultado observado (média móvel simples dos últimos 20). */
export function recordMethodResult(method: TrainingMethod, operationId: string, gainPerHour: number): TrainingMethod {
  const results = [...method.results, { operationId, gainPerHour: Math.max(0, gainPerHour) }].slice(-20);
  const observedEfficiency = results.reduce((s, r) => s + r.gainPerHour, 0) / results.length;
  return { ...method, results, observedEfficiency };
}

/** Exemplo estruturado (§18): observação → … → consolidação. */
export const STRUCTURED_METHOD_EXAMPLE: TrainingMethod = {
  id: 'method-structured',
  name: 'Método estruturado',
  objectives: ['Desenvolver controle com correção contínua'],
  steps: ['observation', 'theory', 'guidance', 'execution', 'analysis', 'correction', 'optimization', 'consolidation'],
  activityMix: {},
  intensity: 'moderate',
  requirements: [],
  restStrategy: 'planned',
  reviewStrategy: 'spaced',
  evaluationStrategy: 'measured',
  observedEfficiency: null,
  results: [],
};
