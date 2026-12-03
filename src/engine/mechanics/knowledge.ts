/**
 * Conhecimento ≠ atributo. Registros por área/assunto com progresso teórico e prático
 * separados; o estágio (exposição … domínio) é derivado, nunca armazenado.
 * Inteligência acelera a teoria, mas nenhum conhecimento surge sem estudo registrado.
 * Grimório e especializações completos: etapa 11.
 */
import { FIXED_SCALE, KnowledgeRules } from '@/data/rules/mechanicsRules';
import { KNOWLEDGE_STAGE_IDS, type KnowledgeStageId } from '@/data/rules/rankRules';
import type { KnowledgeAreaId } from '@/data/rules/knowledgeAreas';
import type { KnowledgeRecord } from '@/services/validation/mechanicsSchemas';
import type { GameDate } from '@/types/domain';
import { gainUnits, type CurveParams } from './curve';

export const KNOWLEDGE_CURVE: CurveParams = { K: KnowledgeRules.curveK, P: KnowledgeRules.curveP };

export const KNOWLEDGE_STAGE_LABEL: Record<KnowledgeStageId | 'none', string> = {
  none: 'Inexistente', exposure: 'Exposição inicial', comprehension: 'Compreensão', practice: 'Prática',
  consolidated: 'Aprendizado consolidado', consistent: 'Aplicação consistente', mastery: 'Domínio',
};

export const theoryPoints = (r: KnowledgeRecord) => r.theoryUnits / FIXED_SCALE;
export const practicePoints = (r: KnowledgeRecord) => r.practiceUnits / FIXED_SCALE;

export function knowledgeStage(r: KnowledgeRecord | undefined): KnowledgeStageId | 'none' {
  if (!r || (r.theoryUnits === 0 && r.practiceUnits === 0)) return 'none';
  const t = theoryPoints(r);
  const p = practicePoints(r);
  let stage: KnowledgeStageId = 'exposure';
  for (const s of ['comprehension', 'practice', 'consolidated', 'consistent', 'mastery'] as const) {
    const req = KnowledgeRules.stages[s];
    if (t >= req.theory && p >= req.practice) stage = s;
  }
  return stage;
}

export const stageRank = (s: KnowledgeStageId | 'none') => (s === 'none' ? -1 : KNOWLEDGE_STAGE_IDS.indexOf(s));

export const knowledgeId = (area: KnowledgeAreaId, subject: string) => `kn:${area}:${subject}`;

export interface KnowledgeGain {
  area: KnowledgeAreaId;
  subject: string;
  theoryEffort: number;
  practiceEffort: number;
  hours: number;
  date: GameDate | null;
  source: string;
}

export function applyKnowledgeGain(
  list: readonly KnowledgeRecord[],
  gain: KnowledgeGain,
): { list: KnowledgeRecord[]; record: KnowledgeRecord; before: KnowledgeStageId | 'none'; after: KnowledgeStageId | 'none' } {
  const id = knowledgeId(gain.area, gain.subject);
  const existing = list.find((r) => r.id === id);
  const base: KnowledgeRecord = existing ?? {
    id, area: gain.area, subject: gain.subject, theoryUnits: 0, practiceUnits: 0, experienceHours: 0,
    acquiredAt: gain.date, source: gain.source.slice(0, 120), prerequisites: [],
  };
  const record: KnowledgeRecord = {
    ...base,
    theoryUnits: base.theoryUnits + gainUnits(base.theoryUnits, gain.theoryEffort, null, KNOWLEDGE_CURVE),
    practiceUnits: base.practiceUnits + gainUnits(base.practiceUnits, gain.practiceEffort, null, KNOWLEDGE_CURVE),
    experienceHours: Math.round((base.experienceHours + gain.hours) * 100) / 100,
  };
  const next = existing ? list.map((r) => (r.id === id ? record : r)) : [...list, record];
  return { list: next, record, before: knowledgeStage(existing), after: knowledgeStage(record) };
}

/** Escala de conhecimento comparável a atributos (para avaliações): teoria + prática. */
export const knowledgeScore = (r: KnowledgeRecord) => theoryPoints(r) + practicePoints(r);
