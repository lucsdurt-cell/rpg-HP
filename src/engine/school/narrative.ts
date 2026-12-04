/**
 * Ponte da vida escolar com o mestre narrativo (etapa 10). Pura.
 *
 * As cenas de aula do cotidiano (etapa 7.2) passam a usar a GRADE REAL da turma: a disciplina, o
 * professor da época (com uma fala do perfil de ensino dele) e o tempo da aula passa pelas rotinas —
 * a aula da cena é a mesma aula registrada na frequência. Sem matrícula ativa, nada muda.
 */
import { subjectDef } from '@/data/school/subjects';
import { hashRoll } from '@/engine/history/core';
import { dateOf, dayNumber, minuteOfDate, minuteOfDay, weekdayOfDayNumber } from '@/engine/time/calendar';
import type { CampaignRecord } from '@/services/validation/creationSchemas';
import { houseOrNull } from './discipline';
import { institutionAt } from './institution';
import { activeYear } from './simulate';
import { groupFor, groupMeets, timetableFor } from './timetable';

export interface SchoolClassScene {
  subjectName: string;
  room: string;
  teacherName: string;
  teacherRole: string;
  /** Fala de abertura do perfil do professor (texto original do jogo). */
  teacherLine: string | null;
  start: number;
}

/** Aula da turma no meio-dia indicado (manhã = 0, tarde = 1) do dia de `at`; a próxima a começar, senão a primeira. */
export function schoolClassFor(c: CampaignRecord, at: number, slot: 0 | 1): SchoolClassScene | null {
  const s = c.state.school;
  if (!s || s.student.status !== 'enrolled') return null;
  const yr = activeYear(s);
  if (!yr || yr.preCampaign) return null;
  const house = houseOrNull(c.state.protagonist.education.assignedHouse);
  const dn = dayNumber(dateOf(at));
  const wd = weekdayOfDayNumber(dn);
  const tt = timetableFor(yr.startYear);
  const list: Array<{ start: number; sid: (typeof yr.enrollments)[number]['subjectId'] }> = [];
  for (const e of yr.enrollments.filter((x) => x.status === 'active' && x.subjectId !== 'astronomy')) {
    const g = groupFor(tt, yr.year, house, e.subjectId);
    if (!g || !groupMeets(g, yr.startYear, dn)) continue;
    for (const x of g.slots) if (x.day === wd && (slot === 0 ? x.start < 12 * 60 : x.start >= 12 * 60)) list.push({ start: x.start, sid: e.subjectId });
  }
  if (!list.length) return null;
  list.sort((a, b) => a.start - b.start);
  const m = minuteOfDay(at);
  const pick = list.find((x) => x.start + 30 >= m) ?? list[0]!;
  const inst = institutionAt(at, c.state.history ?? null, c.settings.rules.canonFidelity !== 'sandbox');
  const t = inst.teachers[pick.sid];
  const lines = t.profile.lines.open;
  const line = lines.length ? lines[Math.floor(hashRoll(c.seed, 'class-line', String(dn), pick.sid) * lines.length)] ?? null : null;
  const def = subjectDef(pick.sid);
  return { subjectName: def.name, room: def.room, teacherName: t.name, teacherRole: `professor(a) de ${def.name}`, teacherLine: line, start: dn * 1440 + pick.start };
}

/** Primeira aula do protagonista que começa (ou está em curso) entre `from` e `to`, se houver. */
export function classDuring(c: CampaignRecord, from: number, to: number): { name: string; start: number } | null {
  const s = c.state.school;
  const yr = s ? activeYear(s) : null;
  if (!yr) return null;
  const house = houseOrNull(c.state.protagonist.education.assignedHouse);
  const tt = timetableFor(yr.startYear);
  const dn = dayNumber(dateOf(from));
  const dayStart = minuteOfDate(dateOf(from));
  let best: { name: string; start: number } | null = null;
  for (const e of yr.enrollments.filter((x) => x.status === 'active')) {
    const g = groupFor(tt, yr.year, house, e.subjectId);
    if (!g || !groupMeets(g, yr.startYear, dn)) continue;
    for (const slot of g.slots.filter((x) => x.day === weekdayOfDayNumber(dn))) {
      const a = dayStart + slot.start;
      if (a < to && a + g.minutes > from && (!best || a < best.start)) best = { name: subjectDef(e.subjectId).name, start: a };
    }
  }
  return best;
}

