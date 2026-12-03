/**
 * Modos de campanha = predefinições editáveis de UM único conjunto de regras.
 * Alterar uma regra depois de aplicar o modo marca `modeModified`.
 */
import type { CampaignRules } from '@/services/validation/creationSchemas';
import type { CAMPAIGN_MODE_IDS } from '@/types/creationEnums';

export type CampaignModeId = (typeof CAMPAIGN_MODE_IDS)[number];

export const BASE_RULES: CampaignRules = {
  progression: 'normal', difficulty: 'normal', canonFidelity: 'balanced', historyChanges: 'allowed',
  mortality: 'normal', aging: 'natural', economy: 'balanced', relationships: 'detailed', npcAutonomy: 'balanced',
  eventFrequency: 'normal', originalMagic: 'restricted', customTalents: 'disabled', metaKnowledge: 'player-only',
  metaKnowledgeOrigin: '', spoilers: 'hide-unknown', saving: 'normal', narrativeFreedom: 'balanced',
  persistentInjuries: false, limitedResources: false, allowFantasticAppearance: false, allowUnusualOrigins: false,
  allowCustomAttributes: false, allowUnlimitedPotential: true, exponentialGrowth: false,
  attributeMin: 1, attributeMax: 20, pointBuyBudget: 24,
  talentSelection: { system: 'balanced', budget: 6, min: 0, max: 4, allowRare: true, allowCustom: false, allowNone: true, allowExceptionalCombos: false, allowLatent: true },
};

const MODE_OVERRIDES: Record<CampaignModeId, Partial<CampaignRules>> = {
  canonical: { canonFidelity: 'strict', historyChanges: 'restricted' },
  alternate: { canonFidelity: 'flexible', historyChanges: 'allowed', allowUnusualOrigins: true,
    talentSelection: { ...BASE_RULES.talentSelection, budget: 8, allowExceptionalCombos: true } },
  sandbox: { canonFidelity: 'sandbox', difficulty: 'easy', originalMagic: 'free-custom', customTalents: 'allowed',
    allowFantasticAppearance: true, allowUnusualOrigins: true, allowCustomAttributes: true, attributeMax: 9999,
    talentSelection: { system: 'free', budget: 100, min: 0, max: 20, allowRare: true, allowCustom: true, allowNone: true, allowExceptionalCombos: true, allowLatent: true } },
  hardcore: { difficulty: 'hardcore', mortality: 'hardcore', saving: 'permanent', economy: 'realistic', relationships: 'realistic',
    persistentInjuries: true, limitedResources: true, pointBuyBudget: 18,
    talentSelection: { ...BASE_RULES.talentSelection, budget: 4, max: 3 } },
  custom: {},
};

export const MODE_RECOMMENDED_ERA: Record<CampaignModeId, string> = {
  canonical: 'harry-potter', alternate: 'harry-potter', sandbox: 'harry-potter', hardcore: 'harry-potter', custom: 'harry-potter',
};

/** Regras completas de um modo (cópia nova a cada chamada). */
export function rulesForMode(modeId: CampaignModeId): CampaignRules {
  const o = MODE_OVERRIDES[modeId];
  return {
    ...BASE_RULES,
    ...o,
    talentSelection: { ...(o.talentSelection ?? BASE_RULES.talentSelection) },
    exponentialGrowth: false,
  };
}
