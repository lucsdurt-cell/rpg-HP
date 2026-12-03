/**
 * Identificadores estáveis usados pela criação de personagem e pelas regras de
 * campanha. São a base dos schemas Zod (services/validation/creationSchemas.ts)
 * e dos catálogos com rótulos (data/creation/*). Nunca renomeie um identificador
 * existente: campanhas salvas dependem dele. Para mudar, crie uma migração.
 */

export const CREATION_STEP_IDS = [
  'campanha',
  'identidade',
  'aparencia',
  'origem',
  'personalidade',
  'talentos',
  'potencial',
  'contexto',
  'regras',
  'revisao',
] as const;
export type CreationStepId = (typeof CREATION_STEP_IDS)[number];

export const CAMPAIGN_MODE_IDS = ['canonical', 'alternate', 'sandbox', 'hardcore', 'custom'] as const;
export const ERA_IDS = [
  'founding',
  'medieval',
  'expansion',
  'grindelwald',
  'marauders',
  'first-war',
  'harry-potter',
  'second-war',
  'post-war',
  'next-generation',
  'distant-future',
  'custom',
] as const;

// Regras ----------------------------------------------------------------------
export const PROGRESSION_IDS = ['very-slow', 'slow', 'normal', 'fast', 'custom'] as const;
export const DIFFICULTY_IDS = ['narrative', 'easy', 'normal', 'hard', 'hardcore', 'custom'] as const;
export const CANON_FIDELITY_IDS = ['strict', 'balanced', 'flexible', 'sandbox'] as const;
export const HISTORY_CHANGE_IDS = ['allowed', 'restricted', 'strongly-restricted'] as const;
export const MORTALITY_IDS = ['normal', 'reduced', 'hardcore', 'custom'] as const;
export const AGING_IDS = ['natural', 'custom', 'disabled'] as const;
export const ECONOMY_IDS = ['simplified', 'balanced', 'realistic', 'custom'] as const;
export const RELATIONSHIP_DEPTH_IDS = ['simplified', 'detailed', 'realistic'] as const;
export const NPC_AUTONOMY_IDS = ['balanced', 'high', 'custom'] as const;
export const EVENT_FREQUENCY_IDS = ['low', 'normal', 'high', 'custom'] as const;
export const ORIGINAL_MAGIC_IDS = ['allowed', 'restricted', 'free-custom'] as const;
export const META_KNOWLEDGE_IDS = ['player-only', 'character-knows', 'custom'] as const;
export const SPOILER_IDS = ['hide-unknown', 'public-only', 'full'] as const;
export const SAVING_IDS = ['normal', 'checkpoints', 'permanent', 'custom'] as const;
export const NARRATIVE_FREEDOM_IDS = ['guided', 'balanced', 'free'] as const;
export const TALENT_SELECTION_IDS = ['balanced', 'free', 'random'] as const;

// Preferências narrativas --------------------------------------------------------
export const NARRATIVE_DETAIL_IDS = ['summary', 'balanced', 'detailed', 'cinematic'] as const;
export const NARRATIVE_STYLE_IDS = ['adventure', 'everyday', 'academic', 'mystery', 'drama', 'dark-fantasy', 'balanced', 'custom'] as const;
export const DIALOGUE_IDS = ['few', 'moderate', 'frequent', 'detailed'] as const;
export const PACING_IDS = ['scene', 'daily', 'chapters', 'long-periods', 'adaptive'] as const;
export const CHOICE_AMOUNT_IDS = ['few', 'moderate', 'many', 'free-first'] as const;
export const PERSPECTIVE_IDS = ['first', 'second', 'third'] as const;

// Identidade e aparência ---------------------------------------------------------
export const GENDER_IDS = ['female', 'male', 'non-binary', 'other', 'unspecified'] as const;
export const PRONOUN_IDS = ['ela', 'ele', 'elu', 'custom', 'unspecified'] as const;
export const EYE_COLOR_IDS = ['brown', 'dark-brown', 'hazel', 'green', 'blue', 'grey', 'amber', 'black', 'violet', 'red', 'silver', 'gold'] as const;
export const EYE_SHAPE_IDS = ['almond', 'round', 'hooded', 'monolid', 'upturned', 'downturned', 'deep-set'] as const;
export const HAIR_COLOR_IDS = ['black', 'dark-brown', 'brown', 'light-brown', 'red', 'auburn', 'blonde', 'platinum', 'grey', 'white', 'silver', 'blue', 'pink', 'green', 'violet'] as const;
export const HAIR_LENGTH_IDS = ['bald', 'very-short', 'short', 'medium', 'long', 'very-long'] as const;
export const HAIR_STYLE_IDS = ['loose', 'tied', 'braided', 'curly-volume', 'cropped', 'locs', 'bun', 'fringe', 'messy'] as const;
export const HAIR_TEXTURE_IDS = ['straight', 'wavy', 'curly', 'coily'] as const;
export const SKIN_TONE_IDS = ['very-pale', 'pale', 'fair', 'light-brown', 'olive', 'tan', 'brown', 'dark-brown', 'deep'] as const;
export const FACE_SHAPE_IDS = ['oval', 'round', 'square', 'heart', 'long', 'diamond'] as const;
export const BUILD_IDS = ['slender', 'lean', 'average', 'athletic', 'stocky', 'heavy'] as const;
/** Cores consideradas fantásticas (exigem permissão das regras). */
export const FANTASTIC_EYE_COLORS = ['violet', 'red', 'silver', 'gold'] as const;
export const FANTASTIC_HAIR_COLORS = ['silver', 'blue', 'pink', 'green', 'violet'] as const;
export const PORTRAIT_KIND_IDS = ['initials', 'procedural', 'preset', 'upload', 'none'] as const;

// Origem -------------------------------------------------------------------------
export const ANCESTRY_IDS = ['muggle-born', 'half-blood', 'pure-blood', 'unknown', 'custom'] as const;
export const FAMILY_CONDITION_IDS = [
  'orphan',
  'adopted',
  'raised-by-relatives',
  'raised-by-muggles',
  'raised-by-wizards',
  'divided-family',
  'unknown-family',
  'traditional-family',
  'multicultural-family',
] as const;
export const FAMILY_CLIMATE_IDS = ['united', 'affectionate', 'reserved', 'conflicted', 'distant', 'strict', 'protective', 'unstable', 'custom'] as const;
export const FAMILY_SETUP_IDS = ['generated', 'partial', 'custom'] as const;
export const KINSHIP_IDS = [
  'father',
  'mother',
  'adoptive-father',
  'adoptive-mother',
  'brother',
  'sister',
  'sibling',
  'grandfather',
  'grandmother',
  'uncle',
  'aunt',
  'guardian',
  'other',
] as const;
export const MAGICAL_STATUS_IDS = ['muggle', 'witch-wizard', 'squib', 'unknown', 'other'] as const;
export const LIFE_STATUS_IDS = ['alive', 'deceased', 'missing', 'unknown'] as const;
export const BOND_IDS = ['very-close', 'close', 'neutral', 'distant', 'tense', 'hostile', 'unknown'] as const;
export const SOCIOECONOMIC_IDS = ['destitute', 'poor', 'humble', 'middle', 'comfortable', 'rich', 'very-rich', 'aristocratic', 'custom'] as const;

// Personalidade e motivações -----------------------------------------------------
export const TRAIT_IDS = [
  'curiosity',
  'ambition',
  'courage',
  'prudence',
  'empathy',
  'discipline',
  'creativity',
  'sociability',
  'competitiveness',
  'patience',
  'loyalty',
  'independence',
  'honesty',
  'selfControl',
  'persistence',
  'humility',
] as const;
export type TraitId = (typeof TRAIT_IDS)[number];
export const ARCHETYPE_IDS = [
  'scholar',
  'explorer',
  'inventor',
  'strategist',
  'protector',
  'competitor',
  'leader',
  'researcher',
  'dreamer',
  'rebel',
  'reserved',
  'diplomat',
  'custom',
] as const;
export const VALUE_IDS = ['family', 'knowledge', 'freedom', 'justice', 'power', 'loyalty', 'friendship', 'independence', 'wealth', 'recognition', 'discovery', 'protection', 'tradition', 'equality'] as const;
export const FEAR_IDS = ['losing-loved-ones', 'failure', 'rejection', 'losing-freedom', 'being-forgotten', 'death', 'incapacity', 'none-declared'] as const;
export const MOTIVATION_IDS = [
  'learn-magic',
  'duelist',
  'build-family',
  'overcome-poverty',
  'protect-people',
  'create-inventions',
  'explore-world',
  'become-famous',
  'forbidden-knowledge',
  'discover-origin',
  'quiet-life',
  'story-reveals',
] as const;

// Talentos, potencial, afinidades, atributos -------------------------------------
export const TALENT_CATEGORY_IDS = ['canon-innate', 'predisposition', 'custom', 'rare-trait'] as const;
export const RARITY_IDS = ['common', 'uncommon', 'rare', 'very-rare', 'legendary'] as const;
export const SOURCE_CLASS_IDS = ['canon', 'official-supplement', 'original'] as const;
export const MANIFESTATION_IDS = ['latent', 'emerging', 'manifested'] as const;
export const POTENTIAL_IDS = ['limited', 'common', 'elevated', 'exceptional', 'unlimited', 'custom'] as const;
export const AFFINITY_AREA_IDS = [
  'charms',
  'transfiguration',
  'potions',
  'herbology',
  'defense',
  'mind-magic',
  'ancient-magic',
  'alchemy',
  'runes',
  'arithmancy',
  'flying',
  'creatures',
  'healing',
  'artificery',
  'nonverbal',
  'wandless',
] as const;
export type AffinityAreaId = (typeof AFFINITY_AREA_IDS)[number];
export const ATTRIBUTE_IDS = [
  'magicalPower',
  'magicalReserve',
  'magicalControl',
  'intelligence',
  'wisdom',
  'perception',
  'agility',
  'constitution',
  'willpower',
  'charisma',
  'magicalAffinity',
  'luck',
] as const;
export type AttributeId = (typeof ATTRIBUTE_IDS)[number];
export const ATTRIBUTE_METHOD_IDS = ['absolute', 'balanced', 'point-buy', 'random', 'custom'] as const;
export const KNOWLEDGE_LEVEL_IDS = ['none', 'basic-society', 'family', 'home-education', 'prior-school', 'professional', 'custom'] as const;

// Contexto -----------------------------------------------------------------------
export const SCHOOL_IDS = [
  'hogwarts',
  'castelobruxo',
  'beauxbatons',
  'durmstrang',
  'ilvermorny',
  'mahoutokoro',
  'uagadou',
  'koldovstoretz',
  'home-education',
  'custom',
  'none',
] as const;
export const HOUSE_PREFERENCE_IDS = ['sorting-hat', 'gryffindor', 'slytherin', 'ravenclaw', 'hufflepuff', 'direct-choice', 'no-preference'] as const;
export const HOUSE_IDS = ['gryffindor', 'slytherin', 'ravenclaw', 'hufflepuff'] as const;
export const SCENARIO_IDS = [
  'home-before-magic',
  'receiving-letter',
  'preparing-supplies',
  'diagon-alley',
  'hogwarts-express',
  'arriving-castle',
  'later-school-year',
  'after-graduation',
  'starting-profession',
  'family-residence',
  'custom',
] as const;
export const WAND_STATUS_IDS = ['none', 'during-story', 'previous', 'custom'] as const;
export const PATRONUS_STATUS_IDS = ['unknown', 'preferred', 'custom'] as const;
export const ANIMAGUS_STATUS_IDS = ['no-interest', 'wants-to-learn', 'desired-form', 'previous-history'] as const;
export const COMPANION_STATUS_IDS = ['none', 'wants-owl', 'wants-cat', 'wants-toad', 'existing', 'custom'] as const;

export const GENERATOR_LOCK_IDS = [
  'name',
  'nationality',
  'appearance',
  'family',
  'personality',
  'talents',
  'potential',
  'affinities',
  'attributes',
  'motivations',
  'context',
] as const;
export type GeneratorLockId = (typeof GENERATOR_LOCK_IDS)[number];
