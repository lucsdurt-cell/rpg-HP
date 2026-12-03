/**
 * Experiência prática contextual. Não é moeda universal: cada registro pertence a uma
 * categoria (duelo ≠ Herbologia). Presença sem participação efetiva não rende experiência.
 */
import { EvaluationRules } from '@/data/rules/mechanicsRules';
import type { ExperienceCategoryId } from '@/data/rules/knowledgeAreas';
import type { PARTICIPATION_IDS, OUTCOME_IDS } from '@/services/validation/mechanicsSchemas';
import { experienceRecordSchema, type ExperienceRecord } from '@/services/validation/mechanicsSchemas';
import type { GameDate } from '@/types/domain';

type Participation = (typeof PARTICIPATION_IDS)[number];
type Outcome = (typeof OUTCOME_IDS)[number];

export const PARTICIPATION_FACTOR: Record<Participation, number> = { none: 0, observer: 0, minor: 0.4, active: 1, decisive: 1.3 };
/** Falhas também ensinam (um pouco menos). */
export const OUTCOME_FACTOR: Record<Outcome, number> = { failure: 0.6, partial: 0.85, success: 1, exceptional: 1.2 };

export const experiencePoints = (complexity: number, participation: Participation, outcome: Outcome) =>
  Math.pow(complexity, 1.3) * 10 * PARTICIPATION_FACTOR[participation] * OUTCOME_FACTOR[outcome];

export interface ExperienceInput {
  id: string;
  category: ExperienceCategoryId;
  situation: string;
  complexity: number;
  participation: Participation;
  outcome: Outcome;
  learning: string;
  eventRef: string;
  date: GameDate | null;
}

export function recordExperience(
  list: readonly ExperienceRecord[],
  input: ExperienceInput,
): { ok: true; list: ExperienceRecord[]; record: ExperienceRecord } | { ok: false; code: string; message: string } {
  const points = experiencePoints(input.complexity, input.participation, input.outcome);
  if (points <= 0)
    return { ok: false, code: 'no-participation', message: 'Estar presente sem participação efetiva não gera experiência.' };
  if (list.some((r) => r.id === input.id)) return { ok: false, code: 'duplicate-experience', message: 'Experiência já registrada.' };
  const parsed = experienceRecordSchema.safeParse({ ...input, pointsCenti: Math.round(points * 100) });
  if (!parsed.success) return { ok: false, code: 'invalid-experience', message: `Registro inválido: ${parsed.error.issues[0]?.message ?? ''}` };
  return { ok: true, list: [...list, parsed.data], record: parsed.data };
}

/** Experiência acumulada por treino: um registro agrupado por categoria (evita milhares de linhas). */
export function addTrainingExperience(
  list: readonly ExperienceRecord[],
  category: ExperienceCategoryId,
  points: number,
  date: GameDate | null,
): ExperienceRecord[] {
  if (!(points > 0)) return [...list];
  const id = `exp:training:${category}`;
  const existing = list.find((r) => r.id === id);
  if (existing) return list.map((r) => (r.id === id ? { ...r, pointsCenti: r.pointsCenti + Math.round(points * 100), date } : r));
  return [
    ...list,
    {
      id, category, situation: 'Treino regular (agrupado)', complexity: 1, participation: 'active', outcome: 'success',
      learning: 'Experiência acumulada em sessões de treino', eventRef: 'training', pointsCenti: Math.round(points * 100), date,
    },
  ];
}

export const experienceTotal = (list: readonly ExperienceRecord[], categories?: readonly ExperienceCategoryId[]) =>
  list.reduce((s, r) => (!categories || categories.includes(r.category) ? s + r.pointsCenti / 100 : s), 0);

/** Escala de avaliação: K × √pontos (sublinear). */
export const experienceScore = (points: number) => EvaluationRules.experienceScale * Math.sqrt(Math.max(0, points));
