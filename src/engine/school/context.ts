/**
 * Ponte entre a campanha e a escola (etapa 10). Pura.
 *
 * Lê só dados confirmados (relógio, rotinas e compromissos da etapa 4, conhecimento da etapa 3,
 * linha temporal da etapa 8, NPCs da etapa 9) e aplica efeitos na agenda SEMPRE pelos comandos
 * temporais (`executeTimeCommand`, origem `engine`). Campanhas antigas ganham `state.school` aqui,
 * na primeira sincronização, a partir da data atual — sem migração e sem passado inventado.
 */
import { SchoolRules } from '@/data/rules/schoolRules';
import { subjectDef, classActivityId, knowledgeSubjectOf, studyActivityId, type SubjectId } from '@/data/school/subjects';
import { executeTimeCommand } from '@/engine/time/commands';
import { minuteOfDate } from '@/engine/time/calendar';
import { selfContextOf } from '@/engine/history/context';
import { identityOf } from '@/engine/npc/registry';
import type { CampaignRecord } from '@/services/validation/creationSchemas';
import type { SchoolEvent, SchoolState } from '@/services/validation/schoolSchemas';
import type { RoutineDefinition, TimeState } from '@/services/validation/timeSchemas';
import { institutionAt } from './institution';
import { activeYear, initSchool, syncSchool, type NpcStudent, type SchoolCtx, type SchoolEffect } from './simulate';
import { conflictsAmong, groupFor, timetableFor, type ClassGroup, type HouseId } from './timetable';


export function schoolCtxOf(c: CampaignRecord): SchoolCtx {
  const p = c.state.protagonist;
  const self = selfContextOf(c);
  const f = c.state.mechanics.vitals.fatigue;
  const npcs: NpcStudent[] = [];
  for (const [id, inst] of Object.entries(c.state.social?.npcs ?? {})) {
    const ident = identityOf(id, inst);
    if (!ident || ident.role !== 'student') continue;
    npcs.push({ id, name: ident.name, house: ident.house, entryYear: ident.entryYear, knowledge: inst.knowledge });
  }
  return {
    now: c.state.time.clock.now,
    seed: c.seed,
    canon: c.settings.rules.canonFidelity !== 'sandbox',
    self: {
      id: p.id,
      name: [p.identity.firstName, p.identity.lastName].filter(Boolean).join(' ') || 'Estudante',
      house: (p.education.assignedHouse ?? null) as HouseId | null,
      birth: p.birthDate ?? null,
      schoolId: p.education.schoolId,
      muggleBorn: p.origin.ancestry === 'muggle-born',
      attrs: self.attrs,
      fatigue: Math.round(Math.max(f.physical, f.mental) / 100),
    },
    history: c.state.history ?? null,
    routines: c.state.time.routines,
    appointments: c.state.time.appointments,
    knowledge: c.state.mechanics.knowledge,
    npcs,
  };
}

/** Nome da rotina de aula ("Aulas de voo" já é um nome de aula). */
export const classLabel = (sid: SubjectId) => (/^Aula/i.test(subjectDef(sid).name) ? subjectDef(sid).name : `Aula de ${subjectDef(sid).name}`).slice(0, 80);

/* ---------------- Rotinas de aula (uma por horário distinto da turma) ---------------- */

const QUALITY = (q: number): 'poor' | 'adequate' | 'good' | 'excellent' => (q >= 85 ? 'excellent' : q >= 70 ? 'good' : q >= 45 ? 'adequate' : 'poor');

interface DesiredRoutine {
  name: string;
  activityId: string;
  days: number[];
  start: number;
  minutes: number;
  quality: 'poor' | 'adequate' | 'good' | 'excellent';
  startAt: number;
  endAt: number;
}

/** Rotinas desejadas para a matrícula atual (grade real + perfil do professor). */
export function desiredClassRoutines(s: SchoolState, house: HouseId | null, now: number, history: CampaignRecord['state']['history'] | null, canon: boolean): Map<SubjectId, DesiredRoutine[]> {
  const out = new Map<SubjectId, DesiredRoutine[]>();
  const yr = activeYear(s);
  if (!yr || yr.preCampaign || s.student.status !== 'enrolled' || !s.config.automaticRoutineClasses) return out;
  const inst = institutionAt(now, history ?? null, canon);
  if (inst.closed) return out;
  const tt = timetableFor(yr.startYear);
  const active = yr.enrollments.filter((e) => e.status === 'active');
  const groups = new Map<SubjectId, ClassGroup>();
  for (const e of active) {
    const g = groupFor(tt, yr.year, house, e.subjectId);
    if (g) groups.set(e.subjectId, g);
  }
  // Vira-Tempo concedido: aulas em choque são assistidas "em paralelo" (abstração: horário noturno).
  const shifted = new Map<SubjectId, number>();
  if (s.student.timeTurner.status === 'granted') {
    let k = 0;
    for (const [, b] of conflictsAmong([...groups.values()])) if (!shifted.has(b)) shifted.set(b, 17 * 60 + 30 + 75 * k++);
  }
  const startAt = minuteOfDate({ year: yr.startYear, month: 9, day: 2 });
  const examAt = minuteOfDate({ year: yr.startYear + 1, month: 6, day: 1 });
  const flyEnd = minuteOfDate({ year: yr.startYear, month: SchoolRules.timetable.flyingUntil.month, day: SchoolRules.timetable.flyingUntil.day + 1 });
  for (const [sid, g] of groups) {
    const t = inst.teachers[sid];
    // Professor que não permite prática (ex.: só leitura em sala) muda a aula de verdade.
    const activityId = t.profile.practiceAllowed < 0.5 ? studyActivityId(sid) : classActivityId(sid);
    const byStart = new Map<number, number[]>();
    for (const sl of g.slots) {
      const st = shifted.get(sid) ?? sl.start;
      byStart.set(st, [...(byStart.get(st) ?? []), sl.day]);
    }
    const list: DesiredRoutine[] = [...byStart.entries()].sort((a, b) => a[0] - b[0]).map(([start, days]) => ({
      name: classLabel(sid), activityId, days: days.sort(), start, minutes: g.minutes, quality: QUALITY(t.profile.quality),
      startAt, endAt: sid === 'flying' ? flyEnd : examAt,
    }));
    out.set(sid, list);
  }
  return out;
}

function routineInput(d: DesiredRoutine, sid: SubjectId) {
  return {
    name: d.name, description: `Aula da grade de Hogwarts (${subjectDef(sid).name}).`, category: 'class' as const, activityId: d.activityId,
    recurrence: { pattern: { kind: 'weekdays' as const, days: d.days }, academic: 'term' as const, seasons: [] },
    timing: { kind: 'fixed' as const, start: d.start }, durationMinutes: d.minutes, intensity: 'moderate' as const, priority: 'mandatory' as const,
    training: { quality: d.quality, guidance: 'teacher' as const, resources: 'good' as const, environment: 'normal' as const, methodId: null, subject: knowledgeSubjectOf(sid) },
    locationIds: ['hogwarts'], conflict: 'skip' as const, onConditionFail: 'block' as const, startAt: d.startAt, endAt: d.endAt,
  };
}

const same = (r: RoutineDefinition, d: DesiredRoutine) =>
  r.name === d.name && r.activityId === d.activityId && r.timing.kind === 'fixed' && r.timing.start === d.start && r.durationMinutes === d.minutes &&
  r.recurrence.pattern.kind === 'weekdays' && r.recurrence.pattern.days.join(',') === d.days.join(',') && r.startAt === d.startAt && r.endAt === d.endAt && r.training.quality === d.quality;

interface Applied {
  time: TimeState;
  school: SchoolState;
  notes: string[];
}

let engineOp = 0;
const opFor = (s: SchoolState, t: TimeState, tag: string) => `sch-${tag}-${t.seq + 1}-${s.seq}-${++engineOp}`.slice(0, 96);

/** Reconcilia as rotinas de aula com a matrícula (cria, atualiza, pausa). Nunca apaga rotinas. */
export function reconcileClassRoutines(school: SchoolState, time: TimeState, characterId: string, house: HouseId | null, history: CampaignRecord['state']['history'] | null, canon: boolean): Applied {
  let s = school;
  let t = time;
  const notes: string[] = [];
  const desired = desiredClassRoutines(s, house, t.clock.now, history, canon);
  const classRoutines = { ...s.classRoutines };
  const marks = { ...s.marks };
  const baseline = { ...s.routineBaseline };
  const exec = (cmd: Record<string, unknown>): unknown => {
    const r = executeTimeCommand(t, { ...cmd, operationId: opFor(s, t, String(cmd.type)) }, 'engine');
    if (!r.ok) {
      notes.push(r.message);
      return null;
    }
    t = r.time;
    return r.result;
  };
  const pause = (id: string, reason: string) => {
    const r = t.routines.find((x) => x.id === id);
    if (!r || r.status !== 'active') return;
    if (exec({ type: 'set-routine-status', routineId: id, status: 'paused', reason }) !== null) marks[`paused:${id}`] = 1;
  };
  for (const [sid, list] of desired) {
    const ids = [...(classRoutines[sid] ?? [])].filter((id) => t.routines.some((r) => r.id === id && r.status !== 'abandoned'));
    const kept: string[] = [];
    list.forEach((d, i) => {
      const id = ids[i];
      const r = id ? t.routines.find((x) => x.id === id) : undefined;
      if (r && id) {
        if (!same(r, d)) exec({ type: 'update-routine', routineId: id, patch: routineInput(d, sid) });
        const cur = t.routines.find((x) => x.id === id);
        // Só retoma o que a própria escola pausou (pausa do jogador é respeitada).
        if (cur && cur.status === 'paused' && marks[`paused:${id}`]) {
          if (exec({ type: 'set-routine-status', routineId: id, status: 'active', reason: 'Matrícula ativa' }) !== null) delete marks[`paused:${id}`];
        }
        kept.push(id);
      } else {
        if (t.routines.length >= 118) {
          notes.push('Limite de rotinas atingido: aula não agendada.');
          return;
        }
        const res = exec({ type: 'create-routine', characterId, routine: routineInput(d, sid) }) as { created?: string[] } | null;
        const nid = res?.created?.[0];
        if (nid) {
          kept.push(nid);
          const st = t.routines.find((x) => x.id === nid)?.stats;
          if (st) baseline[nid] = { done: st.done, missed: st.missed, minutes: st.minutes };
        }
      }
    });
    for (const extra of ids.slice(list.length)) pause(extra, 'Horário removido da grade');
    classRoutines[sid] = [...kept, ...ids.slice(list.length)].slice(0, 3);
  }
  // Disciplinas fora da matrícula atual (trancadas, férias de verão, formatura): rotinas pausadas.
  const yr = activeYear(s);
  for (const [sid, ids] of Object.entries(classRoutines) as [SubjectId, string[]][]) {
    if (desired.has(sid)) continue;
    const enrolledOff = !yr || !yr.enrollments.some((e) => e.subjectId === sid && e.status === 'active');
    if (enrolledOff || !s.config.automaticRoutineClasses) for (const id of ids) pause(id, s.student.status === 'graduated' ? 'Formatura' : 'Fora da matrícula atual');
  }
  // Rotinas genéricas de "Aula" (etapa 4) dão lugar à grade real (pausadas, nunca apagadas).
  if (desired.size) {
    for (const r of t.routines) if (!r.basic && r.activityId === 'class' && r.status === 'active') pause(r.id, 'Substituída pela grade horária de Hogwarts (etapa 10)');
  }
  s = { ...s, classRoutines, marks, routineBaseline: baseline };
  return { time: t, school: s, notes };
}

/** Aplica efeitos da simulação (provas, detenções) como compromissos reais. */
export function applyEffects(school: SchoolState, time: TimeState, characterId: string, effects: readonly SchoolEffect[]): Applied {
  let s = school;
  let t = time;
  const notes: string[] = [];
  for (const e of effects) {
    if (e.start <= t.clock.now) continue;
    const r = executeTimeCommand(t, {
      type: 'create-appointment', operationId: opFor(s, t, e.kind), characterId,
      appointment: {
        title: e.title, category: e.kind === 'exam' ? 'exam' : 'other', activityId: e.kind === 'exam' ? 'exam' : 'detention', start: e.start, durationMinutes: e.minutes,
        locationId: 'hogwarts', priority: 'mandatory', fixed: true, secondary: false, execution: 'auto', interruption: 'important', intensity: e.kind === 'exam' ? 'intense' : 'moderate',
      },
    }, 'engine');
    if (!r.ok) {
      notes.push(r.message);
      continue;
    }
    t = r.time;
    const apId = (r.result as { appointment: { id: string } }).appointment.id;
    if (e.kind === 'exam') s = { ...s, years: s.years.map((y) => ({ ...y, exams: y.exams.map((x) => (x.id === e.examId ? { ...x, appointmentId: apId } : x)) })) };
    else s = { ...s, discipline: { ...s.discipline, detentions: s.discipline.detentions.map((d) => (d.id === e.detentionId ? { ...d, appointmentId: apId } : d)) } };
  }
  return { time: t, school: s, notes };
}

export interface SchoolSyncOutcome {
  campaign: CampaignRecord;
  events: SchoolEvent[];
  initialized: boolean;
}

/**
 * Garante e sincroniza a escola até o relógio, e aplica na agenda o que dela decorre.
 * Idempotente: sem tempo novo e sem mudanças, devolve a mesma campanha.
 */
export function syncCampaignSchool(c: CampaignRecord): SchoolSyncOutcome {
  const ctx = schoolCtxOf(c);
  let school = c.state.school;
  let initialized = false;
  if (!school) {
    school = initSchool(ctx);
    initialized = true;
  }
  if (!initialized && school.syncedUntil === ctx.now && !school.backlog) {
    // Mesmo minuto: só a reconciliação das rotinas (casa definida na Seleção, matrícula alterada).
    const rec = reconcileClassRoutines(school, c.state.time, c.protagonistId, ctx.self.house, ctx.history, ctx.canon);
    if (rec.time === c.state.time && rec.school === school) return { campaign: c, events: [], initialized };
    return { campaign: { ...c, state: { ...c.state, time: rec.time, school: rec.school } }, events: [], initialized };
  }
  let r = syncSchool(school, ctx);
  let guard = 0;
  while (r.state.backlog && guard++ < 8) r = syncSchool(r.state, { ...ctx });
  let time = c.state.time;
  const fx = applyEffects(r.state, time, c.protagonistId, r.effects);
  time = fx.time;
  const rec = reconcileClassRoutines(fx.school, time, c.protagonistId, ctx.self.house, ctx.history, ctx.canon);
  return { campaign: { ...c, state: { ...c.state, time: rec.time, school: rec.school } }, events: r.events, initialized };
}
