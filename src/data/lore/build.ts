/**
 * Construtores compactos dos registros da biblioteca (etapa 7). Só preenchem padrões honestos:
 * campo ausente = desconhecido (`null`/lista vazia), nunca um valor inventado.
 */
import type { AttributeId } from '@/types/creationEnums';
import type { KnowledgeAreaId } from '@/data/rules/knowledgeAreas';
import type {
  ArtifactDefinition,
  BroomDefinition,
  CanonAssertion,
  CharacterDefinition,
  CharacterRole,
  ContinuityId,
  CreatureDefinition,
  CreatureIndividualDefinition,
  DatedValue,
  DevelopmentProfile,
  EraDefinitionLore,
  EventDefinition,
  FamilyDefinition,
  GenericDefinition,
  InstitutionDefinition,
  LifeStage,
  LocationDefinition,
  LocationType,
  LoreDate,
  LoreEntityBase,
  LoreId,
  LoreKind,
  LoreRelation,
  LoreVisibility,
  OriginId,
  PersonalityStage,
  PersonalityTrait,
  PotionDefinition,
  Provenance,
  SpellCategory,
  SpellDefinition,
  SubstanceDefinition,
  TemporalValidity,
  WandComponentDefinition,
  WandSpec,
} from '@/types/lore';
import type { AffinityAreaId } from '@/types/creationEnums';
import type { Confidence, ImplementationStatus, RelationType } from '@/services/validation/loreSchemas';

export const LORE_LIBRARY_VERSION = '0.7.3-1';

/* ---------------- Datas ---------------- */

type O = 'b' | 's' | 'f' | 'g' | 'i' | 'e' | 'o' | 'fb' | 'cc';
const ORIGIN_OF: Record<O, OriginId> = {
  b: 'canon-literary', s: 'official-supplement', f: 'film-continuity', g: 'game-continuity', i: 'inferred', e: 'rpg-estimate', o: 'original',
  fb: 'alternate-continuity', cc: 'alternate-continuity',
};

/** Data exata (dia), com origem: b=livros, s=complementar, i=inferida, e=estimativa. */
export function d(year: number, month: number | null = null, day: number | null = null, o: O = 'b', note = ''): LoreDate {
  const precision = day !== null ? 'day' : month !== null ? 'month' : 'year';
  return { year, month, day, precision, earliestYear: year, latestYear: year, origin: ORIGIN_OF[o], note };
}

/** Ano aproximado (± margem). Nunca convertido em data exata. */
export function approx(year: number, margin = 1, o: O = 'i', note = ''): LoreDate {
  return { year, month: null, day: null, precision: 'approx-year', earliestYear: year - margin, latestYear: year + margin, origin: ORIGIN_OF[o], note };
}

/** Intervalo plausível sem ano central conhecido. */
export function between(earliest: number, latest: number, o: O = 'i', note = ''): LoreDate {
  const span = latest - earliest;
  const precision = span >= 100 ? 'century' : span >= 10 ? 'decade' : 'approx-year';
  return { year: null, month: null, day: null, precision, earliestYear: earliest, latestYear: latest, origin: ORIGIN_OF[o], note };
}

export const unknownDate = (note = ''): LoreDate => ({ year: null, month: null, day: null, precision: 'unknown', earliestYear: null, latestYear: null, origin: 'unknown', note });

export const always: TemporalValidity = { from: null, to: null };
export const span = (from: LoreDate | null, to: LoreDate | null = null): TemporalValidity => ({ from, to });
export const since = (y: number, m: number | null = null, dd: number | null = null, o: O = 'b'): TemporalValidity => ({ from: d(y, m, dd, o), to: null });

/* ---------------- Proveniência ---------------- */

export interface ProvSpec {
  o?: OriginId;
  src?: string[];
  cont?: ContinuityId[];
  conf?: Confidence;
  ver?: Provenance['verification'];
  notes?: string;
  contra?: Provenance['contradictions'];
}

export function prov(p: ProvSpec = {}): Provenance {
  const origin = p.o ?? 'canon-literary';
  const defaultCont: ContinuityId[] =
    origin === 'original' || origin === 'rpg-estimate' ? ['rpg-original'] : origin === 'official-supplement' ? ['supplement'] : origin === 'film-continuity' ? ['films'] : ['books'];
  return {
    origin,
    sources: (p.src ?? (origin === 'original' || origin === 'rpg-estimate' ? ['rpg'] : [])).map((sourceId) => ({ sourceId, note: '' })),
    continuity: p.cont ?? defaultCont,
    confidence: p.conf ?? (origin === 'canon-literary' ? 'confirmed' : origin === 'official-supplement' ? 'probable' : 'uncertain'),
    // Honestidade (§7): nenhum registro foi conferido contra a obra durante a montagem automática.
    verification: p.ver ?? 'unverified',
    notes: p.notes ?? '',
    contradictions: p.contra ?? [],
    since: LORE_LIBRARY_VERSION,
  };
}

/** Afirmação (fato) com visibilidade. */
export function fact(
  id: string,
  text: string,
  visibility: LoreVisibility = 'public',
  opts: { valid?: TemporalValidity; publicFrom?: LoreDate | null; knownBy?: LoreId[]; domain?: string; o?: OriginId; cont?: ContinuityId[] } = {},
): CanonAssertion {
  return {
    id,
    text,
    visibility,
    domain: opts.domain ?? '',
    knownBy: opts.knownBy ?? [],
    valid: opts.valid ?? always,
    publicFrom: opts.publicFrom ?? null,
    provenance: opts.o || opts.cont ? { origin: opts.o ?? 'canon-literary', continuity: opts.cont ?? ['books'], confidence: 'probable' } : undefined,
  };
}

export interface BaseSpec {
  id: LoreId;
  display: string;
  original?: string;
  aliases?: string[];
  search?: string[];
  summary?: string;
  existence?: TemporalValidity;
  visibility?: LoreVisibility;
  /** Notoriedade: 'always' | 'none' | data a partir da qual é público. */
  fame?: 'always' | 'none' | LoreDate;
  p?: ProvSpec;
  facts?: CanonAssertion[];
  tags?: string[];
  impl?: ImplementationStatus;
  stage?: number | null;
}

export function base<K extends LoreKind>(kind: K, s: BaseSpec): LoreEntityBase & { kind: K } {
  return {
    id: s.id,
    kind,
    names: { display: s.display, original: s.original ?? '', aliases: s.aliases ?? [], search: s.search ?? [] },
    summary: s.summary ?? '',
    existence: s.existence ?? always,
    visibility: s.visibility ?? 'public',
    fame: s.fame === undefined ? (kind === 'character' ? 'none' : 'always') : typeof s.fame === 'string' ? s.fame : { from: s.fame },
    provenance: prov(s.p),
    facts: s.facts ?? [],
    tags: s.tags ?? [],
    implementation: s.impl ?? 'reference',
    stage: s.stage ?? null,
  };
}

/* ---------------- Personagens ---------------- */

/** "+curiosa" positivo, "-teimosa" negativo, "~competitiva em provas" contextual, "*ambivalente" misto. */
export function traits(list: string[]): PersonalityTrait[] {
  return list.map((t) => {
    const c = t[0];
    const valence = c === '+' ? 'positive' : c === '-' ? 'negative' : c === '~' ? 'contextual' : c === '*' ? 'mixed' : 'contextual';
    return { text: /[+\-~*]/.test(c ?? '') ? t.slice(1).trim() : t, valence };
  });
}

export function stage(
  st: LifeStage,
  fromAge: number,
  toAge: number,
  list: string[],
  extra: Partial<Omit<PersonalityStage, 'stage' | 'fromAge' | 'toAge' | 'traits'>> = {},
): PersonalityStage {
  return { stage: st, fromAge, toAge, traits: traits(list), values: [], ambitions: [], fears: [], insecurities: [], habits: [], notes: '', ...extra };
}

export const dv = (value: string, valid: TemporalValidity = always, ref: LoreId | null = null, visibility: LoreVisibility = 'public'): DatedValue => ({ value, ref, valid, visibility });

export interface CharSpec extends Omit<BaseSpec, 'id' | 'display'> {
  id: string;
  name: string;
  full?: string;
  prev?: string[];
  g: 'm' | 'f' | 'u';
  species?: CharacterDefinition['identity']['species'];
  ancestry?: CharacterDefinition['identity']['ancestry'];
  nat?: string | null;
  langs?: string[];
  born?: LoreDate | null;
  died?: LoreDate | null;
  deathVariants?: CharacterDefinition['identity']['deathVariants'];
  /** Afirmação que protege nome completo/anteriores (identidade secreta). */
  nameFact?: string;
  periodNames?: CharacterDefinition['identity']['periodNames'];
  presumedDead?: CharacterDefinition['identity']['presumedDead'];
  roles: CharacterRole[];
  house?: CharacterDefinition['social']['house'];
  school?: LoreId | null;
  entry?: number | null;
  family?: LoreId | null;
  res?: DatedValue[];
  prof?: DatedValue[];
  econ?: string;
  position?: string;
  rep?: string;
  look?: Partial<CharacterDefinition['appearance']>;
  stable: string[];
  stages?: PersonalityStage[];
  comm?: string;
  mann?: string[];
  prej?: string[];
  pref?: string[];
  aff?: AffinityAreaId[];
  talents?: string[];
  spec?: string[];
  wand?: Omit<WandSpec, 'origin' | 'note'> & { o?: OriginId; note?: string };
  patronus?: { form: string; vis?: LoreVisibility; from?: LoreDate | null };
  animagus?: { form: string; registered: boolean; vis?: LoreVisibility };
  abilities?: string[];
  limits?: string[];
  know?: Array<[KnowledgeAreaId, number, 'basic' | 'solid' | 'advanced' | 'expert']>;
  knows?: Array<[string, LoreDate | null]>;
  wizFrom?: LoreDate | null;
  dev?: [DevelopmentProfile, Partial<Record<AttributeId, number>>, CharacterDefinition['development']['potential'], string];
  magical?: boolean;
}

export function char(s: CharSpec): CharacterDefinition {
  const id = `char.${s.id}` as LoreId;
  const b = base('character', {
    ...s,
    id,
    display: s.name,
    existence: s.existence ?? span(s.born ?? null, s.died ?? null),
    p: s.p,
  });
  const nonHuman = s.species && !['human', 'half-giant', 'part-veela'].includes(s.species);
  const magical = s.magical ?? !(s.ancestry === 'muggle' || s.ancestry === 'squib');
  return {
    ...b,
    roles: s.roles,
    identity: {
      fullName: s.full ?? s.name,
      previousNames: s.prev ?? [],
      species: s.species ?? 'human',
      gender: s.g === 'm' ? 'male' : s.g === 'f' ? 'female' : 'unknown',
      pronouns: s.g === 'm' ? 'ele' : s.g === 'f' ? 'ela' : 'desconhecido',
      nationality: s.nat === undefined ? 'britânica' : s.nat,
      languages: s.langs ?? ['inglês'],
      ancestry: s.ancestry ?? (nonHuman ? 'non-human' : 'unknown'),
      birth: s.born ?? null,
      death: s.died ?? null,
      deathVariants: s.deathVariants ?? [],
      nameAssertionId: s.nameFact ?? null,
      periodNames: s.periodNames ?? [],
      presumedDead: s.presumedDead ?? null,
    },
    appearance: {
      eyes: null, hairColor: null, hairLength: null, hairStyle: null, skin: null, height: null, build: null, face: null,
      marks: [], scars: [], accessories: [], clothing: null, distinctive: [], byAge: [], origin: 'canon-literary',
      ...s.look,
    },
    social: {
      familyId: s.family ?? null,
      house: s.house ?? null,
      schoolId: s.school === undefined ? (s.house ? 'inst.hogwarts' : null) : s.school,
      schoolEntryYear: s.entry ?? null,
      residences: s.res ?? [],
      professions: s.prof ?? [],
      economic: s.econ ?? null,
      position: s.position ?? null,
      reputation: s.rep ?? null,
    },
    magic: {
      talents: s.talents ?? [],
      affinities: s.aff ?? [],
      specializations: s.spec ?? [],
      wand: s.wand ? { wood: s.wand.wood, core: s.wand.core, length: s.wand.length, flexibility: s.wand.flexibility, note: s.wand.note ?? '', origin: s.wand.o ?? 'canon-literary' } : null,
      patronus: s.patronus ? { form: s.patronus.form, visibility: s.patronus.vis ?? 'personal', from: s.patronus.from ?? null } : null,
      animagus: s.animagus ? { form: s.animagus.form, registered: s.animagus.registered, visibility: s.animagus.vis ?? (s.animagus.registered ? 'public' : 'secret') } : null,
      abilities: s.abilities ?? [],
      limitations: s.limits ?? [],
    },
    personality: {
      stable: traits(s.stable),
      stages: s.stages ?? [],
      communication: s.comm ?? null,
      mannerisms: s.mann ?? [],
      prejudices: s.prej ?? [],
      preferences: s.pref ?? [],
      origin: 'inferred',
    },
    knowledge: {
      domains: (s.know ?? []).map(([area, fromAge, level]) => ({ area, fromAge, level })),
      knows: (s.knows ?? []).map(([assertionId, from]) => ({ assertionId, from })),
      wizardingWorldFrom: s.wizFrom ?? null,
    },
    development: s.dev
      ? { profile: s.dev[0], emphasis: s.dev[1], potential: s.dev[2], justification: s.dev[3], magical }
      : { profile: magical ? 'common' : 'minimal', emphasis: {}, potential: 'common', justification: 'Sem informação específica: perfil comum (estimativa do RPG).', magical },
    portrait: { visualId: `portrait.${s.id}`, placeholder: 'silhouette', file: null },
  };
}

/* ---------------- Outras entidades ---------------- */

export function family(s: BaseSpec & Partial<Omit<FamilyDefinition, keyof LoreEntityBase>>): FamilyDefinition {
  return {
    ...base('family', s),
    surnames: s.surnames ?? [s.display.replace(/^Família\s+/i, '')],
    members: s.members ?? [],
    lineage: s.lineage ?? null,
    residences: s.residences ?? [],
    traditions: s.traditions ?? [],
    economic: s.economic ?? null,
    reputation: s.reputation ?? null,
    inheritances: s.inheritances ?? [],
    conflicts: s.conflicts ?? [],
    muggle: s.muggle ?? false,
  };
}

export function loc(type: LocationType, parentId: LoreId | null, s: BaseSpec & Partial<Omit<LocationDefinition, keyof LoreEntityBase | 'type' | 'parentId'>>): LocationDefinition {
  return {
    ...base('location', s),
    type,
    parentId,
    country: s.country ?? null,
    access: s.access ?? null,
    owners: s.owners ?? [],
    institutions: s.institutions ?? [],
    restrictions: s.restrictions ?? [],
    magical: s.magical ?? [],
    risks: s.risks ?? [],
    connections: s.connections ?? [],
    requiresDiscovery: s.requiresDiscovery ?? false,
    visualRef: null,
  };
}

export function inst(
  kind: 'institution' | 'organization',
  s: BaseSpec & Partial<Omit<InstitutionDefinition, keyof LoreEntityBase>>,
): InstitutionDefinition {
  return { ...base(kind, s), purpose: s.purpose ?? '', structure: s.structure ?? [], locationId: s.locationId ?? null, country: s.country ?? null, school: s.school ?? null };
}

export function event(s: BaseSpec & { date: LoreDate } & Partial<Omit<EventDefinition, keyof LoreEntityBase | 'date'>>): EventDefinition {
  return {
    ...base('event', { ...s, existence: s.existence ?? span(s.date, s.end ?? s.date) }),
    date: s.date,
    end: s.end ?? null,
    locationId: s.locationId ?? null,
    participants: s.participants ?? [],
    context: s.context ?? '',
    preconditions: s.preconditions ?? [],
    consequences: s.consequences ?? [],
    relevance: s.relevance ?? 'world',
    alterable: s.alterable ?? true,
    dependsOn: s.dependsOn ?? [],
    eraId: s.eraId ?? null,
  };
}

export function era(s: BaseSpec & { from: LoreDate } & Partial<Omit<EraDefinitionLore, keyof LoreEntityBase | 'from'>>): EraDefinitionLore {
  return {
    ...base('era', { ...s, existence: span(s.from, s.to ?? null) }),
    from: s.from,
    to: s.to ?? null,
    creationEraId: s.creationEraId ?? null,
    context: s.context ?? '',
    documentation: s.documentation ?? 'partial',
  };
}

export function spell(category: SpellCategory, s: BaseSpec & Partial<Omit<SpellDefinition, keyof LoreEntityBase | 'category' | 'complexity'>> & { cx?: number }): SpellDefinition {
  return {
    ...base('spell', { ...s, impl: s.impl ?? 'future-stage', stage: s.stage ?? 11 }),
    incantation: s.incantation ?? null,
    category,
    effects: s.effects ?? [],
    limitations: s.limitations ?? [],
    prerequisites: s.prerequisites ?? [],
    complexity: s.cx ? { value: s.cx, origin: 'rpg-estimate' } : null,
    risks: s.risks ?? [],
    counters: s.counters ?? [],
    legal: s.legal ?? null,
    disciplineId: s.disciplineId ?? 'disc.charms',
  };
}

export function potion(s: BaseSpec & Partial<Omit<PotionDefinition, keyof LoreEntityBase | 'difficulty'>> & { dif?: number }): PotionDefinition {
  return {
    ...base('potion', { ...s, impl: s.impl ?? 'future-stage', stage: s.stage ?? 15 }),
    effects: s.effects ?? [],
    ingredients: s.ingredients ?? [],
    process: s.process ?? null,
    difficulty: s.dif ? { value: s.dif, origin: 'rpg-estimate' } : null,
    risks: s.risks ?? [],
    legal: s.legal ?? null,
  };
}

export function substance(kind: 'ingredient' | 'plant', s: BaseSpec & Partial<Omit<SubstanceDefinition, keyof LoreEntityBase>>): SubstanceDefinition {
  return {
    ...base(kind, { ...s, impl: s.impl ?? 'future-stage', stage: s.stage ?? 15 }),
    source: s.source ?? (kind === 'plant' ? 'plant' : 'unknown'),
    properties: s.properties ?? [],
    rarity: s.rarity ?? 'unknown',
    risks: s.risks ?? [],
    uses: s.uses ?? [],
    restrictions: s.restrictions ?? [],
  };
}

export function creature(s: BaseSpec & Partial<Omit<CreatureDefinition, keyof LoreEntityBase>>): CreatureDefinition {
  return {
    ...base('creature', s),
    classification: s.classification ?? null,
    sentient: s.sentient ?? false,
    habitat: s.habitat ?? [],
    distribution: s.distribution ?? [],
    behavior: s.behavior ?? [],
    intelligence: s.intelligence ?? null,
    physical: s.physical ?? [],
    abilities: s.abilities ?? [],
    risks: s.risks ?? [],
    needs: s.needs ?? [],
    legal: s.legal ?? null,
    uses: s.uses ?? [],
    unknowns: s.unknowns ?? [],
  };
}

export function individual(s: BaseSpec & { speciesId: LoreId } & Partial<Omit<CreatureIndividualDefinition, keyof LoreEntityBase | 'speciesId'>>): CreatureIndividualDefinition {
  return { ...base('creature-individual', { ...s, existence: s.existence ?? span(s.birth ?? null, s.death ?? null) }), speciesId: s.speciesId, ownerIds: s.ownerIds ?? [], birth: s.birth ?? null, death: s.death ?? null };
}

export function artifact(s: BaseSpec & Partial<Omit<ArtifactDefinition, keyof LoreEntityBase>>): ArtifactDefinition {
  return {
    ...base('artifact', { ...s, impl: s.impl ?? 'future-stage', stage: s.stage ?? 12 }),
    unique: s.unique ?? true,
    creatorIds: s.creatorIds ?? [],
    powers: s.powers ?? [],
    states: s.states ?? [],
    owners: s.owners ?? [],
    locations: s.locations ?? [],
  };
}

export function wandPart(kind: 'wand-wood' | 'wand-core', s: BaseSpec & { properties?: string[] }): WandComponentDefinition {
  return { ...base(kind, { ...s, impl: s.impl ?? 'future-stage', stage: s.stage ?? 12 }), properties: s.properties ?? [] };
}

export function broom(s: BaseSpec & Partial<Omit<BroomDefinition, keyof LoreEntityBase>>): BroomDefinition {
  return { ...base('broom', { ...s, impl: s.impl ?? 'future-stage', stage: s.stage ?? 14 }), maker: s.maker ?? null, released: s.released ?? null, notes: s.notes ?? [] };
}

export function generic(
  kind: GenericDefinition['kind'],
  s: BaseSpec & Partial<Omit<GenericDefinition, keyof LoreEntityBase>>,
): GenericDefinition {
  return {
    ...base(kind, s),
    points: s.points ?? [],
    areas: s.areas ?? [],
    jurisdiction: s.jurisdiction ?? null,
    norm: s.norm ?? null,
    parentId: s.parentId ?? null,
  };
}

/* ---------------- Relações ---------------- */

export function rel(
  type: RelationType,
  from: string,
  to: string,
  opts: { valid?: TemporalValidity; vis?: LoreVisibility; label?: string; o?: OriginId; cont?: ContinuityId[]; id?: string } = {},
): LoreRelation {
  return {
    id: opts.id ?? `rel.${type}.${from}.${to}`.replace(/[^a-z0-9.-]/gi, '-').slice(0, 120),
    type,
    from: from as LoreId,
    to: to as LoreId,
    valid: opts.valid ?? always,
    visibility: opts.vis ?? 'public',
    label: opts.label ?? '',
    origin: opts.o ?? 'canon-literary',
    continuity: opts.cont ?? ['books'],
  };
}
