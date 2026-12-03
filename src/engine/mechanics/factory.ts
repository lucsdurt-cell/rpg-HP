/**
 * Montagem de personagens do motor: protagonista (a partir da campanha) e personagens de
 * teste FICTÍCIOS (laboratório e testes). Nenhum perfil canônico é criado aqui (etapa 7).
 */
import { AFFINITY_AREA_IDS, type AttributeId } from '@/types/creationEnums';
import type { CampaignRecord, CampaignRules, ProtagonistRecord } from '@/services/validation/creationSchemas';
import type { MechanicsRulesConfig } from '@/services/validation/mechanicsSchemas';
import type { GameDate } from '@/types/domain';
import {
  attributeRecord,
  createInitialMechanics,
  NEUTRAL_RULES_CONFIG,
  rulesConfigFromCampaign,
  type CharacterTraits,
  type EngineCharacter,
  type EngineContext,
} from './character';
import { toUnits } from './curve';
import { withFullVitals } from './vitals';

export interface TestCharacterSpec {
  id: string;
  name: string;
  /** Valores iniciais (criação). */
  initial?: Partial<Record<AttributeId, number>>;
  /** Valores base atuais (se diferentes dos iniciais: personagem já desenvolvido). */
  current?: Partial<Record<AttributeId, number>>;
  potential?: CharacterTraits['potential'];
  talents?: Array<{ definitionId: string; manifestation?: 'latent' | 'emerging' | 'manifested' }>;
  generalAffinity?: number;
  areaAffinities?: Partial<CharacterTraits['affinities']['areas']>;
  rules?: MechanicsRulesConfig;
  seed?: string;
}

export function buildTestCharacter(spec: TestCharacterSpec): EngineCharacter {
  const initial = attributeRecord((a) => spec.initial?.[a] ?? 1);
  const traits: CharacterTraits = {
    initialAttributes: initial,
    potential: spec.potential ?? { tier: 'unlimited', customCeiling: null },
    affinities: {
      general: spec.generalAffinity ?? 0,
      areas: { ...Object.fromEntries(AFFINITY_AREA_IDS.map((a) => [a, 0])), ...spec.areaAffinities } as CharacterTraits['affinities']['areas'],
    },
    talents: (spec.talents ?? []).map((t) => ({ definitionId: t.definitionId, manifestation: t.manifestation ?? 'manifested', source: 'catalog' as const })),
  };
  let mechanics = createInitialMechanics({ characterId: spec.id, seed: spec.seed ?? 'TEST', initialAttributes: initial, rulesConfig: spec.rules ?? NEUTRAL_RULES_CONFIG, date: null });
  if (spec.current) {
    const attributes = { ...mechanics.attributes };
    for (const [a, v] of Object.entries(spec.current) as Array<[AttributeId, number]>) attributes[a] = { units: toUnits(v), pending: 0 };
    mechanics = { ...mechanics, attributes };
  }
  const c: EngineCharacter = { id: spec.id, kind: 'fixture', name: spec.name, traits, mechanics };
  return { ...c, mechanics: withFullVitals(c) };
}

/** Traços do protagonista lidos do registro de criação (fonte única). */
export const protagonistTraits = (campaign: CampaignRecord): CharacterTraits => traitsOf(campaign.state.protagonist);

function traitsOf(p: ProtagonistRecord): CharacterTraits {
  return {
    initialAttributes: p.attributes,
    potential: { tier: p.potential.tier, customCeiling: p.potential.customCeiling },
    affinities: p.affinities,
    talents: p.talents.map((t) => ({ definitionId: t.definitionId, manifestation: t.manifestation, source: t.source })),
  };
}

/** Estado mecânico inicial do protagonista (energia e saúde cheias, fadiga zero, nada inventado). */
export function createProtagonistMechanics(
  protagonist: ProtagonistRecord,
  rules: CampaignRules,
  seed: string,
  date: GameDate | null,
) {
  const traits = traitsOf(protagonist);
  const mechanics = createInitialMechanics({
    characterId: protagonist.id,
    seed,
    initialAttributes: protagonist.attributes,
    rulesConfig: rulesConfigFromCampaign(rules),
    date,
  });
  return withFullVitals({ traits, mechanics });
}

export function engineCharacterFromCampaign(campaign: CampaignRecord): EngineCharacter {
  const p = campaign.state.protagonist;
  return {
    id: p.id,
    kind: 'protagonist',
    name: [p.identity.firstName, p.identity.lastName].filter(Boolean).join(' ') || 'Protagonista',
    traits: protagonistTraits(campaign),
    mechanics: campaign.state.mechanics,
  };
}

export const campaignContext = (campaign: CampaignRecord): EngineContext => ({ worldDate: campaign.world.currentDate });
