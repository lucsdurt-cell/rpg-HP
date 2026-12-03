/** Família inicial: geração reproduzível, validação de IDs e vínculos. Simulação: etapa 18. */
import { findNameCulture } from '@/data/creation/names';
import type { CharacterCreationDraft, FamilyMember, FamilyRelationship } from '@/services/validation/creationSchemas';
import type { KINSHIP_IDS } from '@/types/creationEnums';
import { compareDates, isValidGameDate, type SimpleDate } from './dates';
import { issue, type CreationIssue } from './issues';
import { hashSeed, sectionRng, type Rng } from './rng';

type Kinship = (typeof KINSHIP_IDS)[number];
const PARENT_KINSHIPS: readonly Kinship[] = ['father', 'mother', 'adoptive-father', 'adoptive-mother'];
const GRANDPARENT_KINSHIPS: readonly Kinship[] = ['grandfather', 'grandmother'];

const MUGGLE_JOBS = ['Professora', 'Mecânico', 'Enfermeira', 'Comerciante', 'Contador', 'Motorista', 'Cozinheira', 'Bibliotecário'];
const WIZARD_JOBS = ['Funcionária do Ministério', 'Comerciante do Beco Diagonal', 'Curandeiro', 'Herbologista', 'Pesquisadora', 'Artesão de vassouras'];

/** ID determinístico e único dentro da família gerada. */
export const familyMemberId = (seed: string, index: number) => `fam-${hashSeed(`${seed}:family:${index}`).toString(36)}-${index}`;

export function emptyFamilyMember(id: string, kinship: Kinship, nationalityId: string): FamilyMember {
  return {
    id, firstName: '', lastName: '', kinship, birthDate: null, nationalityId, occupation: '',
    magicalStatus: 'unknown', personalitySummary: '', lifeStatus: 'alive', bond: 'close', description: '',
  };
}

function parentMagic(rng: Rng, ancestry: string, index: number): FamilyMember['magicalStatus'] {
  if (ancestry === 'muggle-born') return 'muggle';
  if (ancestry === 'pure-blood') return 'witch-wizard';
  if (ancestry === 'half-blood') return index === 0 ? 'witch-wizard' : rng.chance(0.5) ? 'muggle' : 'witch-wizard';
  return 'unknown';
}

/**
 * Gera a família a partir da semente, da ascendência, das condições e do clima familiar.
 * Sem tragédias forçadas: falecimentos só ocorrem quando a condição "órfão" foi escolhida.
 */
export function generateFamily(draft: CharacterCreationDraft): FamilyMember[] {
  const rng = sectionRng(draft.seed, 'family');
  const { ancestry, conditions, climate } = draft.origin;
  const culture = findNameCulture(draft.identity.nameCultureId);
  const lastName = draft.identity.lastName.trim() || rng.pick(culture.surnames);
  const birthYear = draft.context.birthDate.year;
  const nationalityId = draft.identity.nationalityId;
  const members: FamilyMember[] = [];
  const usedNames = new Set<string>([draft.identity.firstName.trim()]);
  /** Evita familiares com o mesmo primeiro nome (e com o nome do protagonista). */
  const uniqueName = (pool: readonly string[]) => {
    const free = pool.filter((n) => !usedNames.has(n));
    const name = rng.pick(free.length > 0 ? free : pool);
    usedNames.add(name);
    return name;
  };
  const bond = (): FamilyMember['bond'] =>
    climate === 'conflicted' || climate === 'unstable' ? rng.pick(['tense', 'distant', 'neutral'] as const)
      : climate === 'distant' || climate === 'reserved' ? rng.pick(['neutral', 'distant'] as const)
        : rng.pick(['very-close', 'close'] as const);
  const add = (kinship: Kinship, female: boolean, yearOffset: number, magic: FamilyMember['magicalStatus'], extra: Partial<FamilyMember> = {}) => {
    const year = birthYear - yearOffset;
    // Nunca gerar um familiar nascido depois da data inicial da campanha.
    if (year > draft.context.startDate.year) return;
    const birthDate: SimpleDate = { year, month: rng.int(1, 12), day: rng.int(1, 28) };
    const isMagic = magic === 'witch-wizard';
    members.push({
      ...emptyFamilyMember(familyMemberId(draft.seed, members.length), kinship, nationalityId),
      firstName: uniqueName(female ? culture.female : culture.male),
      lastName,
      birthDate: year >= 1 ? birthDate : null,
      magicalStatus: magic,
      occupation: rng.pick(isMagic ? WIZARD_JOBS : MUGGLE_JOBS),
      bond: bond(),
      ...extra,
    });
  };

  const orphan = conditions.includes('orphan');
  const unknownFamily = conditions.includes('unknown-family');
  const adopted = conditions.includes('adopted');
  const byRelatives = conditions.includes('raised-by-relatives');

  if (unknownFamily) return members;
  if (!orphan && !adopted) {
    add('mother', true, rng.int(22, 38), parentMagic(rng, ancestry, 0));
    add('father', false, rng.int(22, 40), parentMagic(rng, ancestry, 1));
  }
  if (orphan) {
    add('mother', true, rng.int(22, 38), parentMagic(rng, ancestry, 0), { lifeStatus: 'deceased', bond: 'unknown', occupation: '' });
    add('father', false, rng.int(22, 40), parentMagic(rng, ancestry, 1), { lifeStatus: 'deceased', bond: 'unknown', occupation: '' });
  }
  if (adopted) {
    const muggles = conditions.includes('raised-by-muggles');
    add('adoptive-mother', true, rng.int(28, 45), muggles ? 'muggle' : 'unknown');
    add('adoptive-father', false, rng.int(28, 45), muggles ? 'muggle' : 'unknown');
  }
  if (byRelatives || (orphan && !adopted)) {
    const magic = conditions.includes('raised-by-muggles') ? 'muggle' : conditions.includes('raised-by-wizards') ? 'witch-wizard' : parentMagic(rng, ancestry, 0);
    add(rng.chance(0.5) ? 'aunt' : 'uncle', rng.chance(0.5), rng.int(25, 45), magic);
  }
  const siblings = rng.int(0, 2);
  for (let i = 0; i < siblings; i += 1) {
    const female = rng.chance(0.5);
    add(female ? 'sister' : 'brother', female, rng.int(-6, 6) || 2, 'unknown');
  }
  if (rng.chance(0.5)) {
    const female = rng.chance(0.5);
    add(female ? 'grandmother' : 'grandfather', female, rng.int(50, 70), parentMagic(rng, ancestry, 0));
  }
  return members;
}

/** Vínculos protagonista → familiar (fonte: dados do familiar). */
export function buildRelationships(protagonistId: string, members: readonly FamilyMember[]): FamilyRelationship[] {
  return members.map((m) => ({ id: `rel-${m.id}`, fromId: protagonistId, toId: m.id, kinship: m.kinship, bond: m.bond }));
}

export function checkFamily(members: readonly FamilyMember[], protagonistBirth: SimpleDate): CreationIssue[] {
  const out: CreationIssue[] = [];
  const ids = new Set<string>();
  for (const m of members) {
    if (ids.has(m.id)) out.push(issue('error', 'origem', 'family-duplicate-id', `Identificador de familiar repetido: ${m.id}.`));
    ids.add(m.id);
    if (m.birthDate && !isValidGameDate(m.birthDate)) out.push(issue('error', 'origem', 'family-invalid-date', `Data de nascimento inválida para ${m.firstName || 'familiar'}.`));
    if (m.birthDate && [...PARENT_KINSHIPS, ...GRANDPARENT_KINSHIPS].includes(m.kinship) && compareDates(m.birthDate, protagonistBirth) >= 0)
      out.push(issue('error', 'origem', 'family-parent-younger', `${m.firstName || 'Um ascendente'} não pode ter nascido depois do protagonista.`));
  }
  const parentsByKinship = (k: Kinship) => members.filter((m) => m.kinship === k && m.lifeStatus !== 'unknown').length;
  for (const k of ['father', 'mother'] as const)
    if (parentsByKinship(k) > 1) out.push(issue('unusual', 'origem', 'family-multiple-parents', 'Mais de um familiar com o mesmo vínculo parental (permitido, mas incomum).'));
  return out;
}

/** Referências dos vínculos devem apontar para entidades existentes. */
export function checkRelationships(protagonistId: string, members: readonly FamilyMember[], rels: readonly FamilyRelationship[]): string[] {
  const ids = new Set(members.map((m) => m.id));
  return rels.filter((r) => r.fromId !== protagonistId || !ids.has(r.toId)).map((r) => r.id);
}
