/**
 * Simulação escolar (etapa 10). Pura e determinística: mesma campanha, mesmo resultado.
 *
 * A escola NÃO tem relógio próprio: tudo é avaliado até `state.time.clock.now` (etapa 4), dia a dia,
 * mas só nos marcos (cartas, início do ano, semanas, deveres, provas, banquetes, fim do ano,
 * resultados). As aulas em si acontecem no motor temporal como rotinas permanentes; daqui saem a
 * frequência (estatísticas reais das rotinas) e a distribuição do conhecimento REAL pelas unidades.
 *
 * Efeitos sobre a agenda (provas, detenções) voltam como `SchoolEffect` para a ponte
 * (`context.ts`) aplicar pelos comandos temporais — a escola nunca escreve no tempo diretamente.
 */
import { FIXED_SCALE } from '@/data/rules/mechanicsRules';
import { DEFAULT_SCHOOL_CONFIG, SCHOOL_RULES_VERSION, SchoolRules } from '@/data/rules/schoolRules';
import { CURRICULUM_VERSION, UNIT_BY_ID, subjectsOfYear, unitsOf, unitsUpTo } from '@/data/school/curriculum';
import { CLUB_BY_ID, LETTER_TEXT, SCHOOL_EVENTS } from '@/data/school/life';
import { CORE_SUBJECTS, ELECTIVE_SUBJECTS, SUBJECTS, NPC_KNOWLEDGE_SLUG, knowledgeSubjectOf, subjectDef, type SubjectId } from '@/data/school/subjects';
import { HOUSE_LABEL } from '@/data/narrative/storyBeats';
import { hashRoll } from '@/engine/history/core';
import { dateOf, dayNumber, dateFromDayNumber, minuteOfDate, minuteOfDay, weekdayOfDayNumber, type WorldDate } from '@/engine/time/calendar';
import type { KnowledgeRecord } from '@/services/validation/mechanicsSchemas';
import type { HistoryState } from '@/services/validation/historySchemas';
import type { Appointment, RoutineDefinition } from '@/services/validation/timeSchemas';
import {
  SCHOOL_SCHEMA_VERSION, type AssessmentResult, type Enrollment, type Grade, type Homework, type SchoolEvent, type SchoolLetter, type SchoolState, type YearRecord,
} from '@/services/validation/schoolSchemas';
import { atLeast, combine, gradeOf, passes, scoreExam } from './assessment';
import { institutionAt, type InstitutionState } from './institution';
import { distribute, subjectMastery, unitRatios, unitRequirement, unitsCoveredBy, canStudyUnit, type Touch } from './learning';
import { addPoints, cupWinner, weeklyAggregate } from './points';
import { examStartDay, groupFor, groupMeets, isTeachingDay, plannedSessions, sessionsUntil, timetableFor, yearEndDay, type HouseId } from './timetable';

const DAY = 1440;

export interface SchoolSelf {
  id: string;
  name: string;
  house: HouseId | null;
  birth: WorldDate | null;
  schoolId: string;
  muggleBorn: boolean;
  /** Atributos efetivos (pontos inteiros). */
  attrs: Record<string, number>;
  /** Fadiga atual (0–100). */
  fatigue: number;
}

export interface NpcStudent {
  id: string;
  name: string;
  house: HouseId | null;
  entryYear: number | null;
  knowledge: ReadonlyArray<{ area: string; subject: string; theory: number; practice: number }>;
}

export interface SchoolCtx {
  now: number;
  seed: string;
  canon: boolean;
  self: SchoolSelf;
  history: HistoryState | null;
  routines: readonly RoutineDefinition[];
  appointments: readonly Appointment[];
  knowledge: readonly KnowledgeRecord[];
  npcs: readonly NpcStudent[];
}

export type SchoolEffect =
  | { kind: 'exam'; examId: string; title: string; start: number; minutes: number }
  | { kind: 'detention'; detentionId: string; title: string; start: number; minutes: number };

export interface SchoolSyncResult {
  state: SchoolState;
  effects: SchoolEffect[];
  events: SchoolEvent[];
}

/* ---------------- Utilidades ---------------- */

export const startYearOf = (d: WorldDate) => (d.month >= 9 ? d.year : d.year - 1);
const md = (d: WorldDate, m: number, day: number) => d.month === m && d.day === day;

/** Ano civil em que o 1º ano começa: 11 anos completos em 1º de setembro. */
export function entryStartYearOf(birth: WorldDate | null): number | null {
  if (!birth) return null;
  const y = birth.year + 11;
  const birthdayAfter = birth.month > 9 || (birth.month === 9 && birth.day > 1);
  return birthdayAfter ? y + 1 : y;
}

export const activeYear = (s: SchoolState): YearRecord | null => s.years.find((y) => y.status === 'active') ?? null;

function pushEvent(s: SchoolState, out: SchoolEvent[], e: Omit<SchoolEvent, 'id'>): SchoolState {
  const ev: SchoolEvent = { ...e, id: `se-${s.seq + 1}` };
  out.push(ev);
  return { ...s, seq: s.seq + 1, events: [...s.events, ev].slice(-400) };
}

function pushLetter(s: SchoolState, l: Omit<SchoolLetter, 'id' | 'read'>): SchoolState {
  return { ...s, seq: s.seq + 1, letters: [...s.letters, { ...l, id: `lt-${s.seq + 1}`, read: false }].slice(-200) };
}

const done = (s: SchoolState, key: string) => s.processed.includes(key);
const mark = (s: SchoolState, key: string): SchoolState => ({ ...s, processed: [...s.processed, key].slice(-400) });

export const knowledgeOf = (list: readonly KnowledgeRecord[], sid: SubjectId) => list.find((k) => k.subject === knowledgeSubjectOf(sid) && k.area === subjectDef(sid).area);

function emptyYear(year: number, startYear: number, preCampaign: boolean, status: YearRecord['status']): YearRecord {
  return {
    year, startYear, status, preCampaign, enrollments: [], sessionsHeld: {}, attendance: {}, missedUnits: [], homework: [], homeworkSummary: {}, exams: [], assessments: [],
    examsScheduled: false, outcome: preCampaign ? 'none' : null, finals: {},
  };
}

/* ---------------- Inicialização ---------------- */

export function initSchool(ctx: SchoolCtx): SchoolState {
  const today = dateOf(ctx.now);
  const sy = startYearOf(today);
  const entry = entryStartYearOf(ctx.self.birth);
  let status: SchoolState['student']['status'] = 'not-enrolled';
  const years: YearRecord[] = [];
  const s0: SchoolState = {
    schemaVersion: SCHOOL_SCHEMA_VERSION, rulesVersion: SCHOOL_RULES_VERSION, curriculumVersion: CURRICULUM_VERSION, config: { ...DEFAULT_SCHOOL_CONFIG },
    initializedAt: ctx.now, syncedUntil: ctx.now, backlog: false,
    student: {
      status, schoolId: ctx.self.schoolId, letterAt: null, replyAt: null, entryStartYear: entry, electives: [], prep: {},
      timeTurner: { status: 'none', at: null, by: '', reason: '' }, dormitory: null, standing: 'good', graduatedAt: null,
    },
    years, learning: {}, classRoutines: {}, routineBaseline: {}, knowledgeBaseline: {}, studyPlans: [], methods: [],
    library: { loans: [], permissions: [], reading: {}, searches: [] }, qualifications: [], points: { ledger: [], totals: {}, cups: [] },
    discipline: { violations: [], detentions: [], warnings: 0, lettersHome: 0 }, roles: [], clubs: { memberships: [], created: [] }, places: { discovered: [] },
    letters: [], events: [], npcResults: [], career: { interests: [], meetingAt: null, goal: null }, reports: [],
    institution: { staffKey: '', headmasterId: null, closed: false, measures: [] }, processed: [], marks: {}, seq: 0,
  };
  if (ctx.self.schoolId === 'home-education') status = 'home-schooled';
  else if (ctx.self.schoolId !== 'hogwarts' && ctx.self.schoolId !== 'none') status = 'other-school';
  else if (ctx.self.schoolId === 'hogwarts' && entry !== null) {
    const y = sy - entry + 1;
    const summer = today.month >= 7 && today.month <= 8;
    if (y < 1) status = y === 0 || (y === 1 && summer) ? 'awaiting-letter' : 'not-eligible';
    else if (y > 7 || (y === 7 && summer)) status = 'graduated-before';
    else {
      status = 'enrolled';
      for (let k = 1; k < y; k++) years.push(emptyYear(k, entry + k - 1, true, 'completed'));
      // Começa no meio do verão: o ano já terminou antes da campanha (sem notas inventadas).
      years.push(summer ? emptyYear(y, sy, true, 'completed') : { ...emptyYear(y, sy, false, 'active'), enrollments: defaultEnrollments(y, [], ctx.now, []) });
    }
  } else if (ctx.self.schoolId === 'none') status = 'not-enrolled';
  const adult = ctx.self.birth && today.year - ctx.self.birth.year >= 18 && status !== 'enrolled';
  return { ...s0, years, student: { ...s0.student, status: adult && status !== 'graduated-before' ? 'adult' : status } };
}

/** Matrículas padrão do ano: obrigatórias + voo (1º) + optativas escolhidas; N.I.E.M. pelas notas. */
export function defaultEnrollments(year: number, electives: readonly SubjectId[], at: number, quals: SchoolState['qualifications'], requirement?: (s: SubjectId) => Grade): Enrollment[] {
  const offered = subjectsOfYear(year);
  const out: Enrollment[] = [];
  for (const s of offered) {
    const core = CORE_SUBJECTS.includes(s) || s === 'flying';
    const chosen = ELECTIVE_SUBJECTS.includes(s) && electives.includes(s);
    if (!core && !chosen) continue;
    if (year >= 6) {
      const owl = quals.find((q) => q.kind === 'owl' && q.subjectId === s);
      // Sem registro de N.O.M. (anos anteriores à campanha): a direção aceita — nada é inventado.
      if (owl && requirement && !atLeast(owl.grade, requirement(s))) continue;
      if (owl && !passes(owl.grade)) continue;
    }
    out.push({ subjectId: s, level: year >= 6 ? 'newt' : 'regular', since: at, status: 'active', reason: '' });
  }
  return out;
}

/* ---------------- Aprendizado e frequência (deltas reais) ---------------- */

const statsOf = (ctx: SchoolCtx, id: string) => ctx.routines.find((r) => r.id === id)?.stats;
const GENERIC_STUDY = new Set(['theory-study', 'guided-study', 'review', 'spaced-review', 'problem-solving', 'research']);

function learningUpdate(s0: SchoolState, ctx: SchoolCtx, inst: InstitutionState, out: SchoolEvent[]): SchoolState {
  let s = s0;
  const yr = activeYear(s);
  const today = dayNumber(dateOf(ctx.now));
  const baseline = { ...s.routineBaseline };
  const kb = { ...s.knowledgeBaseline };
  let learning = s.learning;
  let methods = s.methods;
  const touchesBy = new Map<SubjectId, Touch[]>();
  const add = (sid: SubjectId, t: Touch) => (touchesBy.get(sid) ?? touchesBy.set(sid, []).get(sid)!).push(t);
  let yearRec = yr;
  const classPoints: Array<{ sid: SubjectId; n: number; from: number }> = [];

  // Aulas: frequência pelas estatísticas reais das rotinas.
  if (yearRec && !yearRec.preCampaign) {
    const tt = timetableFor(yearRec.startYear);
    const attendance = { ...yearRec.attendance };
    const held = { ...yearRec.sessionsHeld };
    let missedUnits = [...yearRec.missedUnits];
    for (const e of yearRec.enrollments) {
      const sid = e.subjectId;
      const ids = s.classRoutines[sid] ?? [];
      let dDone = 0;
      let dMissed = 0;
      let dMin = 0;
      for (const id of ids) {
        const st = statsOf(ctx, id);
        if (!st) continue;
        const b = baseline[id] ?? { done: st.done, missed: st.missed, minutes: st.minutes };
        dDone += Math.max(0, st.done - b.done);
        dMissed += Math.max(0, st.missed - b.missed);
        dMin += Math.max(0, st.minutes - b.minutes);
        baseline[id] = { done: st.done, missed: st.missed, minutes: st.minutes };
      }
      const g = groupFor(tt, yearRec.year, ctx.self.house, sid);
      // Aulas já TERMINADAS (as de hoje só depois do horário de fim).
      const endedToday = g && groupMeets(g, yearRec.startYear, today) ? g.slots.filter((x) => x.day === weekdayOfDayNumber(today) && x.start + g.minutes <= minuteOfDay(ctx.now)).length : 0;
      const heldNow = g ? sessionsUntil(g, yearRec.startYear, today - 1) + endedToday : 0;
      const planned = g ? plannedSessions(g, yearRec.startYear) : SchoolRules.pace.expectedSessionsPerYear;
      const prevHeld = held[sid] ?? heldNow;
      held[sid] = heldNow;
      // Aula dada sem registro na agenda (rotina pausada pelo jogador, choque sem Vira-Tempo): é falta.
      if (s.config.schoolAttendanceEnabled && e.status === 'active') dMissed += Math.max(0, heldNow - prevHeld - (dDone + dMissed));
      if (dDone + dMissed === 0) continue;
      const a = attendance[sid] ?? { attended: 0, missed: 0, recovered: 0 };
      attendance[sid] = { ...a, attended: a.attended + dDone, missed: a.missed + dMissed };
      // Unidades dadas pelo professor no período (ritmo da turma, não do protagonista).
      const before = unitsCoveredBy(sid, yearRec.year, Math.max(0, prevHeld - (dDone + dMissed)), planned).length;
      const range = unitsCoveredBy(sid, yearRec.year, Math.max(heldNow, 1), planned).slice(Math.max(0, before - 1));
      const units = range.length ? range : unitsOf(sid, yearRec.year).slice(0, 1);
      // Faltas: as unidades mais recentes do período ficam com conteúdo perdido (aproximação documentada).
      const lostN = dMissed > 0 ? Math.min(units.length, Math.max(1, Math.round((dMissed / (dDone + dMissed)) * units.length))) : 0;
      const lost = lostN ? units.slice(units.length - lostN) : [];
      const attendedUnits = dDone > 0 ? units.slice(0, Math.max(1, units.length - lostN)) : [];
      for (const u of attendedUnits) add(sid, { unitId: u.id, weight: dMin / 60 / attendedUnits.length, kind: 'class' });
      for (const u of attendedUnits) {
        const cur = learning[u.id];
        if (cur) learning = { ...learning, [u.id]: { ...cur, sessions: cur.sessions + Math.round(dDone / attendedUnits.length) } };
        else learning = { ...learning, [u.id]: { t: 0, p: 0, h: 0, sessions: Math.round(dDone / attendedUnits.length), missed: 0, studied: 0, first: ctx.now, last: ctx.now } };
      }
      for (const u of lost) {
        const cur = learning[u.id] ?? { t: 0, p: 0, h: 0, sessions: 0, missed: 0, studied: 0, first: ctx.now, last: ctx.now };
        learning = { ...learning, [u.id]: { ...cur, missed: cur.missed + Math.max(1, Math.round(dMissed / lost.length)) } };
        if (!missedUnits.includes(u.id)) missedUnits.push(u.id);
      }
      if (dMissed > 0) {
        s = pushEvent(s, out, { at: ctx.now, kind: 'attendance', text: `Falta em ${subjectDef(sid).name}: ${dMissed} aula(s). Conteúdo perdido: ${lost.map((u) => u.name).join('; ')}.`.slice(0, 400), importance: 45, known: true });
        if ((attendance[sid]?.missed ?? 0) === SchoolRules.attendance.letterAfterMisses) {
          s = pushLetter(s, { at: ctx.now, from: inst.heads[ctx.self.house ?? 'gryffindor']?.name ?? 'Direção da casa', kind: 'school', title: `Faltas em ${subjectDef(sid).name}`, text: `Registramos ${SchoolRules.attendance.letterAfterMisses} faltas em ${subjectDef(sid).name}. Procure o professor para recuperar o conteúdo.` });
        }
      }
      if (dDone > 0) classPoints.push({ sid, n: dDone, from: a.attended });
    }
    missedUnits = missedUnits.slice(-300);
    yearRec = { ...yearRec, attendance, sessionsHeld: held, missedUnits };
  }

  // Estudo dirigido: planos ativos (rotinas de estudo/prática).
  const studyBySubject = new Map<SubjectId, number>();
  for (const plan of s.studyPlans) {
    let minutes = 0;
    for (const id of plan.routineIds) {
      const st = statsOf(ctx, id);
      if (!st) continue;
      const b = baseline[id] ?? { done: st.done, missed: st.missed, minutes: st.minutes };
      minutes += Math.max(0, st.minutes - b.minutes);
      baseline[id] = { done: st.done, missed: st.missed, minutes: st.minutes };
    }
    if (minutes <= 0) continue;
    studyBySubject.set(plan.subjectId, (studyBySubject.get(plan.subjectId) ?? 0) + minutes);
    const year = yearRec?.year ?? 1;
    const target = studyTarget(s, yearRec, plan, ctx, year);
    if (target) add(plan.subjectId, { unitId: target, weight: minutes / 60, kind: 'study' });
    if (plan.methodId) methods = methods.map((m) => (m.id === plan.methodId ? { ...m, hours: Math.round((m.hours + minutes / 60) * 100) / 100 } : m));
  }
  // Clubes: reuniões viram horas (estatística; o ganho é do motor, pela atividade do clube).
  for (const m of s.clubs.memberships) {
    if (!m.routineId) continue;
    const st = statsOf(ctx, m.routineId);
    if (st) baseline[m.routineId] = { done: st.done, missed: st.missed, minutes: st.minutes };
  }
  // Estudo genérico (rotinas comuns de estudo): conta para os deveres, não para unidades.
  let generic = 0;
  for (const r of ctx.routines) {
    if (!GENERIC_STUDY.has(r.activityId)) continue;
    const b = baseline[r.id] ?? { done: r.stats.done, missed: r.stats.missed, minutes: r.stats.minutes };
    generic += Math.max(0, r.stats.minutes - b.minutes);
    baseline[r.id] = { done: r.stats.done, missed: r.stats.missed, minutes: r.stats.minutes };
  }

  // Conhecimento REAL do motor: o delta desde a última sincronização é distribuído pelas unidades.
  for (const sdef of SUBJECTS) {
    const sid = sdef.id;
    const rec = knowledgeOf(ctx.knowledge, sid);
    const cur = { t: rec?.theoryUnits ?? 0, p: rec?.practiceUnits ?? 0, h: rec?.experienceHours ?? 0 };
    const b = kb[sid] ?? cur;
    kb[sid] = cur;
    const gain = { t: Math.max(0, cur.t - b.t), p: Math.max(0, cur.p - b.p), h: Math.max(0, cur.h - b.h) };
    if (gain.t <= 0 && gain.p <= 0) continue;
    let touches = touchesBy.get(sid) ?? [];
    if (!touches.length) {
      // Ganho sem rotina conhecida (cena narrada, treino direto): vai para a unidade atual da turma.
      const unit = currentUnit(yearRec, sid, ctx, today) ?? unitsUpTo(sid, 7).find((u) => unitRatios(learning[u.id], u.id).t < 1)?.id ?? null;
      if (unit) touches = [{ unitId: unit, weight: 1, kind: 'class' }];
    }
    learning = distribute(learning, gain, touches, ctx.now);
    // Eficiência MEDIDA dos métodos: parte do ganho que coube aos estudos com método.
    const studyW = touches.filter((x) => x.kind === 'study').reduce((x, y) => x + y.weight, 0);
    const totalW = touches.reduce((x, y) => x + y.weight, 0);
    if (studyW > 0) {
      const share = studyW / totalW;
      const planMethods = s.studyPlans.filter((p) => p.subjectId === sid && p.methodId).map((p) => p.methodId);
      methods = methods.map((m) => (planMethods.includes(m.id) ? { ...m, gainT: m.gainT + Math.round((gain.t * share) / planMethods.length / 10), gainP: m.gainP + Math.round((gain.p * share) / planMethods.length / 10) } : m));
    }
  }

  // Recuperação de conteúdo perdido: unidade compreendida sai da lista.
  if (yearRec) {
    const still: string[] = [];
    const attendance = { ...yearRec.attendance };
    for (const u of yearRec.missedUnits) {
      if (unitRatios(learning[u], u).t >= SchoolRules.learning.understood) {
        const sid = UNIT_BY_ID.get(u)?.subjectId;
        if (sid) {
          const a = attendance[sid] ?? { attended: 0, missed: 0, recovered: 0 };
          attendance[sid] = { ...a, recovered: a.recovered + 1 };
          s = pushEvent(s, out, { at: ctx.now, kind: 'study', text: `Conteúdo recuperado: ${UNIT_BY_ID.get(u)?.name ?? u}.`, importance: 35, known: true });
        }
      } else still.push(u);
    }
    yearRec = { ...yearRec, missedUnits: still, attendance };
  }

  // Deveres: minutos de estudo (dirigido primeiro, depois genérico) completam os deveres abertos.
  if (yearRec) {
    let pool = generic;
    const hw = yearRec.homework.map((h) => ({ ...h }));
    for (const h of hw.filter((x) => x.status === 'open').sort((a, b) => a.dueAt - b.dueAt)) {
      const own = studyBySubject.get(h.subjectId) ?? 0;
      const need = h.minutes - h.progressMinutes;
      const fromOwn = Math.min(own, need);
      studyBySubject.set(h.subjectId, own - fromOwn);
      const fromPool = Math.min(pool, need - fromOwn);
      pool -= fromPool;
      h.progressMinutes += fromOwn + fromPool;
      if (h.progressMinutes >= h.minutes) {
        const r = unitRatios(learning[h.unitId], h.unitId);
        h.status = ctx.now > h.dueAt ? 'late' : 'done';
        h.doneAt = ctx.now;
        h.grade = gradeOf(Math.round((0.55 + 0.45 * Math.min(1.5, (r.t + r.p) / 2)) * 1000 * (h.status === 'late' ? 0.85 : 1)));
      }
    }
    yearRec = { ...yearRec, homework: hw };
  }

  if (yearRec) s = { ...s, years: s.years.map((y) => (y.status === 'active' ? yearRec! : y)) };
  s = { ...s, learning, methods, routineBaseline: baseline, knowledgeBaseline: kb };

  // Pontos do protagonista pela participação (autoridade e motivo; sorteio pela semente).
  if (s.config.housePointsEnabled && ctx.self.house && yearRec) {
    for (const cp of classPoints) {
      const t = inst.teachers[cp.sid];
      const unit = currentUnit(yearRec, cp.sid, ctx, today);
      const r = unit ? unitRatios(s.learning[unit], unit) : { t: 0, p: 0 };
      for (let k = 0; k < Math.min(cp.n, 30); k++) {
        const n = cp.from + k;
        const chance = SchoolRules.points.protagonistAward * t.profile.awards * 2 * (0.4 + Math.min(1.2, (r.t + r.p) / 2));
        if (hashRoll(ctx.seed, 'pp', cp.sid, String(yearRec.startYear), String(n)) < chance) {
          const v = SchoolRules.points.min + Math.floor(hashRoll(ctx.seed, 'ppv', cp.sid, String(n)) * (SchoolRules.points.max - SchoolRules.points.min + 1));
          s = addPoints(s, { at: ctx.now, house: ctx.self.house, delta: v, authority: t.name, reason: `Boa participação na aula de ${subjectDef(cp.sid).name}`, studentId: 'self', kind: 'class', startYear: yearRec.startYear });
        }
      }
    }
  }
  return s;
}

/** Unidade atual da turma (ritmo do professor). */
export function currentUnit(yr: YearRecord | null, sid: SubjectId, ctx: Pick<SchoolCtx, 'self'>, today: number): string | null {
  if (!yr) return null;
  const tt = timetableFor(yr.startYear);
  const g = groupFor(tt, yr.year, ctx.self.house, sid);
  if (!g) return null;
  const units = unitsCoveredBy(sid, yr.year, Math.max(1, sessionsUntil(g, yr.startYear, today)), plannedSessions(g, yr.startYear));
  return units.at(-1)?.id ?? unitsOf(sid, yr.year)[0]?.id ?? null;
}

function studyTarget(s: SchoolState, yr: YearRecord | null, plan: SchoolState['studyPlans'][number], ctx: SchoolCtx, year: number): string | null {
  const today = dayNumber(dateOf(ctx.now));
  const sid = plan.subjectId;
  switch (plan.target) {
    case 'unit':
      return plan.unitId && canStudyUnit(s.learning, plan.unitId, s.config.advancedStudyAllowed).ok ? plan.unitId : currentUnit(yr, sid, ctx, today);
    case 'catch-up':
      return yr?.missedUnits.find((u) => UNIT_BY_ID.get(u)?.subjectId === sid) ?? currentUnit(yr, sid, ctx, today);
    case 'review': {
      const done = unitsUpTo(sid, year).filter((u) => (s.learning[u.id]?.sessions ?? 0) > 0 || (s.learning[u.id]?.t ?? 0) > 0);
      return done.sort((a, b) => unitRatios(s.learning[a.id], a.id).t - unitRatios(s.learning[b.id], b.id).t)[0]?.id ?? currentUnit(yr, sid, ctx, today);
    }
    case 'advanced': {
      const all = unitsUpTo(sid, 7);
      const cur = currentUnit(yr, sid, ctx, today);
      const idx = cur ? all.findIndex((u) => u.id === cur) : -1;
      const next = all.slice(idx + 1).find((u) => canStudyUnit(s.learning, u.id, s.config.advancedStudyAllowed).ok);
      return next?.id ?? cur;
    }
    default:
      return currentUnit(yr, sid, ctx, today);
  }
}

/* ---------------- Marcos do calendário ---------------- */

function examPlan(yr: YearRecord, at0: number): YearRecord['exams'] {
  const kind = yr.year === 5 ? 'owl' : yr.year === 7 ? 'newt' : 'final';
  const out: YearRecord['exams'] = [];
  const subjects = yr.enrollments.filter((e) => e.status === 'active' && e.subjectId !== 'flying').map((e) => e.subjectId);
  let dn = dayNumber({ year: yr.startYear + 1, month: 6, day: SchoolRules.exams.startDay });
  for (const sid of subjects) {
    while (weekdayOfDayNumber(dn) === 0 || weekdayOfDayNumber(dn) === 6) dn++;
    const d = dateFromDayNumber(dn);
    const theoryAt = minuteOfDate(d) + SchoolRules.exams.theoryMinute;
    out.push({ id: `ex-${yr.startYear}-${sid}-t`, kind, subjectId: sid, component: 'theory', at: theoryAt, minutes: SchoolRules.exams.theoryMinutes, appointmentId: null, status: 'scheduled' });
    if (subjectDef(sid).classTheory < 0.85) {
      const practicalAt = minuteOfDate(d) + (sid === 'astronomy' ? 22 * 60 + 30 : SchoolRules.exams.practicalMinute);
      out.push({ id: `ex-${yr.startYear}-${sid}-p`, kind, subjectId: sid, component: 'practical', at: practicalAt, minutes: SchoolRules.exams.practicalMinutes, appointmentId: null, status: 'scheduled' });
    }
    dn++;
  }
  return out.filter((e) => e.at > at0).slice(0, 40);
}

function examResult(s: SchoolState, yr: YearRecord, ex: YearRecord['exams'][number], ctx: SchoolCtx, inst: InstitutionState): AssessmentResult {
  const sid = ex.subjectId;
  const rec = knowledgeOf(ctx.knowledge, sid);
  const from = ex.kind === 'newt' ? 6 : ex.kind === 'owl' ? 1 : yr.year;
  const units = unitsUpTo(sid, yr.year).filter((u) => u.year >= from);
  const req = units.reduce((a, u) => ({ t: a.t + unitRequirement(u.id).t, p: a.p + unitRequirement(u.id).p }), { t: 0, p: 0 });
  const reqAll = unitsUpTo(sid, yr.year).reduce((a, u) => ({ t: a.t + unitRequirement(u.id).t, p: a.p + unitRequirement(u.id).p }), { t: 0, p: 0 });
  const unitM = subjectMastery(s.learning, sid, from, yr.year);
  // Conhecimento total do motor (inclui anos anteriores à campanha, sem inventar unidades).
  const recRatio = { t: (rec?.theoryUnits ?? 0) / Math.max(1, reqAll.t), p: (rec?.practiceUnits ?? 0) / Math.max(1, reqAll.p) };
  const mastery = ex.component === 'theory' ? Math.max(unitM.t, recRatio.t) : Math.max(unitM.p, recRatio.p);
  const sessionsHours = (sid === 'astronomy' ? SchoolRules.pace.expectedAstronomyPerYear * (SchoolRules.timetable.astronomyMinutes / 60) : SchoolRules.pace.expectedSessionsPerYear) * yr.year;
  const studied = units.reduce((n, u) => n + (s.learning[u.id]?.studied ?? 0), 0);
  const examiner = ex.kind === 'final' ? inst.teachers[sid].name : 'Banca examinadora do Ministério';
  const sc = scoreExam({
    id: ex.id, seed: ctx.seed, subjectId: sid, component: ex.component === 'theory' ? 'theory' : 'practical', mastery,
    experienceHours: rec?.experienceHours ?? 0, expectedHours: sessionsHours, prepHours: studied * 0.35, attrs: ctx.self.attrs, fatigue: ctx.self.fatigue,
    strictness: ex.kind === 'final' ? inst.teachers[sid].profile.strictness : 70,
  });
  void req;
  return { id: ex.id, kind: ex.kind, subjectId: sid, component: ex.component, at: ex.at, score: sc.score, grade: sc.grade, absence: null, examiner, factors: sc.factors };
}

function npcYearResults(s: SchoolState, ctx: SchoolCtx, startYear: number): SchoolState {
  if (!s.config.independentNpcEducation || done(s, `npc:${startYear}`)) return s;
  const rows: SchoolState['npcResults'] = [];
  const initYear = startYearOf(dateOf(s.initializedAt));
  for (const n of ctx.npcs) {
    if (n.entryYear === null) continue;
    const year = startYear - n.entryYear + 1;
    if (year < 1 || year > 7) continue;
    const grades: Partial<Record<SubjectId, Grade>> = {};
    for (const sid of subjectsOfYear(year).filter((x) => CORE_SUBJECTS.includes(x))) {
      // Conhecimento do NPC nos dois registros possíveis (assunto escolar novo ou o da vida social).
      const ks = n.knowledge.filter((x) => x.subject === knowledgeSubjectOf(sid) || x.subject === NPC_KNOWLEDGE_SLUG[sid]);
      const k = ks.length ? { theory: ks.reduce((a, x) => a + x.theory, 0), practice: ks.reduce((a, x) => a + x.practice, 0) } : null;
      // Só o que o NPC estudou DESDE que a campanha começou entra na conta (o motor social não inventa o
      // conhecimento de anos anteriores): exigência das unidades do ano em que a escola começou até agora.
      const fromYear = Math.max(1, Math.min(year, initYear - n.entryYear + 1));
      const req = unitsUpTo(sid, year).filter((u) => u.year >= fromYear).reduce((a, u) => ({ t: a.t + unitRequirement(u.id).t, p: a.p + unitRequirement(u.id).p }), { t: 0, p: 0 });
      const m = k ? (k.theory + k.practice) / Math.max(1, req.t + req.p) : 0;
      const roll = hashRoll(ctx.seed, 'npcgrade', n.id, String(startYear), sid) * 2 - 1;
      const score = Math.round((0.7 * Math.min(1.5, m) + 0.1 + roll * SchoolRules.assessment.luck) * 1000);
      grades[sid] = gradeOf(Math.max(0, score));
    }
    rows.push({ npcId: n.id, startYear, year, grades });
  }
  return mark({ ...s, npcResults: [...s.npcResults, ...rows].slice(-SchoolRules.npc.maxResults) }, `npc:${startYear}`);
}

function yearEnd(s0: SchoolState, ctx: SchoolCtx, inst: InstitutionState, out: SchoolEvent[]): SchoolState {
  let s = s0;
  const yr = activeYear(s);
  if (!yr) return s;
  const finals: Partial<Record<SubjectId, Grade>> = {};
  for (const e of yr.enrollments.filter((x) => x.status === 'active')) {
    const grades = yr.assessments.filter((a) => a.subjectId === e.subjectId && a.grade).map((a) => a.grade!) as Grade[];
    const g = combine(grades);
    if (g) finals[e.subjectId] = g;
  }
  const kind = yr.year === 5 ? 'owl' : yr.year === 7 ? 'newt' : 'final';
  const failing = Object.values(finals).filter((g) => !passes(g)).length;
  const outcome: YearRecord['outcome'] = yr.year === 7 ? 'graduated' : failing > 0 ? 'promoted-with-gaps' : 'promoted';
  const summary = { ...yr.homeworkSummary };
  for (const h of yr.homework) {
    const st = h.status === 'open' ? 'missing' : h.status;
    const cur = summary[h.subjectId] ?? { done: 0, late: 0, missing: 0 };
    summary[h.subjectId] = { ...cur, [st === 'done' ? 'done' : st === 'late' ? 'late' : 'missing']: cur[st === 'done' ? 'done' : st === 'late' ? 'late' : 'missing'] + 1 };
  }
  const closed: YearRecord = { ...yr, status: 'completed', outcome, finals: kind === 'final' ? finals : yr.finals, homework: yr.homework.slice(-20), homeworkSummary: summary, enrollments: yr.enrollments.map((e) => (e.status === 'active' ? { ...e, status: 'completed' as const } : e)) };
  s = { ...s, years: s.years.map((y) => (y === yr ? closed : y)) };
  // Finais do N.O.M./N.I.E.M. ficam guardados até a carta de resultados.
  if (kind !== 'final') s = { ...s, years: s.years.map((y) => (y.startYear === yr.startYear ? { ...y, finals } : y)) };
  const lines = Object.entries(finals).map(([sid, g]) => `${subjectDef(sid as SubjectId).name}: ${kind === 'final' ? g : 'resultado por carta em julho'}`);
  s = { ...s, seq: s.seq + 1, reports: [...s.reports, { id: `rp-${s.seq + 1}`, at: ctx.now, kind: yr.year === 7 ? ('graduation' as const) : ('year' as const), title: `Boletim do ${yr.year}º ano (${yr.startYear}–${String(yr.startYear + 1).slice(-2)})`, lines: [...lines, `Situação: ${outcome === 'graduated' ? 'formatura' : outcome === 'promoted' ? 'aprovado para o próximo ano' : 'aprovado com pendências (recuperação pelo estudo)'}`].slice(0, 40) }].slice(-40) };
  s = pushEvent(s, out, { at: ctx.now, kind: yr.year === 7 ? 'graduation' : 'term', text: yr.year === 7 ? 'Fim do 7º ano: formatura em Hogwarts.' : `Fim do ${yr.year}º ano letivo. Boletim disponível.`, importance: 70, known: true });
  if (yr.year === 7) s = { ...s, student: { ...s.student, status: 'graduated', graduatedAt: ctx.now } };
  void inst;
  return npcYearResults(s, ctx, yr.startYear);
}

function yearStart(s0: SchoolState, ctx: SchoolCtx, sy: number, inst: InstitutionState, out: SchoolEvent[]): SchoolState {
  let s = s0;
  const entry = s.student.entryStartYear;
  if (entry === null) return s;
  const y = sy - entry + 1;
  if (y < 1 || y > 7) return s;
  if (s.years.some((r) => r.startYear === sy)) return s;
  const enroll = defaultEnrollments(y, s.student.electives, ctx.now, s.qualifications, (sid) => inst.teachers[sid].profile.newtRequirement);
  s = { ...s, years: [...s.years, { ...emptyYear(y, sy, false, 'active'), enrollments: enroll }].slice(-12) };
  s = pushEvent(s, out, { at: ctx.now, kind: 'term', text: `Começa o ${y}º ano em Hogwarts (${enroll.length} disciplinas).`, importance: 75, known: true });
  if (y === 3 && s.student.electives.length === 0) s = pushEvent(s, out, { at: ctx.now, kind: 'enrollment', text: 'Nenhuma optativa escolhida: escolha ao menos duas na aba Disciplinas (Aritmancia, Runas Antigas, Adivinhação, Trato das Criaturas Mágicas, Estudo dos Trouxas).', importance: 60, known: true });
  if (y >= 6) {
    const dropped = (s.years.find((r) => r.year === 5)?.enrollments ?? []).map((e) => e.subjectId).filter((sid) => !enroll.some((e) => e.subjectId === sid) && subjectsOfYear(y).includes(sid));
    if (dropped.length) s = pushEvent(s, out, { at: ctx.now, kind: 'enrollment', text: `Sem a nota de N.O.M. exigida para N.I.E.M. em: ${dropped.map((d) => subjectDef(d).name).join(', ')}.`, importance: 55, known: true });
  }
  // Monitoria (5º) e monitoria-chefe (7º): escolha da direção, pela conduta e pelas notas reais.
  const prev = s.years.find((r) => r.startYear === sy - 1);
  const avg = prev ? Object.values(prev.finals).reduce((n, g) => n + (passes(g) ? 1 : 0), 0) / Math.max(1, Object.values(prev.finals).length) : 0;
  if (ctx.self.house && (y === 5 || y === 7) && s.student.standing === 'good' && avg >= 0.8) {
    const role = y === 5 ? ('prefect' as const) : ('head-student' as const);
    const wasPrefect = s.roles.some((r) => r.role === 'prefect' && r.holderId === 'self');
    if ((role === 'prefect' || wasPrefect) && hashRoll(ctx.seed, 'role', role, String(sy)) < (role === 'prefect' ? 0.25 : 0.15)) {
      s = { ...s, roles: [...s.roles, { role, startYear: sy, house: ctx.self.house, holderId: 'self', holderName: ctx.self.name }].slice(-200) };
      s = pushLetter(s, { at: ctx.now, from: inst.headmaster?.name ?? 'Direção', kind: 'school', title: role === 'prefect' ? 'Monitoria' : 'Monitoria-chefe', text: role === 'prefect' ? `Você foi escolhido(a) para monitor(a) da ${HOUSE_LABEL[ctx.self.house]}.` : 'Você foi escolhido(a) para a monitoria-chefe da escola.' });
      s = pushEvent(s, out, { at: ctx.now, kind: 'role', text: role === 'prefect' ? 'Escolhido(a) para monitor(a).' : 'Escolhido(a) para a monitoria-chefe.', importance: 70, known: true });
    }
  }
  return s;
}

function weekly(s0: SchoolState, ctx: SchoolCtx, dn: number, inst: InstitutionState, out: SchoolEvent[]): SchoolState {
  let s = s0;
  const week = Math.floor(dn / 7);
  if ((s.marks.week ?? -1) >= week) return s;
  s = { ...s, marks: { ...s.marks, week } };
  const sy = startYearOf(dateFromDayNumber(dn));
  // Pontos agregados de todas as casas nas semanas de aula (a escola vive sem o protagonista).
  if (s.config.housePointsEnabled && isTeachingDay(sy, dn) && !inst.closed) {
    const agg = weeklyAggregate(ctx.seed, week, inst);
    for (const [h, v] of Object.entries(agg) as [HouseId, number][]) {
      if (v === 0) continue;
      s = addPoints(s, { at: dn * DAY + 18 * 60, house: h, delta: Math.max(-500, Math.min(500, v)), authority: 'Professores (resumo da semana)', reason: 'Pontos concedidos e retirados nas aulas da semana', studentId: null, kind: 'aggregate', startYear: sy });
    }
  }
  // Deveres da semana.
  const yr = activeYear(s);
  if (yr && !yr.preCampaign && isTeachingDay(yr.startYear, dn) && week % SchoolRules.homework.everyWeeks === 0) {
    const hw: Homework[] = [];
    for (const e of yr.enrollments.filter((x) => x.status === 'active' && x.subjectId !== 'flying')) {
      const unit = currentUnit(yr, e.subjectId, ctx, dn) ?? unitsOf(e.subjectId, yr.year)[0]?.id;
      if (!unit) continue;
      hw.push({
        id: `hw-${yr.startYear}-${week}-${e.subjectId}`, subjectId: e.subjectId, unitId: unit, setAt: dn * DAY + 9 * 60, dueAt: (dn + SchoolRules.homework.dueDays) * DAY + 9 * 60,
        minutes: SchoolRules.homework.baseMinutes + SchoolRules.homework.perYearMinutes * yr.year, progressMinutes: 0, status: 'open', grade: null, doneAt: null,
      });
    }
    const open = yr.homework.filter((h) => h.status === 'open').length;
    const room = Math.max(0, SchoolRules.homework.maxOpen - open);
    s = { ...s, years: s.years.map((y) => (y === yr ? { ...y, homework: [...y.homework, ...hw.slice(0, room)].slice(-500) } : y)) };
  }
  void out;
  return s;
}

function homeworkDue(s0: SchoolState, ctx: SchoolCtx, dayEnd: number, inst: InstitutionState): SchoolState {
  let s = s0;
  const yr = activeYear(s);
  if (!yr) return s;
  let changed = false;
  const missing: Homework[] = [];
  const hw = yr.homework.map((h) => {
    if (h.status !== 'open' || h.dueAt > dayEnd || h.dueAt > ctx.now) return h;
    changed = true;
    const m = { ...h, status: 'missing' as const };
    missing.push(m);
    return m;
  });
  if (!changed) return s;
  s = { ...s, years: s.years.map((y) => (y === yr ? { ...y, homework: hw } : y)) };
  if (s.config.housePointsEnabled && ctx.self.house) {
    for (const h of missing) {
      const t = inst.teachers[h.subjectId];
      if (hashRoll(ctx.seed, 'hwded', h.id) < t.profile.deducts * 0.5) {
        s = addPoints(s, { at: h.dueAt, house: ctx.self.house, delta: -SchoolRules.points.min, authority: t.name, reason: `Dever de ${subjectDef(h.subjectId).name} não entregue`, studentId: 'self', kind: 'homework', startYear: yr.startYear });
      }
    }
  }
  return s;
}

/* ---------------- Sincronização ---------------- */

/**
 * Avança a escola até `ctx.now`. Idempotente: os marcos ficam em `processed`/`marks` e os deltas
 * usam linhas de base das rotinas e do conhecimento (reprocessar não duplica nada).
 */
export function syncSchool(s0: SchoolState, ctx: SchoolCtx): SchoolSyncResult {
  const events: SchoolEvent[] = [];
  const effects: SchoolEffect[] = [];
  let s = s0;
  if (ctx.now < s.syncedUntil) return { state: s, effects, events };
  let inst = institutionAt(ctx.now, ctx.history, ctx.canon);
  if (!s.config.schoolSimulationEnabled) return { state: { ...s, syncedUntil: ctx.now }, effects, events };

  s = learningUpdate(s, ctx, inst, events);

  const fromDay = Math.floor(s.syncedUntil / DAY);
  const toDay = Math.floor(ctx.now / DAY);
  const maxDays = SchoolRules.sync.maxDaysPerSync;
  const lastDay = Math.min(toDay, fromDay + maxDays);
  for (let dn = fromDay; dn <= lastDay; dn++) {
    const d = dateFromDayNumber(dn);
    const sy = startYearOf(d);
    const dayStart = dn * DAY;
    const dayEnd = dayStart + DAY - 1;
    const key = (k: string) => `${k}:${dn}`;
    // Institucional (equipe, medidas): mudanças viram notícia da escola.
    if (d.day === 1 || dn === toDay) {
      const i2 = institutionAt(Math.min(ctx.now, dayEnd), ctx.history, ctx.canon);
      if (i2.key !== s.institution.staffKey) {
        if (s.institution.staffKey) {
          const changes = Object.entries(i2.teachers).filter(([sid, t]) => inst.teachers[sid as SubjectId]?.id !== t.id).map(([sid, t]) => `${subjectDef(sid as SubjectId).name}: ${t.name}`);
          if (changes.length || i2.headmaster?.id !== s.institution.headmasterId)
            s = pushEvent(s, events, { at: Math.min(ctx.now, dayEnd), kind: 'staff', text: `Mudanças na equipe: ${[i2.headmaster?.id !== s.institution.headmasterId ? `direção — ${i2.headmaster?.name ?? 'vaga'}` : '', ...changes].filter(Boolean).join('; ')}.`.slice(0, 400), importance: 60, known: s.student.status === 'enrolled' });
        }
        s = { ...s, institution: { staffKey: i2.key, headmasterId: i2.headmaster?.id ?? null, closed: i2.closed, measures: i2.measures } };
        inst = i2;
      }
    }
    const st = s.student;
    // Carta de admissão: meados de julho do ano de ingresso (regra de design; data não canônica).
    if ((st.status === 'awaiting-letter' || st.status === 'not-eligible') && st.entryStartYear === d.year && (d.month > 7 || (d.month === 7 && d.day >= 15)) && d.month < 9 && dayStart <= ctx.now) {
      const start = `1º de setembro de ${d.year}`;
      const text = LETTER_TEXT.map((l) => l.replace('{n}', ctx.self.name).replace('{data}', start)).join('\n');
      s = pushLetter({ ...s, student: { ...st, status: 'letter-received', letterAt: Math.max(dayStart + 8 * 60, Math.min(ctx.now, dayEnd)) } }, { at: Math.min(ctx.now, dayStart + 8 * 60), from: 'Escola de Magia e Bruxaria de Hogwarts', kind: 'admission', title: 'Carta de admissão', text });
      s = pushEvent(s, events, { at: Math.min(ctx.now, dayStart + 8 * 60), kind: 'letter', text: ctx.self.muggleBorn ? 'Chegou a carta de Hogwarts. Um membro da equipe visitará a família para explicar o mundo bruxo.' : 'Chegou a carta de Hogwarts.', importance: 90, known: true });
    }
    // Sem resposta até a véspera: a família responde (a escola foi escolhida na criação da ficha).
    if (s.student.status === 'letter-received' && md(d, 8, 31) && dayEnd <= ctx.now + DAY) {
      s = { ...s, student: { ...s.student, status: 'enrolled', replyAt: Math.min(ctx.now, dayStart + 12 * 60) } };
      s = pushEvent(s, events, { at: Math.min(ctx.now, dayStart + 12 * 60), kind: 'enrollment', text: 'A família respondeu à carta: matrícula confirmada (a escola foi escolhida na criação da ficha).', importance: 60, known: true });
    }
    if (md(d, 9, 1) && !done(s, key('start'))) {
      s = mark(s, key('start'));
      if (s.student.status === 'enrolled') s = yearStart(s, ctx, sy, inst, events);
    }
    if (dayStart > s0.syncedUntil || dn === fromDay) {
      s = weekly(s, ctx, dn, inst, events);
      s = homeworkDue(s, ctx, dayEnd, inst);
    }
    // Acontecimentos do calendário escolar (só os que o protagonista presencia ficam conhecidos).
    for (const ev of SCHOOL_EVENTS) {
      if (!md(d, ev.month, ev.day) || done(s, key(`ev-${ev.id}`)) || dayStart + ev.minute > ctx.now) continue;
      if (ev.when?.fact && ctx.history?.facts[ev.when.fact[0]] !== ev.when.fact[1]) continue;
      s = mark(s, key(`ev-${ev.id}`));
      if (ev.id === 'end-feast' && s.config.houseCupEnabled) {
        const startYear = sy;
        const winner = cupWinner(s, startYear);
        const totals = s.points.totals[String(startYear)] ?? {};
        s = { ...s, points: { ...s.points, cups: [...s.points.cups, { startYear, winner, totals, at: dayStart + ev.minute }].slice(-20) } };
        s = pushEvent(s, events, { at: dayStart + ev.minute, kind: 'cup', text: winner ? `Taça das Casas ${startYear}–${String(startYear + 1).slice(-2)}: ${HOUSE_LABEL[winner]} (${totals[winner] ?? 0} pontos).` : 'Taça das Casas: empate na pontuação; a taça é dividida.', importance: 75, known: s.student.status === 'enrolled' });
      } else s = pushEvent(s, events, { at: dayStart + ev.minute, kind: 'feast', text: `${ev.name}: ${ev.description}`, importance: 40, known: s.student.status === 'enrolled' && activeYear(s) !== null });
    }
    // Provas: marcadas em 1º de maio (ou na primeira sincronização depois), na agenda real.
    const yr = activeYear(s);
    if (yr && !yr.preCampaign && !yr.examsScheduled && (d.month >= 5 && d.month <= 6) && dn < examStartDay(yr.startYear) + 13) {
      const plan = examPlan(yr, ctx.now);
      s = { ...s, years: s.years.map((y) => (y === yr ? { ...y, examsScheduled: true, exams: plan } : y)) };
      for (const ex of plan) effects.push({ kind: 'exam', examId: ex.id, title: `${ex.kind === 'owl' ? 'N.O.M.' : ex.kind === 'newt' ? 'N.I.E.M.' : 'Exame'} de ${subjectDef(ex.subjectId).name} (${ex.component === 'theory' ? 'teórico' : 'prático'})`.slice(0, 100), start: ex.at, minutes: ex.minutes });
      if (plan.length) s = pushEvent(s, events, { at: ctx.now, kind: 'exam', text: `Exames marcados na agenda: ${plan.length} provas entre ${dateOf(plan[0]!.at).day}/6 e ${dateOf(plan.at(-1)!.at).day}/6.`, importance: 65, known: true });
    }
    // Resultado de cada prova depois que ela terminou (compromisso realizado ou perdido).
    const yr2 = activeYear(s);
    if (yr2 && yr2.exams.some((e) => e.status === 'scheduled' && e.at + e.minutes <= Math.min(ctx.now, dayEnd))) {
      const exams = yr2.exams.map((e) => ({ ...e }));
      const results: AssessmentResult[] = [];
      for (const e of exams) {
        if (e.status !== 'scheduled' || e.at + e.minutes > Math.min(ctx.now, dayEnd)) continue;
        const ap = e.appointmentId ? ctx.appointments.find((a) => a.id === e.appointmentId) : undefined;
        const absent = ap ? ['missed', 'cancelled', 'blocked', 'postponed'].includes(ap.status) : false;
        e.status = absent ? 'absent' : 'done';
        if (absent) results.push({ id: e.id, kind: e.kind, subjectId: e.subjectId, component: e.component, at: e.at, score: 0, grade: null, absence: 'absent', examiner: '', factors: { knowledge: 0, experience: 0, attributes: 0, preparation: 0, fatigue: 0, luck: 0 } });
        else results.push(examResult(s, yr2, e, ctx, inst));
      }
      s = { ...s, years: s.years.map((y) => (y === yr2 ? { ...y, exams, assessments: [...y.assessments, ...results].slice(-200) } : y)) };
      for (const r of results) if (r.absence) s = pushEvent(s, events, { at: r.at, kind: 'exam', text: `Ausência no exame de ${subjectDef(r.subjectId).name}: sem nota.`, importance: 60, known: true });
    }
    if (md(d, 6, 30) && !done(s, key('year-end')) && dayStart + 12 * 60 <= ctx.now) {
      s = mark(s, key('year-end'));
      if (activeYear(s)) s = yearEnd(s, ctx, inst, events);
      else s = npcYearResults(s, ctx, sy);
    }
    // Resultados de N.O.M./N.I.E.M. por carta (25 de julho).
    if (md(d, SchoolRules.exams.resultsDay.month, SchoolRules.exams.resultsDay.day) && !done(s, key('results')) && dayStart + 8 * 60 <= ctx.now) {
      s = mark(s, key('results'));
      const yrR = s.years.find((y) => y.startYear === sy && (y.year === 5 || y.year === 7) && !y.preCampaign);
      if (yrR) {
        const kind = yrR.year === 5 ? ('owl' as const) : ('newt' as const);
        const quals = Object.entries(yrR.finals).map(([sid, g]) => ({ id: `q-${kind}-${sid}-${sy}`, kind, subjectId: sid as SubjectId, grade: g as Grade, at: dayStart + 8 * 60, startYear: sy }));
        const fresh = quals.filter((q) => !s.qualifications.some((x) => x.id === q.id));
        s = { ...s, qualifications: [...s.qualifications, ...fresh].slice(-40), marks: { ...s.marks, [`results:${sy}`]: 1 } };
        const label = kind === 'owl' ? 'N.O.M.s' : 'N.I.E.M.s';
        const lines = fresh.map((q) => `${subjectDef(q.subjectId).name}: ${q.grade}`);
        s = pushLetter(s, { at: dayStart + 8 * 60, from: 'Autoridade de Exames Mágicos', kind: 'results', title: `Resultados dos ${label}`, text: lines.length ? lines.join('\n') : 'Nenhuma prova registrada.' });
        s = { ...s, seq: s.seq + 1, reports: [...s.reports, { id: `rp-${s.seq + 1}`, at: dayStart + 8 * 60, kind, title: `Resultados dos ${label}`, lines: [...lines, `Aprovações: ${fresh.filter((q) => passes(q.grade)).length} de ${fresh.length}`].slice(0, 40) }].slice(-40) };
        s = pushEvent(s, events, { at: dayStart + 8 * 60, kind: 'results', text: `Chegaram os resultados dos ${label}: ${fresh.filter((q) => passes(q.grade)).length} aprovação(ões).`, importance: 85, known: true });
      }
    }
  }
  const backlog = lastDay < toDay;
  // Clubes extintos pela época (ex.: clube de um ano só) encerram a participação.
  s = { ...s, clubs: { ...s.clubs, memberships: s.clubs.memberships.map((m) => {
    const def = CLUB_BY_ID.get(m.clubId);
    if (!def || m.until !== null || !def.years.length) return m;
    const sy = startYearOf(dateOf(ctx.now));
    return def.years.includes(sy) ? m : { ...m, until: ctx.now };
  }) } };
  return { state: { ...s, syncedUntil: backlog ? (lastDay + 1) * DAY : ctx.now, backlog }, effects, events };
}

/** Domínio médio da disciplina (para o boletim). */
export const masteryLabel = (m: number) => (m >= 1.5 ? 'muito acima' : m >= 1 ? 'proficiente' : m >= 0.5 ? 'em progresso' : m > 0 ? 'início' : 'sem registro');

export { FIXED_SCALE, yearEndDay };
