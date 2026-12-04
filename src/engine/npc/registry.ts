/**
 * Elenco dos NPCs (etapa 9). Puro. Une três fontes, sem duplicar dados:
 *  - biblioteca de lore (etapa 7): nome, nascimento, casa, papéis, morte de referência;
 *  - perfis de referência (`data/npc/profiles.ts`): estimativas usadas pelo motor;
 *  - população procedural (instâncias com `generated`), para pessoas fora da biblioteca.
 *
 * Personagens da biblioteca sem perfil detalhado recebem um perfil BÁSICO derivado (traços típicos
 * com pequena variação determinística), sempre marcado como estimativa.
 */
import { CHARACTERS } from '@/data/lore';
import { NPC_PROFILE_BY_ID } from '@/data/npc/profiles';
import { TRAIT_IDS, type TraitId } from '@/data/npc/vocabulary';
import { hashRoll } from '@/engine/history/core';
import { dateOf } from '@/engine/time/calendar';
import type { HistoryState } from '@/services/validation/historySchemas';
import type { NpcInstance } from '@/services/validation/socialSchemas';
import type { CharacterDefinition, DevelopmentProfile } from '@/types/lore';
import type { NpcProfile, NpcRole, ScheduleTemplateId } from '@/types/npc';

export const CHARACTER_BY_ID: ReadonlyMap<string, CharacterDefinition> = new Map(CHARACTERS.map((c) => [c.id, c]));

export interface NpcIdentity {
  id: string;
  name: string;
  gender: 'm' | 'f' | 'x';
  house: 'gryffindor' | 'hufflepuff' | 'ravenclaw' | 'slytherin' | null;
  birth: { year: number; month: number; day: number } | null;
  entryYear: number | null;
  deathYear: number | null;
  role: NpcRole;
  profile: NpcProfile;
  /** Perfil derivado automaticamente (não há perfil de referência escrito à mão). */
  derived: boolean;
  development: DevelopmentProfile;
  potential: 'limited' | 'common' | 'elevated' | 'exceptional';
  magical: boolean;
  lore: CharacterDefinition | null;
  generated: boolean;
}

const ROLE_FROM_LORE: Array<[string, NpcRole, ScheduleTemplateId]> = [
  ['headmaster', 'headmaster', 'headmaster'],
  ['teacher', 'teacher', 'teacher'],
  ['school-staff', 'staff', 'school-staff'],
  ['student', 'student', 'student'],
  ['ministry', 'official', 'worker'],
  ['auror', 'official', 'worker'],
  ['merchant', 'shopkeeper', 'shopkeeper'],
  ['researcher', 'researcher', 'worker'],
  ['journalist', 'worker', 'worker'],
  ['healer', 'staff', 'worker'],
  ['family', 'parent', 'home-parent'],
  ['muggle', 'worker', 'worker'],
];

const AFF_TO_INTEREST: Record<string, string> = {
  charms: 'studies', transfiguration: 'studies', potions: 'potions', herbology: 'plants', creatures: 'creatures', defense: 'defense', flying: 'flying',
  'mind-magic': 'mysteries', 'ancient-magic': 'books', alchemy: 'potions', runes: 'books', arithmancy: 'books', healing: 'potions', artificery: 'inventions',
};

/** Perfil básico derivado de um verbete da biblioteca (estimativa; nunca "oficial"). */
function deriveProfile(ch: CharacterDefinition): NpcProfile {
  const roles = ch.roles as string[];
  const [, role, schedule] = ROLE_FROM_LORE.find(([r]) => roles.includes(r)) ?? ['', 'worker' as NpcRole, 'worker' as ScheduleTemplateId];
  const traits: Partial<Record<TraitId, number>> = {};
  for (const t of TRAIT_IDS) traits[t] = Math.round(40 + 20 * hashRoll('npc-derived', ch.id, t));
  const interests = [...new Set(ch.magic.affinities.map((a) => AFF_TO_INTEREST[a] ?? 'studies'))].slice(0, 3);
  if (roles.includes('athlete')) interests.unshift('quidditch');
  return {
    id: ch.id, detail: 'basic', role, schedule, traits, values: { friendship: 55, family: 55, knowledge: 50 }, interests: interests.length ? interests : ['gossip'],
    fears: [], ambitions: role === 'student' ? ['goal.pass-exams', 'goal.make-friends'] : role === 'teacher' || role === 'headmaster' ? ['goal.teach'] : ['goal.career', 'goal.family'],
    specialties: [], romance: 'reserved', notes: 'Perfil básico derivado automaticamente da biblioteca: traços típicos com variação pequena (estimativa do sistema).',
    voice: { formality: role === 'student' ? 30 : 60, verbosity: 50, humor: 45, directness: 55, questions: 45, warmth: 55, topics: interests.length ? interests : ['gossip'], quirks: [] },
  };
}

const identityCache = new Map<string, NpcIdentity>();

export function loreIdentity(id: string): NpcIdentity | null {
  const hit = identityCache.get(id);
  if (hit) return hit;
  const ch = CHARACTER_BY_ID.get(id);
  if (!ch) return null;
  const prof = NPC_PROFILE_BY_ID.get(id);
  const b = ch.identity.birth;
  const by = b ? (b.year ?? b.earliestYear) : null;
  const ident: NpcIdentity = {
    id,
    name: ch.names.display,
    gender: ch.identity.gender === 'male' ? 'm' : ch.identity.gender === 'female' ? 'f' : 'x',
    house: ch.social.house,
    birth: by !== null && by !== undefined ? { year: by, month: b?.month ?? 6, day: b?.day ?? 1 } : null,
    entryYear: ch.social.schoolEntryYear,
    deathYear: ch.identity.death ? (ch.identity.death.year ?? ch.identity.death.latestYear ?? null) : null,
    role: (prof ?? deriveProfile(ch)).role,
    profile: prof ?? deriveProfile(ch),
    derived: !prof,
    development: ch.development.profile,
    potential: ch.development.potential,
    magical: ch.development.magical,
    lore: ch,
    generated: false,
  };
  identityCache.set(id, ident);
  return ident;
}

/** Identidade de uma pessoa gerada (instância com `generated`). */
export function generatedIdentity(inst: NpcInstance): NpcIdentity | null {
  const g = inst.generated;
  if (!g) return null;
  const traits: Partial<Record<TraitId, number>> = {};
  for (const t of TRAIT_IDS) traits[t] = g.traits[t] ?? 50;
  const profile: NpcProfile = {
    id: inst.id, detail: 'basic', role: g.role, schedule: g.schedule, traits, values: { friendship: 60, knowledge: 50, family: 55 }, interests: g.interests,
    fears: [], ambitions: g.role === 'student' ? ['goal.pass-exams', 'goal.make-friends'] : ['goal.career'], specialties: [], romance: 'reserved',
    notes: 'Pessoa da população procedural (não canônica).', voice: { formality: 30, verbosity: 50, humor: 50, directness: 50, questions: 50, warmth: 55, topics: g.interests, quirks: [] },
  };
  return {
    id: inst.id, name: g.name, gender: g.gender, house: g.house, birth: { year: g.birthYear, month: 6, day: 1 }, entryYear: g.entryYear, deathYear: null, role: g.role,
    profile, derived: true, development: 'common', potential: 'common', magical: true, lore: null, generated: true,
  };
}

export function identityOf(id: string, inst?: NpcInstance | null): NpcIdentity | null {
  if (inst?.generated) return generatedIdentity(inst);
  return loreIdentity(id);
}

/** Idade em anos completos no minuto (null = desconhecida). */
export function ageAt(ident: Pick<NpcIdentity, 'birth'>, minute: number): number | null {
  if (!ident.birth) return null;
  const d = dateOf(minute);
  let age = d.year - ident.birth.year;
  if (d.month < ident.birth.month || (d.month === ident.birth.month && d.day < ident.birth.day)) age -= 1;
  return age;
}

/** Vivo no minuto: a linha temporal da campanha manda quando acompanha a pessoa; senão, a referência. */
export function aliveAt(ident: NpcIdentity, minute: number, h?: HistoryState | null): boolean {
  const p = h?.people[ident.id];
  if (p) return p.alive || (p.diedAt !== null && minute < p.diedAt);
  const age = ageAt(ident, minute);
  if (age !== null && (age < 0 || age > 120)) return false;
  if (ident.deathYear !== null && dateOf(minute).year > ident.deathYear) return false;
  return true;
}

/** Ano escolar (1–7) de um aluno no minuto, pela data de ingresso. */
export function schoolYearOf(ident: NpcIdentity, minute: number): number | null {
  if (ident.entryYear === null) return null;
  const d = dateOf(minute);
  const startYear = d.month >= 9 ? d.year : d.year - 1;
  const y = startYear - ident.entryYear + 1;
  return y >= 1 && y <= 7 ? y : null;
}

/** Personagens da biblioteca relevantes para a vida social (humanos e seres com papel social). */
export function loreRoster(): string[] {
  const SKIP = new Set(['historical', 'ghost', 'other-being', 'goblin']);
  return CHARACTERS.filter((c) => !c.roles.some((r) => SKIP.has(r)) || c.roles.includes('teacher') || c.roles.includes('headmaster') || c.roles.includes('school-staff')).map((c) => c.id);
}
