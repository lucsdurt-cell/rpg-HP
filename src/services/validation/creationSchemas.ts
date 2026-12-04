/**
 * Schemas Zod da criação de personagem e da campanha (fonte única dos tipos).
 * Textos do jogador são dados puros: nunca interpretados como HTML/JS.
 * Toda estrutura persistida possui versão para migrações futuras (etapa 5).
 */
import { z } from 'zod';
import { narrativeStateSchema } from './narrativeSchemas';
import { socialStateSchema } from './socialSchemas';
import { historyStateSchema } from './historySchemas';
import { schoolStateSchema } from './schoolSchemas';
import * as E from '@/types/creationEnums';
import { gameDateSchema } from './dateSchema';
import { characterMechanicsSchema } from './mechanicsSchemas';
import { timeStateSchema } from './timeSchemas';

export const DRAFT_VERSION = 1;
/** v2 (etapa 3): estado mecânico do protagonista em `state.mechanics`. Migração v1→v2 em services/storage/campaignMigrations.ts. */
export const CAMPAIGN_SCHEMA_VERSION = 4;
/** Versão das regras de jogo usadas ao criar a campanha. */
export const RULES_VERSION = '0.4.0';

export const TEXT_SHORT = 80;
export const TEXT_MEDIUM = 240;
export const TEXT_LONG = 2000;
/** Limite técnico seguro para atributos (bem abaixo de Number.MAX_SAFE_INTEGER). */
export const ATTRIBUTE_TECH_MAX = 9999;
/** Limite técnico de valores monetários em nuques. */
export const MONEY_TECH_MAX = 1_000_000_000_000;

const enumOf = <T extends readonly [string, ...string[]]>(values: T) => z.enum(values);
const short = z.string().max(TEXT_SHORT);
const medium = z.string().max(TEXT_MEDIUM);
const long = z.string().max(TEXT_LONG);
const id = z.string().min(1).max(64).regex(/^[a-z0-9][a-z0-9-]*$/i, 'Identificador inválido');
const knuts = z.number().int().min(0).max(MONEY_TECH_MAX);

export { gameDateSchema };
export type CreationDate = z.infer<typeof gameDateSchema>;

// Regras da campanha ---------------------------------------------------------------
export const talentSelectionRulesSchema = z.object({
  system: enumOf(E.TALENT_SELECTION_IDS),
  budget: z.number().int().min(0).max(100),
  min: z.number().int().min(0).max(20),
  max: z.number().int().min(0).max(20),
  allowRare: z.boolean(),
  allowCustom: z.boolean(),
  allowNone: z.boolean(),
  allowExceptionalCombos: z.boolean(),
  allowLatent: z.boolean(),
});

export const campaignRulesSchema = z.object({
  progression: enumOf(E.PROGRESSION_IDS),
  difficulty: enumOf(E.DIFFICULTY_IDS),
  canonFidelity: enumOf(E.CANON_FIDELITY_IDS),
  historyChanges: enumOf(E.HISTORY_CHANGE_IDS),
  mortality: enumOf(E.MORTALITY_IDS),
  aging: enumOf(E.AGING_IDS),
  economy: enumOf(E.ECONOMY_IDS),
  relationships: enumOf(E.RELATIONSHIP_DEPTH_IDS),
  npcAutonomy: enumOf(E.NPC_AUTONOMY_IDS),
  eventFrequency: enumOf(E.EVENT_FREQUENCY_IDS),
  originalMagic: enumOf(E.ORIGINAL_MAGIC_IDS),
  customTalents: z.enum(['allowed', 'disabled']),
  metaKnowledge: enumOf(E.META_KNOWLEDGE_IDS),
  metaKnowledgeOrigin: medium,
  spoilers: enumOf(E.SPOILER_IDS),
  saving: enumOf(E.SAVING_IDS),
  narrativeFreedom: enumOf(E.NARRATIVE_FREEDOM_IDS),
  persistentInjuries: z.boolean(),
  limitedResources: z.boolean(),
  allowFantasticAppearance: z.boolean(),
  allowUnusualOrigins: z.boolean(),
  allowCustomAttributes: z.boolean(),
  allowUnlimitedPotential: z.boolean(),
  /** Sempre falso: potencial ilimitado nunca implica crescimento exponencial. */
  exponentialGrowth: z.literal(false),
  attributeMin: z.number().int().min(0).max(ATTRIBUTE_TECH_MAX),
  attributeMax: z.number().int().min(1).max(ATTRIBUTE_TECH_MAX),
  pointBuyBudget: z.number().int().min(0).max(1000),
  talentSelection: talentSelectionRulesSchema,
});
export type CampaignRules = z.infer<typeof campaignRulesSchema>;

export const narrativePreferencesSchema = z.object({
  detail: enumOf(E.NARRATIVE_DETAIL_IDS),
  style: enumOf(E.NARRATIVE_STYLE_IDS),
  customStyle: short,
  dialogues: enumOf(E.DIALOGUE_IDS),
  pacing: enumOf(E.PACING_IDS),
  choices: enumOf(E.CHOICE_AMOUNT_IDS),
  perspective: enumOf(E.PERSPECTIVE_IDS),
});
export type NarrativePreferences = z.infer<typeof narrativePreferencesSchema>;

export const campaignSetupSchema = z.object({
  name: short,
  modeId: enumOf(E.CAMPAIGN_MODE_IDS),
  /** true quando o jogador editou regras depois de aplicar o modo. */
  modeModified: z.boolean(),
  eraId: enumOf(E.ERA_IDS),
  customEraLabel: short,
  rules: campaignRulesSchema,
  narrative: narrativePreferencesSchema,
  showAdvanced: z.boolean(),
});

// Identidade e aparência -------------------------------------------------------------
export const identitySchema = z.object({
  firstName: short,
  lastName: short,
  nickname: short,
  gender: enumOf(E.GENDER_IDS),
  customGender: short,
  pronouns: enumOf(E.PRONOUN_IDS),
  customPronouns: short,
  nationalityId: id,
  birthCountryId: id,
  birthCity: short,
  residence: short,
  primaryLanguage: short,
  additionalLanguages: z.array(short).max(12),
  nameCultureId: id,
});
export type CharacterIdentity = z.infer<typeof identitySchema>;

export const physicalFeaturesSchema = z.object({
  eyeColor: enumOf(E.EYE_COLOR_IDS),
  heterochromia: z.boolean(),
  secondEyeColor: enumOf(E.EYE_COLOR_IDS),
  eyeShape: enumOf(E.EYE_SHAPE_IDS),
  hairColor: enumOf(E.HAIR_COLOR_IDS),
  hairLength: enumOf(E.HAIR_LENGTH_IDS),
  hairStyle: enumOf(E.HAIR_STYLE_IDS),
  hairTexture: enumOf(E.HAIR_TEXTURE_IDS),
  skinTone: enumOf(E.SKIN_TONE_IDS),
  faceShape: enumOf(E.FACE_SHAPE_IDS),
  /** Altura em centímetros (opcional). */
  heightCm: z.number().int().min(40).max(260).nullable(),
  build: enumOf(E.BUILD_IDS),
  birthmarks: short,
  freckles: z.boolean(),
  scars: short,
  unusualFeatures: medium,
  description: long,
});
export type PhysicalFeatures = z.infer<typeof physicalFeaturesSchema>;

export const portraitSchema = z.object({
  kind: enumOf(E.PORTRAIT_KIND_IDS),
  presetId: short,
  /** Chave do blob no IndexedDB (somente para kind = upload). */
  uploadKey: short,
});
export type PortraitChoice = z.infer<typeof portraitSchema>;

// Origem e família ------------------------------------------------------------------
export const familyMemberSchema = z.object({
  id,
  firstName: short,
  lastName: short,
  kinship: enumOf(E.KINSHIP_IDS),
  birthDate: gameDateSchema.nullable(),
  nationalityId: id,
  occupation: short,
  magicalStatus: enumOf(E.MAGICAL_STATUS_IDS),
  personalitySummary: medium,
  lifeStatus: enumOf(E.LIFE_STATUS_IDS),
  bond: enumOf(E.BOND_IDS),
  description: medium,
});
export type FamilyMember = z.infer<typeof familyMemberSchema>;

export const socioeconomicSchema = z.object({
  level: enumOf(E.SOCIOECONOMIC_IDS),
  customLabel: short,
  /** Valores em nuques (menor unidade). Interpretação econômica: etapa 16. */
  familyWealthKnuts: knuts,
  familyIncomeKnutsPerMonth: knuts,
  personalMoneyKnuts: knuts,
  accessibleResources: medium,
});

export const originSchema = z.object({
  ancestry: enumOf(E.ANCESTRY_IDS),
  ancestryDetail: medium,
  conditions: z.array(enumOf(E.FAMILY_CONDITION_IDS)).max(E.FAMILY_CONDITION_IDS.length),
  climate: enumOf(E.FAMILY_CLIMATE_IDS),
  customClimate: short,
  familySetup: enumOf(E.FAMILY_SETUP_IDS),
  members: z.array(familyMemberSchema).max(30),
  socioeconomic: socioeconomicSchema,
});

// Personalidade -------------------------------------------------------------------
const traitValue = z.number().int().min(0).max(100);
export const personalitySchema = z.object({
  archetypeId: enumOf(E.ARCHETYPE_IDS),
  traits: z.record(enumOf(E.TRAIT_IDS), traitValue),
  values: z.array(enumOf(E.VALUE_IDS)).max(E.VALUE_IDS.length),
  customValues: z.array(short).max(6),
  fears: z.array(enumOf(E.FEAR_IDS)).max(E.FEAR_IDS.length),
  customFear: short,
});
export type PersonalityProfile = z.infer<typeof personalitySchema>;

// Talentos, afinidades, potencial, atributos ------------------------------------------
export const customTalentSchema = z.object({
  id,
  name: z.string().min(1).max(TEXT_SHORT),
  description: medium,
  origin: short,
  desiredEffect: medium,
  limitations: medium,
  rarity: enumOf(E.RARITY_IDS),
  manifestationCondition: medium,
});
export type CustomTalent = z.infer<typeof customTalentSchema>;

export const talentPickSchema = z.object({
  definitionId: id,
  /** Latente: existe, mas não foi descoberto pelo personagem. */
  latent: z.boolean(),
});

export const talentsSchema = z.object({
  picks: z.array(talentPickSchema).max(20),
  custom: z.array(customTalentSchema).max(10),
  /** Talentos ocultos sorteados na criação da campanha (nomes não exibidos). */
  hiddenRandomCount: z.number().int().min(0).max(3),
});

const affinityLevel = z.number().int().min(-2).max(2);
export const affinitiesSchema = z.object({
  general: affinityLevel,
  areas: z.record(enumOf(E.AFFINITY_AREA_IDS), affinityLevel),
});
export type MagicalAffinityProfile = z.infer<typeof affinitiesSchema>;

export const potentialSchema = z.object({
  tier: enumOf(E.POTENTIAL_IDS),
  /** Personalizado: teto absoluto (null = sem teto). */
  customCeiling: z.number().int().min(1).max(ATTRIBUTE_TECH_MAX).nullable(),
  customNotes: medium,
});
export type PotentialProfile = z.infer<typeof potentialSchema>;

const attributeValue = z.number().int().min(0).max(ATTRIBUTE_TECH_MAX);
export const attributesSchema = z.object({
  method: enumOf(E.ATTRIBUTE_METHOD_IDS),
  values: z.record(enumOf(E.ATTRIBUTE_IDS), attributeValue),
});
export type InitialAttributes = z.infer<typeof attributesSchema>;

export const knowledgeSchema = z.object({
  level: enumOf(E.KNOWLEDGE_LEVEL_IDS),
  subjects: medium,
  spells: medium,
  experiences: medium,
  muggleKnowledge: medium,
  schooling: medium,
  profession: medium,
});
export type InitialKnowledge = z.infer<typeof knowledgeSchema>;

// Contexto -------------------------------------------------------------------------
export const contextSchema = z.object({
  birthDate: gameDateSchema,
  startDate: gameDateSchema,
  schoolId: enumOf(E.SCHOOL_IDS),
  customSchool: short,
  housePreference: enumOf(E.HOUSE_PREFERENCE_IDS),
  directHouse: enumOf(E.HOUSE_IDS).nullable(),
  scenarioId: enumOf(E.SCENARIO_IDS),
  customLocation: short,
  motivations: z.array(enumOf(E.MOTIVATION_IDS)).max(E.MOTIVATION_IDS.length),
  customMotivation: short,
  initialGoals: medium,
  wand: z.object({ status: enumOf(E.WAND_STATUS_IDS), description: medium }),
  patronus: z.object({ status: enumOf(E.PATRONUS_STATUS_IDS), form: short }),
  animagus: z.object({ status: enumOf(E.ANIMAGUS_STATUS_IDS), form: short }),
  companion: z.object({ status: enumOf(E.COMPANION_STATUS_IDS), species: short, name: short }),
});

// Rascunho completo -----------------------------------------------------------------
export const creationDraftSchema = z.object({
  draftVersion: z.literal(DRAFT_VERSION),
  generatorVersion: z.number().int().min(1),
  seed: z.string().min(1).max(64),
  presetId: short,
  step: enumOf(E.CREATION_STEP_IDS),
  updatedAt: z.string(),
  locks: z.record(enumOf(E.GENERATOR_LOCK_IDS), z.boolean()),
  campaign: campaignSetupSchema,
  identity: identitySchema,
  appearance: z.object({ features: physicalFeaturesSchema, portrait: portraitSchema }),
  origin: originSchema,
  personality: personalitySchema,
  talents: talentsSchema,
  affinities: affinitiesSchema,
  potential: potentialSchema,
  attributes: attributesSchema,
  knowledge: knowledgeSchema,
  context: contextSchema,
});
export type CharacterCreationDraft = z.infer<typeof creationDraftSchema>;

// Campanha persistida --------------------------------------------------------------
export const characterTalentSchema = z.object({
  instanceId: id,
  /** Definição do catálogo ou id do talento personalizado. */
  definitionId: id,
  source: z.enum(['catalog', 'custom', 'hidden-random']),
  exists: z.literal(true),
  known: z.boolean(),
  manifestation: enumOf(E.MANIFESTATION_IDS),
  /** Domínio: sempre "none" na criação. Progressão: etapas 3 e 11. */
  mastery: z.literal('none'),
  /** structured: efeitos aplicados pelo motor; future-stage: só registrados; pending-validation: personalizado. */
  effectsStatus: z.enum(['structured', 'future-stage', 'pending-validation']),
  history: z.array(z.object({ date: gameDateSchema, event: short })),
});
export type CharacterTalent = z.infer<typeof characterTalentSchema>;

export const appearanceStateSchema = z.object({
  original: physicalFeaturesSchema,
  current: physicalFeaturesSchema,
  temporaryChanges: z.array(z.object({ id, description: medium })),
  permanentChanges: z.array(z.object({ id, description: medium })),
});

export const protagonistSchema = z.object({
  id,
  schemaVersion: z.literal(CAMPAIGN_SCHEMA_VERSION),
  kind: z.literal('protagonist'),
  identity: identitySchema,
  birthDate: gameDateSchema,
  appearance: appearanceStateSchema,
  portrait: portraitSchema,
  origin: originSchema.omit({ members: true }),
  personality: personalitySchema,
  motivations: z.object({ ids: z.array(enumOf(E.MOTIVATION_IDS)), custom: short, initialGoals: medium }),
  talents: z.array(characterTalentSchema),
  customTalentDefinitions: z.array(customTalentSchema),
  affinities: affinitiesSchema,
  potential: potentialSchema,
  attributes: z.record(enumOf(E.ATTRIBUTE_IDS), attributeValue),
  knowledge: knowledgeSchema,
  education: z.object({
    schoolId: enumOf(E.SCHOOL_IDS),
    customSchool: short,
    housePreference: enumOf(E.HOUSE_PREFERENCE_IDS),
    desiredHouse: enumOf(E.HOUSE_IDS).nullable(),
    /** Casa efetivamente atribuída: null até a seleção narrativa. */
    assignedHouse: enumOf(E.HOUSE_IDS).nullable(),
  }),
  wand: z.object({ status: enumOf(E.WAND_STATUS_IDS), description: medium }),
  patronus: z.object({ status: enumOf(E.PATRONUS_STATUS_IDS), form: short, canCast: z.literal(false) }),
  animagus: z.object({ status: enumOf(E.ANIMAGUS_STATUS_IDS), form: short, canTransform: z.boolean() }),
  companionPreference: z.object({ status: enumOf(E.COMPANION_STATUS_IDS), species: short, name: short }),
  learnedSpells: z.array(id).max(0),
  masteredSpecializations: z.array(id).max(0),
});
export type ProtagonistRecord = z.infer<typeof protagonistSchema>;

export const familyRelationshipSchema = z.object({
  id,
  fromId: id,
  toId: id,
  kinship: enumOf(E.KINSHIP_IDS),
  bond: enumOf(E.BOND_IDS),
});
export type FamilyRelationship = z.infer<typeof familyRelationshipSchema>;

export const initialContextSchema = z.object({
  scenarioId: enumOf(E.SCENARIO_IDS),
  locationLabel: short,
  startDate: gameDateSchema,
  /** Idade e situação escolar NÃO são armazenadas: sempre derivadas das datas. */
  eraId: enumOf(E.ERA_IDS),
  knowledgeLevel: enumOf(E.KNOWLEDGE_LEVEL_IDS),
  familyClimate: enumOf(E.FAMILY_CLIMATE_IDS),
  notes: z.array(medium),
});
export type InitialContext = z.infer<typeof initialContextSchema>;

export const campaignSchema = z.object({
  id,
  schemaVersion: z.literal(CAMPAIGN_SCHEMA_VERSION),
  rulesVersion: z.string(),
  generatorVersion: z.number().int(),
  name: z.string().min(1).max(TEXT_SHORT),
  createdAt: z.string(),
  updatedAt: z.string(),
  seed: z.string().min(1).max(64),
  status: z.literal('initialized'),
  protagonistId: id,
  settings: z.object({
    modeId: enumOf(E.CAMPAIGN_MODE_IDS),
    modeModified: z.boolean(),
    eraId: enumOf(E.ERA_IDS),
    customEraLabel: short,
    rules: campaignRulesSchema,
    narrative: narrativePreferencesSchema,
  }),
  world: z.object({ startDate: gameDateSchema, currentDate: gameDateSchema }),
  state: z.object({
    protagonist: protagonistSchema,
    family: z.array(familyMemberSchema),
    relationships: z.array(familyRelationshipSchema),
    /** Estado mecânico do protagonista (atributos em ponto fixo, vitais, conhecimento…). */
    mechanics: characterMechanicsSchema,
    /** Relógio do mundo, agenda, rotinas, projetos, acontecimentos e histórico agregado (etapa 4). */
    time: timeStateSchema,
    /**
     * Estado do mestre narrativo (etapa 6). OPCIONAL e versionado à parte: campanhas anteriores
     * continuam válidas sem migração (ausente = narrativa ainda não iniciada).
     */
    narrative: narrativeStateSchema.optional(),
    /**
     * Linha temporal da campanha (etapa 8). OPCIONAL e versionada à parte (`HISTORY_SCHEMA_VERSION`):
     * ausente = inicializada na primeira sincronização pela data de início, sem migração.
     */
    history: historyStateSchema.optional(),
    /**
     * Vida social e autonomia dos NPCs (etapa 9). OPCIONAL e versionada à parte
     * (`SOCIAL_SCHEMA_VERSION`): ausente = criada na primeira sincronização, sem migração.
     */
    social: socialStateSchema.optional(),
    /**
     * Vida escolar (etapa 10). OPCIONAL e versionada à parte (`SCHOOL_SCHEMA_VERSION`): criada na
     * primeira sincronização na data atual, sem notas inventadas para anos anteriores.
     */
    school: schoolStateSchema.optional(),
  }),
  initialContext: initialContextSchema,
  /** Cópia imutável do estado de criação (histórico; nunca é a fonte do estado atual). */
  initialSnapshot: z.string(),
});
export type CampaignRecord = z.infer<typeof campaignSchema>;
