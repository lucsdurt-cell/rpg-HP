/**
 * Agendas e disponibilidade dos NPCs (etapa 9, bloco 9D, §34–§38). Puro.
 *
 * Onde a pessoa está depende do papel, da idade, do calendário escolar (etapa 4) e dos cargos
 * datados da biblioteca (etapa 7). Ninguém está "disponível" só porque o protagonista quer:
 * aulas, trabalho e férias valem para todos (§36).
 */
import { LORE_ENTITIES } from '@/data/lore';
import { HOME_PLACE, SCHEDULE_TEMPLATES, type DayKind, type SlotId, type SlotPlan } from '@/data/npc/schedules';
import { hogwartsStaffAt, momentOf } from '@/engine/lore/canon';
import { academicStatus } from '@/engine/time/academic';
import { dateOf, weekdayOf } from '@/engine/time/calendar';
import type { NpcPlace } from '@/types/npc';
import { ageAt, schoolYearOf, type NpcIdentity } from './registry';

const staffCache = new Map<number, Set<string>>();

/** Ids da equipe de Hogwarts no mês do minuto (cache por mês). */
export function hogwartsStaffIds(minute: number): Set<string> {
  const d = dateOf(minute);
  const k = d.year * 100 + d.month;
  let hit = staffCache.get(k);
  if (!hit) {
    hit = new Set(hogwartsStaffAt(LORE_ENTITIES, momentOf(minute)).map((s) => s.id));
    staffCache.set(k, hit);
  }
  return hit;
}

const phaseCache = new Map<number, 'term' | 'holiday' | 'exams'>();
export function hogwartsPhase(minute: number): 'term' | 'holiday' | 'exams' {
  const day = Math.floor(minute / 1440);
  let hit = phaseCache.get(day);
  if (!hit) {
    hit = academicStatus('hogwarts', dateOf(minute), null).phase;
    if (phaseCache.size > 5000) phaseCache.clear();
    phaseCache.set(day, hit);
  }
  return hit;
}

const SCHOOL_ROLES = new Set(['student', 'teacher', 'headmaster', 'staff']);

/** A pessoa pertence a Hogwarts neste minuto (aluno matriculado ou membro da equipe)? */
export function belongsToHogwarts(ident: NpcIdentity, minute: number): boolean {
  if (ident.role === 'student') {
    if (!ident.house) return false;
    const age = ageAt(ident, minute);
    return schoolYearOf(ident, minute) !== null && (age === null || (age >= 10 && age <= 19));
  }
  if (ident.role === 'teacher' || ident.role === 'headmaster' || ident.role === 'staff') return ident.generated || hogwartsStaffIds(minute).has(ident.id);
  return false;
}

/** Está no castelo agora (pertence à escola e é período letivo; a equipe fixa fica nas férias também). */
export function atSchool(ident: NpcIdentity, minute: number): boolean {
  if (!belongsToHogwarts(ident, minute)) return false;
  if (hogwartsPhase(minute) !== 'holiday') return true;
  return ident.profile.schedule === 'school-staff' || ident.profile.schedule === 'headmaster';
}

export function dayKindFor(ident: NpcIdentity, minute: number): DayKind {
  const wd = weekdayOf(minute);
  const weekend = wd === 0 || wd === 6;
  if (SCHOOL_ROLES.has(ident.role) && belongsToHogwarts(ident, minute)) {
    if (hogwartsPhase(minute) === 'holiday') return 'holiday';
    return weekend ? 'school-weekend' : 'school-weekday';
  }
  return weekend ? 'school-weekend' : 'school-weekday';
}

/** Plano do período (parte fixa + horas livres). Alunos fora da escola seguem a agenda de casa. */
export function slotPlan(ident: NpcIdentity, minute: number, slot: SlotId): SlotPlan {
  let template = ident.profile.schedule;
  if (template === 'student' && !belongsToHogwarts(ident, minute)) template = 'child-home';
  if ((template === 'teacher' || template === 'headmaster' || template === 'school-staff') && !belongsToHogwarts(ident, minute)) template = 'retired';
  return SCHEDULE_TEMPLATES[template][dayKindFor(ident, minute)][slot];
}

/** Lugar efetivo de uma atividade, conforme a pessoa está na escola ou não. */
export function placeFor(place: NpcPlace, inSchool: boolean): NpcPlace {
  return inSchool ? place : (HOME_PLACE[place] ?? place);
}

/** Chave de encontro: pessoas na mesma chave podem interagir (mesmo lugar e mesmo "mundo"). */
export function meetKey(ident: NpcIdentity, inSchool: boolean, place: NpcPlace): string {
  if (inSchool) {
    // Salas comunais e dormitórios são por casa.
    if ((place === 'common-room' || place === 'dormitory') && ident.house) return `hw:${place}:${ident.house}`;
    return `hw:${place}`;
  }
  return place === 'home' ? `home:${ident.lore?.social.familyId ?? ident.id}` : `out:${place}`;
}
