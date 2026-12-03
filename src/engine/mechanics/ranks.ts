/**
 * Rank geral: SEMPRE calculado (nunca armazenado). Separa patamar numérico, rank
 * consolidado e requisitos qualitativos (cumpridos/pendentes). Rank ≠ poder de combate.
 */
import {
  EVIDENCE_LEVEL_IDS,
  RANK_IDS,
  RANK_MEANING,
  RANK_REQUIREMENTS,
  RANK_THRESHOLDS,
  type QualitativePath,
  type RankCondition,
  type RankId,
} from '@/data/rules/rankRules';
import type { CharacterMechanics } from '@/services/validation/mechanicsSchemas';
import { consolidatedTotal } from './attributes';
import type { EngineCharacter } from './character';
import { experienceTotal } from './experience';
import { knowledgeStage, stageRank } from './knowledge';

/** Patamar numérico para um total (abaixo de 12 também é E: é o piso da escala). */
export function numericTier(total: number): RankId {
  let tier: RankId = 'E';
  for (const r of RANK_IDS) if (total >= RANK_THRESHOLDS[r]) tier = r;
  return tier;
}

export const rankIndex = (r: RankId) => RANK_IDS.indexOf(r);

export interface ConditionStatus {
  label: string;
  met: boolean;
  progress: string;
}
export interface PathStatus {
  id: string;
  label: string;
  met: boolean;
  conditions: ConditionStatus[];
}

function evaluateCondition(m: CharacterMechanics, cond: RankCondition): ConditionStatus {
  if (cond.type === 'knowledge') {
    const count = m.knowledge.filter(
      (r) => (!cond.areas || cond.areas.includes(r.area)) && stageRank(knowledgeStage(r)) >= stageRank(cond.minStage),
    ).length;
    return { label: cond.label, met: count >= cond.minCount, progress: `${count}/${cond.minCount}` };
  }
  if (cond.type === 'experience') {
    const pts = experienceTotal(m.experience, cond.categories);
    return { label: cond.label, met: pts >= cond.minPoints, progress: `${Math.floor(pts)}/${cond.minPoints}` };
  }
  const minIdx = EVIDENCE_LEVEL_IDS.indexOf(cond.minLevel);
  const count = m.evidence.filter(
    (e) => e.kind === cond.kind && EVIDENCE_LEVEL_IDS.indexOf(e.level) >= minIdx && (!cond.areas || (e.area !== null && cond.areas.includes(e.area))),
  ).length;
  return { label: cond.label, met: count >= cond.minCount, progress: `${count}/${cond.minCount}` };
}

const evaluatePath = (m: CharacterMechanics, p: QualitativePath): PathStatus => {
  const conditions = p.conditions.map((c) => evaluateCondition(m, c));
  return { id: p.id, label: p.label, met: conditions.every((c) => c.met), conditions };
};

export interface RankRequirementStatus {
  rank: RankId;
  description: string;
  numericOnly: boolean;
  met: boolean;
  paths: PathStatus[];
}

export function qualitativeStatus(m: CharacterMechanics, rank: RankId): RankRequirementStatus {
  const req = RANK_REQUIREMENTS.find((r) => r.rank === rank);
  const paths = (req?.paths ?? []).map((p) => evaluatePath(m, p));
  return { rank, description: req?.description ?? '', numericOnly: paths.length === 0, met: paths.length === 0 || paths.some((p) => p.met), paths };
}

export interface RankView {
  total: number;
  numeric: RankId;
  consolidated: RankId;
  qualitativePending: boolean;
  next: RankId | null;
  nextThreshold: number | null;
  pointsRemaining: number | null;
  /** Progresso numérico dentro do intervalo atual (0–1). Não é garantia de promoção. */
  intervalProgress: number | null;
  /** Requisitos do próximo rank consolidado (o que falta para subir). */
  nextRequirements: RankRequirementStatus | null;
  summary: string;
}

/** Rank completo a partir do estado (total consolidado: temporários e equipamentos não contam). */
export function rankView(c: Pick<EngineCharacter, 'traits' | 'mechanics'>): RankView {
  const total = consolidatedTotal(c);
  return rankForTotal(c.mechanics, total);
}

export function rankForTotal(m: CharacterMechanics, total: number): RankView {
  const numeric = numericTier(total);
  let consolidated: RankId = 'E';
  for (const r of RANK_IDS) {
    if (rankIndex(r) > rankIndex(numeric)) break;
    if (!qualitativeStatus(m, r).met) break;
    consolidated = r;
  }
  const nIdx = rankIndex(numeric);
  const next = RANK_IDS[nIdx + 1] ?? null;
  const nextThreshold = next ? RANK_THRESHOLDS[next] : null;
  const lower = RANK_THRESHOLDS[numeric];
  const intervalProgress = nextThreshold === null ? null : Math.min(1, Math.max(0, (total - lower) / (nextThreshold - lower)));
  const pending = consolidated !== numeric;
  const nextConsolidated = RANK_IDS[rankIndex(consolidated) + 1];
  const summary = pending
    ? `Patamar numérico ${numeric}. Rank consolidado ${consolidated}. Requisitos qualitativos pendentes.`
    : `Rank ${consolidated} — ${RANK_MEANING[consolidated]}.`;
  return {
    total,
    numeric,
    consolidated,
    qualitativePending: pending,
    next,
    nextThreshold,
    pointsRemaining: nextThreshold === null ? null : Math.max(0, nextThreshold - total),
    intervalProgress,
    nextRequirements: nextConsolidated ? qualitativeStatus(m, nextConsolidated) : null,
    summary,
  };
}
