/**
 * Contexto de um dia para um personagem: data, dia da semana, estação, idade, situação escolar,
 * fase acadêmica e local. Tudo DERIVADO (nada armazenado), a partir do relógio do mundo.
 */
import { NeedsRules } from '@/data/rules/timeRules';
import { findLocation } from '@/data/time/locations';
import type { CharacterTimeProfile, TimeState } from '@/services/validation/timeSchemas';
import type { ProtagonistRecord } from '@/services/validation/creationSchemas';
import { schoolStatusAt } from '@/engine/creation/dates';
import { academicStatus, type AcademicCalendar, type AcademicPhase } from './academic';
import { ageInYears } from './age';
import { compareDates, dateFromDayNumber, weekdayOfDayNumber, type WorldDate } from './calendar';
import { seasonAt, regionOf, type Season } from './seasons';

/** Dados mínimos de um personagem para o motor temporal. */
export interface TimeCharacter {
  id: string;
  birthDate: WorldDate | null;
  /** Região de origem (estações e local base). */
  regionId: string;
}

/** Protagonista da campanha → personagem do motor temporal (região = nacionalidade). */
export function timeCharacterOf(p: Pick<ProtagonistRecord, 'id' | 'birthDate' | 'identity'>): TimeCharacter {
  return { id: p.id, birthDate: p.birthDate, regionId: p.identity.nationalityId };
}

export interface DayContext {
  dayIndex: number;
  date: WorldDate;
  weekday: number;
  weekend: boolean;
  season: Season;
  age: number | null;
  /** Ano escolar (1–7) quando o personagem é estudante neste dia; null caso contrário. */
  schoolYear: number | null;
  /** Fase acadêmica (null quando não é estudante). */
  academic: AcademicPhase | null;
  academicLabel: string | null;
  /** Local onde o personagem passa o dia (destino, em dias de viagem). */
  locationId: string;
  /** Local da noite anterior (diferente de locationId = dia de viagem). */
  previousLocationId: string;
  /** Recursos disponíveis (local + personagem). */
  resources: ReadonlySet<string>;
}

/** Ano letivo de Hogwarts: em Hogwarts de 1º/set a 30/jun (inclusive); férias de verão em casa (regra de design). */
function schoolLocationFor(profile: CharacterTimeProfile, date: WorldDate, schoolYear: number | null, overrides: readonly AcademicCalendar[]): string {
  if (schoolYear === null || !profile.schoolId || !profile.termLocationId) return profile.baseLocationId;
  const st = academicStatus(profile.schoolId, date, schoolYear, overrides);
  const summer = st.periods.some((p) => p.id.startsWith('summer'));
  if (summer) return profile.baseLocationId;
  // Antes de 1º/set do ano escolar (ex.: agosto) a fase cai no verão; dentro do ano letivo, escola.
  return profile.termLocationId;
}

export function dayContext(state: Pick<TimeState, 'academicOverrides'>, profile: CharacterTimeProfile, ch: TimeCharacter, dayIndex: number): DayContext {
  const date = dateFromDayNumber(dayIndex);
  const prev = dateFromDayNumber(dayIndex - 1);
  const weekday = weekdayOfDayNumber(dayIndex);
  const age = ch.birthDate && compareDates(date, ch.birthDate) >= 0 ? ageInYears(ch.birthDate, date) : null;
  const schoolYearAt = (d: WorldDate): number | null => {
    if (!ch.birthDate || !profile.schoolId) return null;
    const s = schoolStatusAt(ch.birthDate, d);
    return s.kind === 'in-school' ? s.year : null;
  };
  const schoolYear = schoolYearAt(date);
  let academic: AcademicPhase | null = null;
  let academicLabel: string | null = null;
  if (schoolYear !== null && profile.schoolId) {
    const st = academicStatus(profile.schoolId, date, schoolYear, state.academicOverrides);
    academic = st.phase;
    academicLabel = st.label;
  }
  const locationId = schoolLocationFor(profile, date, schoolYear, state.academicOverrides);
  const previousLocationId = schoolLocationFor(profile, prev, schoolYearAt(prev), state.academicOverrides);
  const region = regionOf(findLocation(locationId)?.regionId ?? ch.regionId);
  const resources = new Set([...(findLocation(locationId)?.provides ?? []), ...profile.resources]);
  return {
    dayIndex, date, weekday, weekend: weekday === 0 || weekday === 6, season: seasonAt(date, region.hemisphere), age, schoolYear, academic, academicLabel,
    locationId, previousLocationId, resources,
  };
}

/** Necessidade de sono (horas): configurada no perfil ou pela faixa etária. */
export function sleepNeedHours(profile: CharacterTimeProfile, age: number | null): number {
  if (profile.sleepNeedHours !== null) return profile.sleepNeedHours;
  const a = age ?? 30;
  for (const row of NeedsRules.sleepNeedByAge) if (a <= row.maxAge) return row.hours;
  return 8;
}
