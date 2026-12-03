/**
 * Modelos de formulário da interface temporal → entradas dos comandos (etapa 4). Só traduzem
 * campos simples para o formato dos comandos; TODA validação de regra acontece no motor
 * (`executeTimeCommand`), que rejeita entradas inválidas com mensagem própria.
 */
import { ATTRIBUTE_INFO } from '@/data/creation/options';
import { KNOWLEDGE_AREA_LABEL, type KnowledgeAreaId } from '@/data/rules/knowledgeAreas';
import { findTimeActivity } from '@/data/time/activityCatalog';
import type { AttributeId } from '@/types/creationEnums';
import type { Appointment, Priority, ProjectDefinition, RoutineDefinition, ScheduledEvent } from '@/services/validation/timeSchemas';
import { calendarFor, type AcademicCalendar } from '../academic';
import type { TimeSim } from '../advance';
import { dateOf, minuteOfDate, minuteOfDay, type WorldDate } from '../calendar';
import { profileOf } from '../current';
import { DEFAULT_TRAINING } from '../routines';

export type PatternKind = 'daily' | 'weekdays' | 'weekly' | 'monthly' | 'yearly' | 'interval' | 'cycle' | 'when-free';

export interface RoutineForm {
  name: string;
  description: string;
  category: RoutineDefinition['category'];
  activityId: string;
  pattern: PatternKind;
  days: number[];
  weeklyInterval: number;
  weeklyDay: number;
  dayOfMonth: number;
  /** Anual: mês (1–12) e dia. */
  yearMonth: number;
  yearDay: number;
  everyDays: number;
  /** Ciclo de N dias: tamanho e dias do ciclo (0 = primeiro dia). */
  cycleLength: number;
  cycleDays: number[];
  academic: 'any' | 'term' | 'holiday';
  /** Estações permitidas (vazio = todas). */
  seasons: RoutineDefinition['recurrence']['seasons'];
  timingKind: 'fixed' | 'flexible';
  /** Minuto do dia (horário fixo ou preferido). */
  start: number;
  windowStart: number;
  windowEnd: number;
  minUseful: number;
  divisible: boolean;
  durationMinutes: number;
  intensity: RoutineDefinition['intensity'];
  priority: Priority;
  conflict: RoutineDefinition['policies']['conflict'];
  onConditionFail: RoutineDefinition['policies']['onConditionFail'];
  substituteActivityId: string | null;
  locationIds: string[];
  projectIds: string[];
  objectiveKind: 'none' | 'hours' | 'attribute' | 'knowledge';
  objectiveTarget: string;
  objectiveValue: number;
  objectiveOnReached: RoutineDefinition['objectives'][number]['onReached'];
  /** Data final opcional (inclusiva). */
  endDate: WorldDate | null;
  /** Método de treino da etapa 3 (só atividades de desenvolvimento); null = sem método. */
  methodId: string | null;
  /** Parâmetros de treino preservados na edição (o formulário só troca o método). */
  training: RoutineDefinition['training'];
}

const CATEGORY_BY_BUCKET: Record<string, RoutineDefinition['category']> = {
  study: 'study', training: 'training', research: 'research', rest: 'rest', sleep: 'sleep', meals: 'meal', social: 'social', class: 'class',
  travel: 'other', hygiene: 'hygiene', work: 'work', free: 'leisure', other: 'other',
};

export function defaultRoutineForm(activityId = 'theory-study'): RoutineForm {
  const a = findTimeActivity(activityId);
  const duration = a?.duration.default ?? 60;
  return {
    name: a?.label ?? '', description: '', category: CATEGORY_BY_BUCKET[a?.bucket ?? 'other'] ?? 'other', activityId,
    pattern: 'weekdays', days: [1, 2, 3, 4, 5], weeklyInterval: 1, weeklyDay: 1, dayOfMonth: 1, yearMonth: 1, yearDay: 1, everyDays: 2, cycleLength: 7, cycleDays: [0], academic: 'any', seasons: [],
    timingKind: 'flexible', start: 16 * 60, windowStart: 13 * 60, windowEnd: 21 * 60, minUseful: Math.min(duration, 30), divisible: false,
    durationMinutes: duration, intensity: 'moderate', priority: 'normal', conflict: 'reschedule', onConditionFail: 'postpone', substituteActivityId: null,
    locationIds: [], projectIds: [], objectiveKind: 'none', objectiveTarget: '', objectiveValue: 0, objectiveOnReached: 'continue', endDate: null,
    methodId: null, training: { ...DEFAULT_TRAINING },
  };
}

/** Ao trocar a atividade: duração e categoria sugeridas pelo catálogo (o jogador pode mudar). */
export function withActivity(f: RoutineForm, activityId: string): RoutineForm {
  const a = findTimeActivity(activityId);
  if (!a) return { ...f, activityId };
  const duration = Math.max(a.duration.min, Math.min(a.duration.max, f.durationMinutes));
  return { ...f, activityId, category: CATEGORY_BY_BUCKET[a.bucket] ?? f.category, durationMinutes: duration, minUseful: Math.min(f.minUseful, duration), name: f.name || a.label };
}

export function routineFormFrom(r: RoutineDefinition): RoutineForm {
  const p = r.recurrence.pattern;
  const t = r.timing;
  const obj = r.objectives.find((o) => !o.reached && o.kind !== 'project-stage') ?? null;
  return {
    name: r.name, description: r.description, category: r.category, activityId: r.activityId,
    pattern: p.kind,
    days: p.kind === 'weekdays' ? [...p.days] : [1, 2, 3, 4, 5],
    weeklyInterval: p.kind === 'weekly' ? p.interval : 1, weeklyDay: p.kind === 'weekly' ? p.weekday : 1,
    dayOfMonth: p.kind === 'monthly' ? p.dayOfMonth : 1, everyDays: p.kind === 'interval' ? p.everyDays : 2,
    cycleLength: p.kind === 'cycle' ? p.length : 7, cycleDays: p.kind === 'cycle' ? [...p.days] : [0],
    yearMonth: p.kind === 'yearly' ? p.month : 1, yearDay: p.kind === 'yearly' ? p.day : 1,
    academic: r.recurrence.academic,
    seasons: [...r.recurrence.seasons],
    timingKind: t.kind, start: t.kind === 'fixed' ? t.start : t.preferredStart,
    windowStart: t.kind === 'flexible' ? t.windowStart : Math.max(0, t.start - 60), windowEnd: t.kind === 'flexible' ? t.windowEnd : Math.min(1440, t.start + r.durationMinutes + 60),
    minUseful: t.kind === 'flexible' ? t.minUsefulMinutes : Math.min(30, r.durationMinutes), divisible: t.kind === 'flexible' ? t.divisible : false,
    durationMinutes: r.durationMinutes, intensity: r.intensity, priority: r.priority, conflict: r.policies.conflict, onConditionFail: r.policies.onConditionFail,
    substituteActivityId: r.policies.adaptation.substituteActivityId, locationIds: [...r.locationIds], projectIds: [...r.projectIds],
    objectiveKind: obj && obj.kind !== 'project-stage' ? obj.kind : 'none', objectiveTarget: obj?.target ?? '', objectiveValue: obj?.value ?? 0, objectiveOnReached: obj?.onReached ?? 'continue',
    endDate: r.endAt !== null ? dateOf(r.endAt - 1) : null,
    methodId: r.training.methodId, training: { ...r.training },
  };
}

/**
 * Formulário para DUPLICAR uma rotina: mesma configuração, nome marcado como cópia e objetivo
 * principal recomeçando do zero. A cópia é criada pelo comando normal `create-routine` (nova
 * identidade, histórico próprio); a original não muda.
 */
export function duplicateRoutineForm(r: RoutineDefinition): RoutineForm {
  const base = routineFormFrom(r);
  const suffix = ' (cópia)';
  const name = `${r.name.slice(0, 80 - suffix.length)}${suffix}`;
  const obj = r.objectives.find((o) => o.kind !== 'project-stage') ?? null;
  if (base.objectiveKind !== 'none' || !obj || obj.kind === 'project-stage') return { ...base, name };
  return { ...base, name, objectiveKind: obj.kind, objectiveTarget: obj.target, objectiveValue: obj.value, objectiveOnReached: obj.onReached };
}

function patternOf(f: RoutineForm): RoutineDefinition['recurrence']['pattern'] {
  switch (f.pattern) {
    case 'daily':
      return { kind: 'daily' };
    case 'weekdays':
      return { kind: 'weekdays', days: [...new Set(f.days)].sort((a, b) => a - b) };
    case 'weekly':
      return { kind: 'weekly', interval: f.weeklyInterval, weekday: f.weeklyDay };
    case 'monthly':
      return { kind: 'monthly', dayOfMonth: f.dayOfMonth };
    case 'yearly':
      return { kind: 'yearly', month: f.yearMonth, day: f.yearDay };
    case 'interval':
      return { kind: 'interval', everyDays: f.everyDays };
    case 'cycle':
      return { kind: 'cycle', length: f.cycleLength, days: [...new Set(f.cycleDays)].filter((d) => d >= 0 && d < f.cycleLength).sort((a, b) => a - b) };
    case 'when-free':
      return { kind: 'when-free' };
  }
}

/** Entrada do comando create-routine / update-routine (o motor valida tudo). */
function objectiveLabelOf(f: RoutineForm): string {
  const v = f.objectiveValue.toLocaleString('pt-BR');
  if (f.objectiveKind === 'hours') return `${v} horas dedicadas`;
  if (f.objectiveKind === 'attribute') return `${ATTRIBUTE_INFO[f.objectiveTarget as AttributeId]?.label ?? f.objectiveTarget} ≥ ${v}`;
  if (f.objectiveKind === 'knowledge') return `${KNOWLEDGE_AREA_LABEL[f.objectiveTarget as KnowledgeAreaId] ?? f.objectiveTarget} ≥ ${v}`;
  return '';
}

export function routineInputFromForm(f: RoutineForm, existingObjectives: RoutineDefinition['objectives'] = []) {
  const objectiveLabel = objectiveLabelOf(f);
  // O formulário edita só o objetivo PRINCIPAL (o primeiro ainda não alcançado); os demais —
  // alcançados, de etapas de projeto ou adicionais — são preservados como estão.
  const primary = existingObjectives.find((o) => !o.reached && o.kind !== 'project-stage');
  const keep = existingObjectives.filter((o) => o !== primary);
  let n = keep.length + 1;
  while (keep.some((o) => o.id === `obj-${f.objectiveKind}-${n}`)) n += 1;
  const id = primary && primary.kind === f.objectiveKind ? primary.id : `obj-${f.objectiveKind}-${n}`;
  const objectives: RoutineDefinition['objectives'] = f.objectiveKind === 'none'
    ? keep
    : [...keep, { id, label: objectiveLabel.slice(0, 120), kind: f.objectiveKind, target: f.objectiveKind === 'hours' ? 'hours' : f.objectiveTarget, value: f.objectiveValue, reached: false, reachedAt: null, onReached: f.objectiveOnReached }];
  return {
    name: f.name.trim(),
    description: f.description,
    category: f.category,
    activityId: f.activityId,
    recurrence: { pattern: patternOf(f), academic: f.academic, seasons: [...f.seasons] },
    timing: f.timingKind === 'fixed'
      ? { kind: 'fixed' as const, start: f.start }
      : { kind: 'flexible' as const, preferredStart: f.start, windowStart: f.windowStart, windowEnd: f.windowEnd, minUsefulMinutes: f.minUseful, divisible: f.divisible },
    durationMinutes: f.durationMinutes,
    intensity: f.intensity,
    priority: f.priority,
    conflict: f.conflict,
    onConditionFail: f.onConditionFail,
    substituteActivityId: f.substituteActivityId,
    locationIds: f.locationIds,
    projectIds: f.projectIds,
    objectives,
    training: { ...f.training, methodId: f.methodId },
    endAt: f.endDate ? minuteOfDate(f.endDate) + 1440 : null,
  };
}

/* ---------- Compromissos ---------- */

export interface AppointmentForm {
  title: string;
  category: Appointment['category'];
  activityId: string;
  date: WorldDate;
  startMinute: number;
  durationMinutes: number;
  locationId: string | null;
  priority: Priority;
  fixed: boolean;
  execution: Appointment['execution'];
  interruption: Appointment['interruption'];
  intensity: Appointment['intensity'];
  notes: string;
}

export function defaultAppointmentForm(now: number): AppointmentForm {
  const tomorrow = dateOf(now + 1440);
  return {
    title: '', category: 'personal', activityId: 'conversation', date: tomorrow, startMinute: 15 * 60, durationMinutes: 60, locationId: null, priority: 'high',
    fixed: true, execution: 'auto', interruption: 'informative', intensity: 'moderate', notes: '',
  };
}

/**
 * Entrada do comando a partir do formulário. Na edição, `base` preserva o que o formulário não
 * mostra (participantes, requisitos, papel secundário) — editar nunca apaga dados escondidos.
 */
export const appointmentInputFromForm = (f: AppointmentForm, base?: Pick<Appointment, 'secondary' | 'participants' | 'requirements'>) => ({
  title: f.title.trim(), category: f.category, activityId: f.activityId, start: minuteOfDate(f.date) + f.startMinute, durationMinutes: f.durationMinutes,
  locationId: f.locationId, priority: f.priority, fixed: f.fixed, secondary: base?.secondary ?? false, execution: f.execution, interruption: f.interruption, intensity: f.intensity, notes: f.notes,
  participants: [...(base?.participants ?? [])], requirements: [...(base?.requirements ?? [])],
});

/** Formulário preenchido com um compromisso existente (edição de compromisso futuro). */
export const appointmentFormFrom = (a: Appointment): AppointmentForm => ({
  title: a.title, category: a.category, activityId: a.activityId, date: dateOf(a.start), startMinute: minuteOfDay(a.start), durationMinutes: a.durationMinutes,
  locationId: a.locationId, priority: a.priority, fixed: a.fixed, execution: a.execution, interruption: a.interruption, intensity: a.intensity, notes: a.notes,
});

/* ---------- Projetos ---------- */

export interface ProjectForm {
  name: string;
  description: string;
  category: ProjectDefinition['category'];
  objective: string;
  priority: Priority;
  /** Horas por etapa (null = sem duração definida: nunca conclui sozinha). */
  stages: Array<{ label: string; hours: number | null }>;
  dependencies: string[];
  startNow: boolean;
}

export const defaultProjectForm = (): ProjectForm => ({
  name: '', description: '', category: 'academic-study', objective: '', priority: 'normal', stages: [{ label: 'Etapa 1', hours: 20 }], dependencies: [], startNow: true,
});

export const projectInputFromForm = (f: ProjectForm) => ({
  name: f.name.trim(), description: f.description, category: f.category, objective: f.objective, priority: f.priority,
  stages: f.stages.map((s) => ({ label: s.label.trim(), requiredMinutes: s.hours === null ? null : Math.round(s.hours * 60) })),
  dependencies: f.dependencies, startNow: f.startNow,
});

/* ---------- Lembretes / acontecimentos pessoais ---------- */

export interface ReminderForm {
  title: string;
  date: WorldDate;
  minute: number;
  relevance: ScheduledEvent['relevance'];
  interruption: ScheduledEvent['interruption'];
}

export const defaultReminderForm = (now: number): ReminderForm => ({ title: '', date: dateOf(now + 1440 * 7), minute: minuteOfDay(now), relevance: 'relevant', interruption: 'policy' });

export const reminderEventFromForm = (f: ReminderForm) => ({
  kind: 'personal' as const, title: f.title.trim(), at: minuteOfDate(f.date) + f.minute, relevance: f.relevance, interruption: f.interruption, visibility: 'public' as const,
});

/* ---------- Calendário acadêmico ajustado ---------- */

const ADJUSTED_NOTE = 'Ajustada nesta campanha.';

/**
 * Calendário do ano letivo `startYear` com as datas de UM período trocadas (entrada do comando
 * set-academic-calendar). O motor recusa datas canônicas, datas fora do ano letivo e início > fim.
 */
export function academicCalendarWithPeriod(sim: TimeSim, startYear: number, periodId: string, start: WorldDate, end: WorldDate): AcademicCalendar | null {
  const schoolId = profileOf(sim.time, sim.tc.id).schoolId;
  if (!schoolId) return null;
  const cal = calendarFor(schoolId, { year: startYear, month: 9, day: 1 }, sim.time.academicOverrides);
  if (!cal.periods.some((p) => p.id === periodId)) return null;
  return {
    ...cal,
    periods: cal.periods.map((p) => (p.id === periodId ? { ...p, start, end, note: p.note.endsWith(ADJUSTED_NOTE) ? p.note : `${p.note} ${ADJUSTED_NOTE}`.trim().slice(0, 200) } : p)),
  };
}

/** Modelo original do ano letivo (para restaurar as datas ajustadas). */
export function academicTemplateFor(sim: TimeSim, startYear: number): AcademicCalendar | null {
  const schoolId = profileOf(sim.time, sim.tc.id).schoolId;
  return schoolId ? calendarFor(schoolId, { year: startYear, month: 9, day: 1 }, []) : null;
}
