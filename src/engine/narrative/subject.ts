/**
 * Recorte da campanha usado pelo mestre narrativo (etapa 6). Puro: lê só dados confirmados da
 * criação e do estado atual — idade e situação escolar sempre DERIVADAS (nunca armazenadas), casa
 * nunca atribuída antes da seleção, nada inventado (§10–§11).
 */
import { KINSHIP_INFO, MOTIVATION_INFO } from '@/data/creation/options';
import { ageAt, schoolStatusAt, type SchoolStatus } from '@/engine/creation/dates';
import { fromWorldMinute } from '@/engine/time/calendar';
import type { CampaignRecord } from '@/services/validation/creationSchemas';
import type { ScenePerson, Temperament } from '@/services/validation/narrativeSchemas';
import { genderFromPronouns, type Voice } from './text';
import { DEFAULT_PREFS } from '@/data/rules/narrativeRules';

export interface NarrativeSubject {
  campaignId: string;
  protagonistId: string;
  name: string;
  voice: Voice;
  now: number;
  age: number;
  school: SchoolStatus;
  /** Escola de magia em período letivo (setembro–junho) com o aluno matriculado. */
  inSchoolTerm: boolean;
  scenarioId: string;
  locationLabel: string;
  ancestry: string;
  family: ScenePerson[];
  goals: string[];
  /** Pessoas que moram com o protagonista (menor de idade ou cenário de residência familiar). */
  livesWithFamily: boolean;
}

const BOND_TEMPERAMENT: Record<string, Temperament> = {
  'very-close': 'warm', close: 'warm', neutral: 'serious', distant: 'aloof', tense: 'irritable', hostile: 'irritable', unknown: 'serious',
};
const HOUSEHOLD = new Set(['father', 'mother', 'adoptive-father', 'adoptive-mother', 'brother', 'sister', 'sibling', 'grandfather', 'grandmother', 'guardian']);

export function narrativeSubject(c: CampaignRecord): NarrativeSubject {
  const p = c.state.protagonist;
  const now = c.state.time.clock.now;
  const dt = fromWorldMinute(now);
  const date = { year: dt.year, month: dt.month, day: dt.day };
  const age = ageAt(p.birthDate, date);
  const school = schoolStatusAt(p.birthDate, date);
  const inSchoolTerm = school.kind === 'in-school' && p.education.schoolId !== 'none' && p.education.schoolId !== 'home-education' && (dt.month >= 9 || dt.month <= 6);
  const name = p.identity.nickname || p.identity.firstName || 'Protagonista';
  const livesWithFamily = age < 18 || c.initialContext.scenarioId === 'family-residence';
  const family: ScenePerson[] = c.state.family
    .filter((m) => m.lifeStatus === 'alive' && HOUSEHOLD.has(m.kinship))
    .slice(0, 5)
    .map((m) => ({
      id: m.id,
      name: [m.firstName, m.lastName].filter(Boolean).join(' ') || KINSHIP_INFO[m.kinship].label,
      role: KINSHIP_INFO[m.kinship].label.toLowerCase(),
      temperament: BOND_TEMPERAMENT[m.bond] ?? 'serious',
      source: 'family' as const,
      available: null,
    }));
  return {
    campaignId: c.id,
    protagonistId: p.id,
    name,
    voice: { perspective: (c.state.narrative?.prefs ?? DEFAULT_PREFS).perspective, name, gender: genderFromPronouns(p.identity.pronouns) },
    now,
    age,
    school,
    inSchoolTerm,
    scenarioId: c.initialContext.scenarioId,
    locationLabel: c.initialContext.locationLabel,
    ancestry: p.origin.ancestry,
    family,
    goals: [...p.motivations.ids.map((m) => MOTIVATION_INFO[m].label), ...(p.motivations.initialGoals ? [p.motivations.initialGoals] : [])].slice(0, 6),
    livesWithFamily,
  };
}
