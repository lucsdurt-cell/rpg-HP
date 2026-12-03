/** Rascunho padrão (configuração recomendada) e aplicação de modos, épocas e predefinições. */
import { findArchetype } from '@/data/creation/archetypes';
import { rulesForMode, type CampaignModeId } from '@/data/creation/campaignModes';
import { findPreset } from '@/data/creation/characterPresets';
import { findEra } from '@/data/creation/eras';
import {
  DRAFT_VERSION,
  type CampaignRules,
  type CharacterCreationDraft,
} from '@/services/validation/creationSchemas';
import {
  AFFINITY_AREA_IDS,
  GENERATOR_LOCK_IDS,
  TRAIT_IDS,
  type ERA_IDS,
  type MOTIVATION_IDS,
} from '@/types/creationEnums';
import { attributesForMethod } from './attributes';
import { ageAt, birthDateForAge, daysInMonth, type SimpleDate } from './dates';
import { GENERATOR_VERSION, sectionRng } from './rng';

type Socio = CharacterCreationDraft['origin']['socioeconomic'];
type SocioLevel = Socio['level'];

import { KNUTS_PER_GALLEON } from './money';

export { KNUTS_PER_GALLEON, KNUTS_PER_SICKLE } from './money';

/** Valores iniciais por condição (game design provisório; economia real: etapa 16). */
const SOCIO_GALLEONS: Record<Exclude<SocioLevel, 'custom'>, [wealth: number, income: number, personal: number]> = {
  destitute: [0, 2, 0], poor: [10, 8, 1], humble: [60, 20, 3], middle: [400, 45, 8], comfortable: [1500, 90, 20],
  rich: [8000, 250, 60], 'very-rich': [40000, 800, 150], aristocratic: [150000, 2000, 300],
};

export function socioeconomicDefaults(level: SocioLevel, previous?: Socio): Socio {
  if (level === 'custom') return previous ? { ...previous, level } : socioeconomicDefaults('middle');
  const [w, i, p] = SOCIO_GALLEONS[level];
  return {
    level, customLabel: '', familyWealthKnuts: w * KNUTS_PER_GALLEON, familyIncomeKnutsPerMonth: i * KNUTS_PER_GALLEON,
    personalMoneyKnuts: p * KNUTS_PER_GALLEON, accessibleResources: previous?.accessibleResources ?? '',
  };
}

export const RECOMMENDED_START: SimpleDate = { year: 1991, month: 7, day: 24 };
export const RECOMMENDED_AGE = 11;

export const defaultTraits = () => Object.fromEntries(TRAIT_IDS.map((t) => [t, 50])) as CharacterCreationDraft['personality']['traits'];
const neutralAreas = () => Object.fromEntries(AFFINITY_AREA_IDS.map((a) => [a, 0])) as CharacterCreationDraft['affinities']['areas'];

export function createDefaultDraft(seed: string, now: Date = new Date()): CharacterCreationDraft {
  const rules = rulesForMode('canonical');
  const birthDate = birthDateForAge(RECOMMENDED_START, RECOMMENDED_AGE, 3, 15);
  return {
    draftVersion: DRAFT_VERSION,
    generatorVersion: GENERATOR_VERSION,
    seed,
    presetId: 'recommended',
    step: 'campanha',
    updatedAt: now.toISOString(),
    locks: Object.fromEntries(GENERATOR_LOCK_IDS.map((l) => [l, false])) as CharacterCreationDraft['locks'],
    campaign: {
      name: '', modeId: 'canonical', modeModified: false, eraId: 'harry-potter', customEraLabel: '', rules,
      narrative: { detail: 'balanced', style: 'balanced', customStyle: '', dialogues: 'moderate', pacing: 'adaptive', choices: 'moderate', perspective: 'second' },
      showAdvanced: false,
    },
    identity: {
      firstName: '', lastName: '', nickname: '', gender: 'unspecified', customGender: '', pronouns: 'unspecified', customPronouns: '',
      nationalityId: 'gb', birthCountryId: 'gb', birthCity: '', residence: '', primaryLanguage: 'Inglês', additionalLanguages: [], nameCultureId: 'british',
    },
    appearance: {
      features: {
        eyeColor: 'brown', heterochromia: false, secondEyeColor: 'brown', eyeShape: 'almond', hairColor: 'brown', hairLength: 'medium',
        hairStyle: 'loose', hairTexture: 'straight', skinTone: 'fair', faceShape: 'oval', heightCm: null, build: 'average',
        birthmarks: '', freckles: false, scars: '', unusualFeatures: '', description: '',
      },
      portrait: { kind: 'initials', presetId: '', uploadKey: '' },
    },
    origin: {
      ancestry: 'half-blood', ancestryDetail: '', conditions: [], climate: 'united', customClimate: '', familySetup: 'generated',
      members: [], socioeconomic: socioeconomicDefaults('middle'),
    },
    personality: { archetypeId: 'custom', traits: defaultTraits(), values: [], customValues: [], fears: [], customFear: '' },
    talents: { picks: [], custom: [], hiddenRandomCount: 0 },
    affinities: { general: 0, areas: neutralAreas() },
    potential: { tier: 'common', customCeiling: null, customNotes: '' },
    attributes: { method: 'balanced', values: attributesForMethod('balanced', { age: RECOMMENDED_AGE, rules }) },
    knowledge: { level: 'basic-society', subjects: '', spells: '', experiences: '', muggleKnowledge: '', schooling: '', profession: '' },
    context: {
      birthDate, startDate: { ...RECOMMENDED_START }, schoolId: 'hogwarts', customSchool: '', housePreference: 'sorting-hat', directHouse: null,
      scenarioId: 'receiving-letter', customLocation: '', motivations: [], customMotivation: '', initialGoals: '',
      wand: { status: 'none', description: '' }, patronus: { status: 'unknown', form: '' }, animagus: { status: 'no-interest', form: '' },
      companion: { status: 'none', species: '', name: '' },
    },
  };
}

export const draftAge = (d: CharacterCreationDraft) => ageAt(d.context.birthDate, d.context.startDate);

/** Aplica um modo: substitui as regras pela predefinição do modo (modeModified = false). */
export function applyMode(draft: CharacterCreationDraft, modeId: CampaignModeId): CharacterCreationDraft {
  const rules = rulesForMode(modeId);
  const next = { ...draft, campaign: { ...draft.campaign, modeId, modeModified: false, rules } };
  // Recalcula atributos dependentes de limites, exceto os definidos manualmente.
  if (draft.attributes.method !== 'custom' && draft.attributes.method !== 'random')
    next.attributes = { ...draft.attributes, values: attributesForMethod(draft.attributes.method, { age: draftAge(draft), rules }) };
  return next;
}

/** Altera uma regra individual. Fora do modo personalizado, marca o modo como modificado. */
export function updateRules(draft: CharacterCreationDraft, patch: Partial<CampaignRules>): CharacterCreationDraft {
  const rules: CampaignRules = { ...draft.campaign.rules, ...patch, exponentialGrowth: false };
  return { ...draft, campaign: { ...draft.campaign, rules, modeModified: draft.campaign.modeId !== 'custom' } };
}

/** Troca a época mantendo a idade: data inicial vai para o ano padrão da época. */
export function applyEra(draft: CharacterCreationDraft, eraId: (typeof ERA_IDS)[number]): CharacterCreationDraft {
  const era = findEra(eraId);
  if (!era) return draft;
  const age = draftAge(draft);
  const { month, day } = draft.context.startDate;
  const startDate = { year: era.defaultStartYear, month, day: Math.min(day, daysInMonth(era.defaultStartYear, month)) };
  const birthDate = birthDateForAge(startDate, Math.max(0, age), draft.context.birthDate.month, draft.context.birthDate.day);
  return { ...draft, campaign: { ...draft.campaign, eraId }, context: { ...draft.context, startDate, birthDate } };
}

/** Define a idade inicial alterando a data de nascimento (a idade nunca é armazenada). */
export function setAge(draft: CharacterCreationDraft, age: number): CharacterCreationDraft {
  const { month, day } = draft.context.birthDate;
  return { ...draft, context: { ...draft.context, birthDate: birthDateForAge(draft.context.startDate, age, month, day) } };
}

export function applyPreset(draft: CharacterCreationDraft, presetId: string): CharacterCreationDraft {
  const preset = findPreset(presetId);
  if (!preset) return draft;
  let next = applyMode({ ...draft, presetId }, preset.modeId);
  const rules = next.campaign.rules;
  const age = draftAge(next);
  next = {
    ...next,
    attributes: {
      method: preset.attributesMethod,
      values: attributesForMethod(preset.attributesMethod, { age, rules, rng: sectionRng(next.seed, 'attributes'), current: next.attributes.values }),
    },
    potential: { tier: preset.potentialTier, customCeiling: null, customNotes: '' },
  };
  if (preset.ancestry) next.origin = { ...next.origin, ancestry: preset.ancestry };
  if (preset.socioeconomic) next.origin = { ...next.origin, socioeconomic: socioeconomicDefaults(preset.socioeconomic, next.origin.socioeconomic) };
  if (preset.knowledgeLevel) next.knowledge = { ...next.knowledge, level: preset.knowledgeLevel };
  if (preset.archetypeId) next.personality = applyArchetype(next.personality, preset.archetypeId);
  if (preset.talents) next.talents = { ...next.talents, picks: preset.talents.map((definitionId) => ({ definitionId, latent: false })) };
  if (preset.motivations)
    next.context = { ...next.context, motivations: preset.motivations as (typeof MOTIVATION_IDS)[number][] };
  return next;
}

/** Arquétipo apenas preenche traços sugeridos; demais traços voltam ao neutro. */
export function applyArchetype(
  personality: CharacterCreationDraft['personality'],
  archetypeId: string,
): CharacterCreationDraft['personality'] {
  const arch = findArchetype(archetypeId);
  if (!arch) return personality;
  if (arch.id === 'custom') return { ...personality, archetypeId: 'custom' };
  return { ...personality, archetypeId: arch.id, traits: { ...defaultTraits(), ...arch.traits } };
}
