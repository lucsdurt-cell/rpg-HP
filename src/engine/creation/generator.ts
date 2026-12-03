/**
 * Gerador procedural local e reproduzível. Mesma semente + GENERATOR_VERSION +
 * mesmas regras/bloqueios = mesmo resultado. Cada seção usa sub-sequência própria.
 */
import { ARCHETYPES } from '@/data/creation/archetypes';
import { findNameCulture } from '@/data/creation/names';
import { findNationality, NATIONALITIES } from '@/data/creation/nationalities';
import type { CharacterCreationDraft } from '@/services/validation/creationSchemas';
import * as E from '@/types/creationEnums';
import { attributesForMethod } from './attributes';
import { applyArchetype, draftAge, socioeconomicDefaults } from './defaults';
import { generateFamily } from './family';
import { GENERATOR_VERSION, sectionRng, type Rng } from './rng';
import { randomTalentPicks } from './talents';

type Draft = CharacterCreationDraft;
const notIn = <T extends string>(all: readonly T[], excluded: readonly string[]) => all.filter((v) => !excluded.includes(v));

function randomizeNationality(d: Draft, rng: Rng): Draft {
  const nat = rng.pick(NATIONALITIES.filter((n) => n.id !== 'other'));
  return { ...d, identity: { ...d.identity, nationalityId: nat.id, birthCountryId: nat.id, primaryLanguage: nat.language, nameCultureId: nat.nameCultureId } };
}

function randomizeName(d: Draft, rng: Rng): Draft {
  const culture = findNameCulture(d.identity.nameCultureId || findNationality(d.identity.nationalityId)?.nameCultureId || 'british');
  const gender = rng.pick(['female', 'male'] as const);
  return {
    ...d,
    identity: {
      ...d.identity,
      firstName: rng.pick(gender === 'female' ? culture.female : culture.male),
      lastName: rng.pick(culture.surnames),
      gender,
      pronouns: gender === 'female' ? 'ela' : 'ele',
    },
  };
}

function randomizeAppearance(d: Draft, rng: Rng): Draft {
  const fantastic = d.campaign.rules.allowFantasticAppearance;
  const eyes = fantastic ? E.EYE_COLOR_IDS : notIn(E.EYE_COLOR_IDS, E.FANTASTIC_EYE_COLORS);
  const hair = fantastic ? E.HAIR_COLOR_IDS : notIn(E.HAIR_COLOR_IDS, E.FANTASTIC_HAIR_COLORS);
  const heterochromia = rng.chance(0.03);
  return {
    ...d,
    appearance: {
      ...d.appearance,
      features: {
        ...d.appearance.features,
        eyeColor: rng.pick(eyes), heterochromia, secondEyeColor: rng.pick(eyes), eyeShape: rng.pick(E.EYE_SHAPE_IDS),
        hairColor: rng.pick(hair), hairLength: rng.pick(notIn(E.HAIR_LENGTH_IDS, ['bald'])), hairStyle: rng.pick(E.HAIR_STYLE_IDS),
        hairTexture: rng.pick(E.HAIR_TEXTURE_IDS), skinTone: rng.pick(E.SKIN_TONE_IDS), faceShape: rng.pick(E.FACE_SHAPE_IDS),
        build: rng.pick(E.BUILD_IDS), freckles: rng.chance(0.25),
      },
    },
  };
}

function randomizeFamily(d: Draft, rng: Rng): Draft {
  const unusual = d.campaign.rules.allowUnusualOrigins;
  const ancestry = rng.pick(unusual ? notIn(E.ANCESTRY_IDS, ['custom']) : (['muggle-born', 'half-blood', 'pure-blood'] as const));
  const conditions: Draft['origin']['conditions'] = [];
  if (rng.chance(0.1)) conditions.push(rng.pick(['orphan', 'adopted', 'raised-by-relatives'] as const));
  if (ancestry === 'muggle-born' && !conditions.includes('orphan')) conditions.push('raised-by-muggles');
  const level = rng.pick(notIn(E.SOCIOECONOMIC_IDS, ['custom', 'aristocratic', 'destitute']));
  const climate = rng.pick(notIn(E.FAMILY_CLIMATE_IDS, ['custom']));
  const next: Draft = {
    ...d,
    origin: { ...d.origin, ancestry, conditions, climate, familySetup: 'generated', socioeconomic: socioeconomicDefaults(level, d.origin.socioeconomic) },
    knowledge: { ...d.knowledge, level: ancestry === 'muggle-born' ? 'none' : ancestry === 'pure-blood' ? 'family' : 'basic-society' },
  };
  return { ...next, origin: { ...next.origin, members: generateFamily(next) } };
}

function randomizePersonality(d: Draft, rng: Rng): Draft {
  const arch = rng.pick(ARCHETYPES.filter((a) => a.id !== 'custom'));
  const base = applyArchetype(d.personality, arch.id);
  const traits = Object.fromEntries(
    E.TRAIT_IDS.map((t) => [t, Math.max(0, Math.min(100, base.traits[t] + rng.int(-15, 15)))]),
  ) as Draft['personality']['traits'];
  return {
    ...d,
    personality: {
      ...base, traits,
      values: rng.shuffle(E.VALUE_IDS).slice(0, rng.int(1, 3)),
      fears: rng.shuffle(notIn(E.FEAR_IDS, ['none-declared'])).slice(0, rng.int(0, 2)),
    },
  };
}

function randomizePotential(d: Draft, rng: Rng): Draft {
  const tiers = (['limited', 'common', 'common', 'common', 'elevated', 'elevated', 'exceptional'] as const).slice();
  const pool: Draft['potential']['tier'][] = d.campaign.rules.allowUnlimitedPotential ? [...tiers, 'unlimited'] : [...tiers];
  return { ...d, potential: { tier: rng.pick(pool), customCeiling: null, customNotes: '' } };
}

function randomizeAffinities(d: Draft, rng: Rng): Draft {
  const areas = Object.fromEntries(E.AFFINITY_AREA_IDS.map((a) => [a, 0])) as Draft['affinities']['areas'];
  for (const a of rng.shuffle(E.AFFINITY_AREA_IDS).slice(0, rng.int(1, 3))) areas[a] = rng.pick([1, 1, 2] as const);
  for (const a of rng.shuffle(E.AFFINITY_AREA_IDS).slice(0, rng.int(0, 2))) if (areas[a] === 0) areas[a] = -1;
  return { ...d, affinities: { general: rng.pick([-1, 0, 0, 1] as const), areas } };
}

function randomizeMotivations(d: Draft, rng: Rng): Draft {
  return { ...d, context: { ...d.context, motivations: rng.shuffle(notIn(E.MOTIVATION_IDS, ['story-reveals'])).slice(0, rng.int(1, 2)) } };
}

function randomizeContext(d: Draft, rng: Rng): Draft {
  const age = draftAge(d);
  const scenarios: Draft['context']['scenarioId'][] =
    age < 11 ? ['home-before-magic', 'family-residence']
      : age === 11 ? ['receiving-letter', 'preparing-supplies', 'diagon-alley', 'hogwarts-express']
        : age <= 17 ? ['later-school-year', 'family-residence']
          : ['after-graduation', 'starting-profession', 'family-residence'];
  return { ...d, context: { ...d.context, scenarioId: rng.pick(scenarios), housePreference: rng.pick(['sorting-hat', 'sorting-hat', 'no-preference'] as const), directHouse: null } };
}

/** Aleatoriza o rascunho respeitando bloqueios e regras. `seed` opcional troca a semente. */
export function randomizeDraft(draft: Draft, seed: string = draft.seed): Draft {
  let d: Draft = { ...draft, seed, generatorVersion: GENERATOR_VERSION, presetId: 'random' };
  const locked = (id: E.GeneratorLockId) => d.locks[id];
  const r = (section: string) => sectionRng(seed, section);
  if (!locked('nationality')) d = randomizeNationality(d, r('nationality'));
  if (!locked('name')) d = randomizeName(d, r('name'));
  if (!locked('appearance')) d = randomizeAppearance(d, r('appearance'));
  if (!locked('context')) d = randomizeContext(d, r('context'));
  if (!locked('family')) d = randomizeFamily(d, r('origin'));
  if (!locked('personality')) d = randomizePersonality(d, r('personality'));
  if (!locked('talents')) d = { ...d, talents: { ...d.talents, picks: randomTalentPicks(r('talents'), d.campaign.rules), custom: d.talents.custom } };
  if (!locked('potential')) d = randomizePotential(d, r('potential'));
  if (!locked('affinities')) d = randomizeAffinities(d, r('affinities'));
  if (!locked('attributes'))
    d = { ...d, attributes: { method: 'random', values: attributesForMethod('random', { age: draftAge(d), rules: d.campaign.rules, rng: r('attributes') }) } };
  if (!locked('motivations')) d = randomizeMotivations(d, r('motivations'));
  return d;
}

/** Sugestão de nome a partir de uma cultura (gerador local, sem serviços externos). */
export function suggestName(cultureId: string, gender: string, seed: string): { firstName: string; lastName: string } {
  const rng = sectionRng(seed, 'name-suggestion');
  const culture = findNameCulture(cultureId);
  const pool = gender === 'female' ? culture.female : gender === 'male' ? culture.male : rng.chance(0.5) ? culture.female : culture.male;
  return { firstName: rng.pick(pool), lastName: rng.pick(culture.surnames) };
}
