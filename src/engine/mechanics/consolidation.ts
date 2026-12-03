/**
 * Consolidação do aprendizado: parte do esforço de cada treino fica pendente e só vira
 * atributo permanente com eventos de consolidação (sono, revisão, repetição espaçada,
 * aplicação prática, correção de erros). Funções puras; a etapa 4 liga isso ao calendário.
 */
import { ATTRIBUTE_IDS, type AttributeId } from '@/types/creationEnums';
import { ConsolidationRules, FIXED_SCALE } from '@/data/rules/mechanicsRules';
import type { CharacterMechanics } from '@/services/validation/mechanicsSchemas';
import { activeTalentEffects, attributeCeiling, type EngineCharacter } from './character';
import { fatigueValue } from './attributes';
import { gainUnits } from './curve';

export type ConsolidationKind = keyof typeof ConsolidationRules.events;
export type ConsolidationQuality = keyof typeof ConsolidationRules.quality;

export interface ConsolidationResult {
  mechanics: CharacterMechanics;
  converted: Partial<Record<AttributeId, number>>;
  efficiency: number;
}

export function consolidationEfficiency(c: Pick<EngineCharacter, 'traits' | 'mechanics'>, kind: ConsolidationKind, quality: ConsolidationQuality): number {
  const ev = ConsolidationRules.events[kind];
  const mental = fatigueValue(c.mechanics, 'mental');
  const fatigueFactor = 1 - (1 - ConsolidationRules.mentalFatigueFloor) * (mental / 100);
  let talent = 0;
  for (const { effect, strength } of activeTalentEffects(c.traits)) if (effect.type === 'consolidation') talent += effect.efficiencyBonus * strength;
  return Math.min(1.1, ev.efficiency * ConsolidationRules.quality[quality] * fatigueFactor + talent);
}

export function consolidate(
  c: Pick<EngineCharacter, 'traits' | 'mechanics'>,
  kind: ConsolidationKind,
  quality: ConsolidationQuality,
  /** Horas de sono (somente kind = sleep): sono curto consolida menos. */
  sleepHours?: number,
): ConsolidationResult {
  const m = c.mechanics;
  const durationFactor = kind === 'sleep' && sleepHours !== undefined ? Math.min(1, sleepHours / ConsolidationRules.sleepReferenceHours) : 1;
  const fraction = ConsolidationRules.events[kind].fraction * durationFactor;
  const efficiency = consolidationEfficiency(c, kind, quality);
  const attributes = { ...m.attributes };
  const converted: Partial<Record<AttributeId, number>> = {};
  for (const a of ATTRIBUTE_IDS) {
    const s = attributes[a];
    if (s.pending <= 0) continue;
    const taken = Math.floor(s.pending * fraction);
    const effort = (taken / FIXED_SCALE) * efficiency;
    const gain = gainUnits(s.units, effort, attributeCeiling(c, a));
    attributes[a] = { units: s.units + gain, pending: s.pending - taken };
    if (gain > 0) converted[a] = gain / FIXED_SCALE;
  }
  return { mechanics: { ...m, attributes }, converted, efficiency };
}
