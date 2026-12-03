/**
 * Personagem genérico do motor (protagonista, NPC ou personagem de teste — mesmas regras).
 * `traits` vem do registro de criação (fonte única: talentos, afinidades, potencial e valores
 * iniciais não são duplicados no estado mecânico). `mechanics` é o estado mutável persistido.
 */
import { ATTRIBUTE_IDS, type AttributeId, type AffinityAreaId, type POTENTIAL_IDS, type MANIFESTATION_IDS } from '@/types/creationEnums';
import {
  AttributeRules,
  DifficultyRules,
  FIXED_SCALE,
  MECHANICS_RULES_VERSION,
  ProgressionRules,
} from '@/data/rules/mechanicsRules';
import { talentMechanics, type TalentEffect } from '@/data/rules/talentEffects';
import type { CampaignRules } from '@/services/validation/creationSchemas';
import { MECHANICS_SCHEMA_VERSION, type CharacterMechanics, type MechanicsRulesConfig } from '@/services/validation/mechanicsSchemas';
import type { GameDate } from '@/types/domain';
import { initialRngState } from './random';

export type PotentialTier = (typeof POTENTIAL_IDS)[number];
export type Manifestation = (typeof MANIFESTATION_IDS)[number];

export interface CharacterTraits {
  initialAttributes: Record<AttributeId, number>;
  potential: { tier: PotentialTier; customCeiling: number | null };
  affinities: { general: number; areas: Record<AffinityAreaId, number> };
  talents: ReadonlyArray<{ definitionId: string; manifestation: Manifestation; source: 'catalog' | 'custom' | 'hidden-random' }>;
}

export interface EngineCharacter {
  id: string;
  kind: 'protagonist' | 'npc' | 'fixture';
  name: string;
  traits: CharacterTraits;
  mechanics: CharacterMechanics;
}

export interface EngineContext {
  worldDate: GameDate | null;
}

export const attributeRecord = <T,>(fn: (id: AttributeId) => T): Record<AttributeId, T> =>
  Object.fromEntries(ATTRIBUTE_IDS.map((a) => [a, fn(a)])) as Record<AttributeId, T>;

/** Configuração mecânica derivada das regras da campanha (velocidade ≠ dificuldade). */
export function rulesConfigFromCampaign(rules: Pick<CampaignRules, 'progression' | 'difficulty'>): MechanicsRulesConfig {
  return {
    progressionSpeed: ProgressionRules.speed[rules.progression],
    fatigueScale: DifficultyRules.fatigueScale[rules.difficulty],
    recoveryScale: DifficultyRules.recoveryScale[rules.difficulty],
    riskScale: DifficultyRules.riskScale[rules.difficulty],
    prerequisiteRigor: DifficultyRules.prerequisiteRigor[rules.difficulty],
  };
}

export const NEUTRAL_RULES_CONFIG: MechanicsRulesConfig = rulesConfigFromCampaign({ progression: 'normal', difficulty: 'normal' });

/** Teto natural do potencial (null = sem teto de game design). */
export function potentialCeiling(potential: CharacterTraits['potential']): number | null {
  if (potential.tier === 'custom') return potential.customCeiling;
  return ProgressionRules.potentialCeilings[potential.tier];
}

/**
 * Limite natural de um atributo: sobrescrita individual > teto do potencial. Nunca abaixo do
 * valor inicial (personagens de modos livres podem começar acima do teto comum).
 */
export function attributeCeiling(c: Pick<EngineCharacter, 'traits' | 'mechanics'>, attr: AttributeId): number | null {
  const override = c.mechanics.ceilingOverrides[attr];
  let ceiling = override !== undefined ? override : potentialCeiling(c.traits.potential);
  if (attr === 'luck') ceiling = ceiling === null ? AttributeRules.luck.naturalCeiling : Math.min(ceiling, AttributeRules.luck.naturalCeiling);
  if (ceiling === null) return null;
  return Math.min(AttributeRules.techMax, Math.max(ceiling, c.traits.initialAttributes[attr] ?? 0));
}

const MANIFEST_STRENGTH: Record<Manifestation, number> = { latent: 0, emerging: 0.5, manifested: 1 };

/** Efeitos de talentos ativos, já escalados pela manifestação. Personalizados: pendentes. */
export function activeTalentEffects(traits: CharacterTraits): Array<{ definitionId: string; strength: number; effect: TalentEffect }> {
  const out: Array<{ definitionId: string; strength: number; effect: TalentEffect }> = [];
  for (const t of traits.talents) {
    if (t.source === 'custom') continue;
    const strength = MANIFEST_STRENGTH[t.manifestation];
    const mech = talentMechanics(t.definitionId);
    if (!mech || strength === 0) continue;
    for (const effect of mech.effects) out.push({ definitionId: t.definitionId, strength, effect });
  }
  return out;
}

/** Escala um multiplicador pela força (0,5 de 1,2 = 1,1). */
export const scaledMultiplier = (m: number, strength: number) => 1 + (m - 1) * strength;

export function capabilities(traits: CharacterTraits): string[] {
  return activeTalentEffects(traits).flatMap((e) => (e.effect.type === 'capability' ? [e.effect.capabilityId] : []));
}

export interface InitialMechanicsInput {
  characterId: string;
  seed: string;
  initialAttributes: Record<AttributeId, number>;
  rulesConfig: MechanicsRulesConfig;
  date: GameDate | null;
}

/** Estado mecânico inicial: base = valor inicial, sem progresso, sem conhecimento inventado. */
export function createInitialMechanics(input: InitialMechanicsInput): CharacterMechanics {
  const base: CharacterMechanics = {
    schemaVersion: MECHANICS_SCHEMA_VERSION,
    characterId: input.characterId,
    rulesVersion: MECHANICS_RULES_VERSION,
    rulesConfig: input.rulesConfig,
    rulesHistory: [],
    ceilingOverrides: {},
    learningSpeed: ProgressionRules.learningSpeed.default,
    attributes: attributeRecord((a) => ({ units: Math.round((input.initialAttributes[a] ?? 0) * FIXED_SCALE), pending: 0 })),
    modifiers: [],
    vitals: { energyCenti: 0, healthCenti: 0, fatigue: { physical: 0, mental: 0, magical: 0 }, sustained: [], injuries: [], conditions: [] },
    familiarity: {},
    knowledge: [],
    experience: [],
    evidence: [],
    methods: [],
    history: { snapshots: [{ seq: 0, date: input.date, values: attributeRecord((a) => input.initialAttributes[a] ?? 0) }], rankChanges: [] },
    events: [],
    processedOperations: [],
    rng: initialRngState(input.seed, input.characterId),
    seq: 0,
  };
  return base;
}
