/**
 * Tipos da biblioteca do universo (etapa 7). A casca comum e a camada da campanha vêm dos esquemas
 * Zod (`services/validation/loreSchemas.ts`); os detalhes por tipo são estruturas de dados estáticas
 * validadas por `engine/lore/validate.ts` (testes e auditoria da biblioteca).
 *
 * Convenções: `null` = desconhecido (nunca inventado); textos são descrições ORIGINAIS e curtas.
 */
import type { AffinityAreaId, AttributeId } from '@/types/creationEnums';
import type { KnowledgeAreaId } from '@/data/rules/knowledgeAreas';
import type {
  CanonAssertion,
  ContinuityId,
  ImplementationStatus,
  LoreDate,
  LoreEntityBase,
  LoreId,
  LoreKind,
  LoreRelation,
  LoreVisibility,
  OriginId,
  Provenance,
  TemporalValidity,
} from '@/services/validation/loreSchemas';

export type {
  CanonAssertion,
  ContinuityId,
  ImplementationStatus,
  LoreDate,
  LoreEntityBase,
  LoreId,
  LoreKind,
  LoreRelation,
  LoreVisibility,
  OriginId,
  Provenance,
  TemporalValidity,
};

/* ---------------- Personagens ---------------- */

export type Species = 'human' | 'half-giant' | 'house-elf' | 'goblin' | 'centaur' | 'ghost' | 'poltergeist' | 'part-veela' | 'other';
export type Ancestry = 'muggle-born' | 'half-blood' | 'pure-blood' | 'muggle' | 'squib' | 'non-human' | 'unknown';
export type Gender = 'male' | 'female' | 'unknown';
export type CharacterRole =
  | 'student' | 'teacher' | 'headmaster' | 'school-staff' | 'family' | 'adult-wizard' | 'muggle' | 'ministry' | 'auror'
  | 'healer' | 'researcher' | 'merchant' | 'athlete' | 'criminal' | 'historical' | 'ghost' | 'house-elf' | 'goblin'
  | 'other-being' | 'journalist' | 'death-eater' | 'order-member';
export type LifeStage = 'child' | 'teen' | 'young-adult' | 'adult' | 'elder';
export type TraitValence = 'positive' | 'negative' | 'mixed' | 'contextual';

export interface PersonalityTrait {
  text: string;
  valence: TraitValence;
}

/** Referência por fase da vida (§15). Interpretação inicial, nunca destino. */
export interface PersonalityStage {
  stage: LifeStage;
  /** Idade inicial e final (inclusive) desta referência. */
  fromAge: number;
  toAge: number;
  traits: PersonalityTrait[];
  values: string[];
  ambitions: string[];
  fears: string[];
  insecurities: string[];
  habits: string[];
  notes: string;
}

export interface CharacterPersonalityProfile {
  /** Traços relativamente estáveis ao longo da vida. */
  stable: PersonalityTrait[];
  stages: PersonalityStage[];
  communication: string | null;
  mannerisms: string[];
  prejudices: string[];
  preferences: string[];
  origin: OriginId;
}

export interface CharacterAppearanceProfile {
  eyes: string | null;
  hairColor: string | null;
  hairLength: string | null;
  hairStyle: string | null;
  skin: string | null;
  height: string | null;
  build: string | null;
  face: string | null;
  marks: string[];
  scars: Array<{ text: string; from: LoreDate | null }>;
  accessories: string[];
  clothing: string | null;
  distinctive: string[];
  /** Notas dependentes da idade (ex.: "dentes da frente grandes na infância; corrigidos aos 15"). */
  byAge: Array<{ fromAge: number; toAge: number; note: string }>;
  origin: OriginId;
}

export interface CharacterIdentity {
  fullName: string;
  previousNames: string[];
  species: Species;
  gender: Gender;
  /** Pronomes exibidos (pt-BR). */
  pronouns: 'ele' | 'ela' | 'elu' | 'desconhecido';
  nationality: string | null;
  languages: string[];
  ancestry: Ancestry;
  birth: LoreDate | null;
  death: LoreDate | null;
  /** Mortes divergentes por continuidade (ex.: filmes), nunca misturadas automaticamente. */
  deathVariants: Array<{ continuity: ContinuityId; date: LoreDate | null; note: string }>;
  /**
   * Identidade secreta (§59): quando definido, nome completo e nomes anteriores só aparecem a quem
   * enxerga esta afirmação (ex.: o nome de nascimento de Lord Voldemort).
   */
  nameAssertionId: string | null;
  /**
   * Nomes por período (ex.: "Tom Riddle" até 1969, "Lord Voldemort" depois). A ligação entre eles é
   * protegida por `nameAssertionId`: sem essa afirmação, só o nome do período aparece.
   */
  periodNames: Array<{ name: string; aliases: string[]; valid: TemporalValidity }>;
  /** Dado publicamente como morto (sem estar): a verdade fica na afirmação indicada. */
  presumedDead: { from: LoreDate; until: LoreDate | null; truthAssertionId: string } | null;
}

export interface DatedValue {
  value: string;
  /** Id de entidade relacionada (local, instituição) quando existir. */
  ref: LoreId | null;
  valid: TemporalValidity;
  visibility: LoreVisibility;
}

export interface CharacterSocial {
  familyId: LoreId | null;
  house: 'gryffindor' | 'slytherin' | 'ravenclaw' | 'hufflepuff' | null;
  schoolId: LoreId | null;
  /** Ano de ingresso na escola (para referência temporal de série). */
  schoolEntryYear: number | null;
  residences: DatedValue[];
  professions: DatedValue[];
  economic: string | null;
  position: string | null;
  reputation: string | null;
}

export interface WandSpec {
  wood: string | null;
  core: string | null;
  length: string | null;
  flexibility: string | null;
  note: string;
  origin: OriginId;
}

export interface CharacterMagic {
  talents: string[];
  affinities: AffinityAreaId[];
  specializations: string[];
  wand: WandSpec | null;
  patronus: { form: string; visibility: LoreVisibility; from: LoreDate | null } | null;
  animagus: { form: string; registered: boolean; visibility: LoreVisibility } | null;
  abilities: string[];
  limitations: string[];
}

/** Conhecimento individual (§16): domínios por idade e segredos conhecidos (ids de afirmações). */
export interface CharacterKnowledgeProfile {
  domains: Array<{ area: KnowledgeAreaId; fromAge: number; level: 'basic' | 'solid' | 'advanced' | 'expert' }>;
  /** Ids de afirmações (de qualquer entidade) que o personagem conhece, com início. */
  knows: Array<{ assertionId: string; from: LoreDate | null }>;
  /** Trouxas e recém-chegados: desconhecem a sociedade bruxa até a data indicada. */
  wizardingWorldFrom: LoreDate | null;
}

/** Perfil de desenvolvimento usado para ESTIMAR atributos na escala do protagonista (§18–§20). */
export type DevelopmentProfile = 'minimal' | 'casual' | 'common' | 'dedicated' | 'intense' | 'exceptional';
export interface CharacterDevelopment {
  profile: DevelopmentProfile;
  /** Pesos relativos por atributo (padrão 1). Sorte fica sempre fora (1). */
  emphasis: Partial<Record<AttributeId, number>>;
  potential: 'limited' | 'common' | 'elevated' | 'exceptional';
  /** Justificativa textual da estimativa (origem: estimativa do RPG). */
  justification: string;
  /** Não-humanos ou trouxas: sem atributos mágicos estimados. */
  magical: boolean;
}

export interface PortraitReference {
  /** Identificador visual estável (arte definitiva: etapa 21). */
  visualId: string;
  placeholder: 'silhouette';
  file: string | null;
}

export interface CharacterDefinition extends LoreEntityBase {
  kind: 'character';
  roles: CharacterRole[];
  identity: CharacterIdentity;
  appearance: CharacterAppearanceProfile;
  social: CharacterSocial;
  magic: CharacterMagic;
  personality: CharacterPersonalityProfile;
  knowledge: CharacterKnowledgeProfile;
  development: CharacterDevelopment;
  portrait: PortraitReference;
}

/* ---------------- Demais entidades ---------------- */

export interface FamilyDefinition extends LoreEntityBase {
  kind: 'family';
  surnames: string[];
  members: LoreId[];
  lineage: string | null;
  residences: LoreId[];
  traditions: string[];
  economic: string | null;
  reputation: string | null;
  inheritances: string[];
  conflicts: string[];
  muggle: boolean;
}

export type LocationType =
  | 'world' | 'continent' | 'country' | 'region' | 'city' | 'district' | 'locality' | 'building' | 'area' | 'room' | 'poi';
export interface LocationDefinition extends LoreEntityBase {
  kind: 'location';
  type: LocationType;
  parentId: LoreId | null;
  country: string | null;
  access: string | null;
  owners: LoreId[];
  institutions: LoreId[];
  restrictions: string[];
  magical: string[];
  risks: string[];
  connections: Array<{ to: LoreId; how: string; visibility: LoreVisibility }>;
  /** Exige descoberta/conhecimento válido para aparecer (locais secretos). */
  requiresDiscovery: boolean;
  visualRef: string | null;
}

export interface InstitutionDefinition extends LoreEntityBase {
  kind: 'institution' | 'organization';
  purpose: string;
  structure: string[];
  locationId: LoreId | null;
  country: string | null;
  /** Escolas: dados acadêmicos quando conhecidos (sem copiar Hogwarts). */
  school: null | {
    languages: string[];
    entryAge: number | null;
    divisions: string[];
    admission: string | null;
    specialties: string[];
    traditions: string[];
  };
}

export interface EventDefinition extends LoreEntityBase {
  kind: 'event';
  date: LoreDate;
  end: LoreDate | null;
  locationId: LoreId | null;
  participants: LoreId[];
  context: string;
  preconditions: string[];
  consequences: string[];
  relevance: 'world' | 'regional' | 'local' | 'personal';
  /** Pode ser alterado pela campanha (etapa 8: resolução dinâmica). */
  alterable: boolean;
  dependsOn: LoreId[];
  eraId: LoreId | null;
}

export interface EraDefinitionLore extends LoreEntityBase {
  kind: 'era';
  from: LoreDate;
  to: LoreDate | null;
  /** Época da criação de personagem correspondente (data/creation/eras.ts). */
  creationEraId: string | null;
  context: string;
  documentation: 'well-documented' | 'partial' | 'sparse' | 'none';
}

export type SpellCategory =
  | 'charm' | 'transfiguration' | 'defensive' | 'offensive' | 'utility' | 'domestic' | 'healing' | 'counter' | 'curse'
  | 'jinx' | 'hex' | 'mind' | 'concealment' | 'protection';
export interface SpellDefinition extends LoreEntityBase {
  kind: 'spell';
  incantation: string | null;
  category: SpellCategory;
  effects: string[];
  limitations: string[];
  prerequisites: string[];
  /** Complexidade ESTIMADA pelo RPG (1–5), nunca valor oficial. */
  complexity: { value: number; origin: 'rpg-estimate' } | null;
  risks: string[];
  counters: LoreId[];
  legal: string | null;
  disciplineId: LoreId | null;
}

export interface PotionDefinition extends LoreEntityBase {
  kind: 'potion';
  effects: string[];
  /** Ingredientes só quando sustentados pelas fontes (nunca receita completa inventada). */
  ingredients: LoreId[];
  process: string | null;
  difficulty: { value: number; origin: 'rpg-estimate' } | null;
  risks: string[];
  legal: string | null;
}

export interface SubstanceDefinition extends LoreEntityBase {
  kind: 'ingredient' | 'plant';
  source: 'plant' | 'animal' | 'mineral' | 'magical' | 'unknown';
  properties: string[];
  rarity: 'common' | 'uncommon' | 'rare' | 'very-rare' | 'unknown';
  risks: string[];
  uses: string[];
  restrictions: string[];
}

export interface CreatureDefinition extends LoreEntityBase {
  kind: 'creature';
  classification: string | null;
  sentient: boolean;
  habitat: string[];
  distribution: string[];
  behavior: string[];
  intelligence: string | null;
  physical: string[];
  abilities: string[];
  risks: string[];
  needs: string[];
  legal: string | null;
  uses: string[];
  unknowns: string[];
}

export interface CreatureIndividualDefinition extends LoreEntityBase {
  kind: 'creature-individual';
  speciesId: LoreId;
  ownerIds: LoreId[];
  birth: LoreDate | null;
  death: LoreDate | null;
}

export interface ArtifactDefinition extends LoreEntityBase {
  kind: 'artifact';
  /** Definição única (instância física) ou categoria de objeto. */
  unique: boolean;
  creatorIds: LoreId[];
  powers: string[];
  /** Estado de referência na biblioteca (a campanha pode divergir). */
  states: DatedValue[];
  owners: DatedValue[];
  locations: DatedValue[];
}

export interface WandComponentDefinition extends LoreEntityBase {
  kind: 'wand-wood' | 'wand-core';
  properties: string[];
}

export interface WandDefinition extends LoreEntityBase {
  kind: 'wand';
  spec: WandSpec;
  makerId: LoreId | null;
  ownerIds: LoreId[];
}

export interface BroomDefinition extends LoreEntityBase {
  kind: 'broom';
  maker: string | null;
  released: LoreDate | null;
  notes: string[];
}

export interface GenericDefinition extends LoreEntityBase {
  kind: 'profession' | 'discipline' | 'knowledge' | 'law' | 'culture' | 'tradition' | 'language' | 'sport' | 'transport' | 'concept';
  /** Subáreas/elementos, pré-requisitos, jurisdição etc. em lista curta. */
  points: string[];
  /** Disciplinas: áreas de conhecimento do motor relacionadas. */
  areas: KnowledgeAreaId[];
  /** Leis: jurisdição (id de instituição/país) e tipo normativo (§36). */
  jurisdiction: LoreId | null;
  norm: 'law' | 'custom' | 'prejudice' | 'regulation' | 'behavior' | null;
  parentId: LoreId | null;
}

export type LoreEntity =
  | CharacterDefinition
  | FamilyDefinition
  | LocationDefinition
  | InstitutionDefinition
  | EventDefinition
  | EraDefinitionLore
  | SpellDefinition
  | PotionDefinition
  | SubstanceDefinition
  | CreatureDefinition
  | CreatureIndividualDefinition
  | ArtifactDefinition
  | WandComponentDefinition
  | WandDefinition
  | BroomDefinition
  | GenericDefinition;

/** Um módulo da biblioteca (carregado sob demanda). */
export interface LoreModule {
  id: string;
  version: string;
  entities: LoreEntity[];
  relations: LoreRelation[];
}
