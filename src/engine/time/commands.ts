/**
 * Comandos temporais estruturados (etapa 4) — única porta para alterar agenda, rotinas,
 * projetos, acontecimentos e automação. Validação por esquema, idempotência por
 * `operationId`, textos como dados puros. O mestre narrativo (IA) só usa AI_ALLOWED_TIME_COMMANDS
 * e nunca altera atributos: os efeitos mecânicos só nascem do avanço do tempo pelo motor.
 */
import { z } from 'zod';
import { SchedulingRules } from '@/data/rules/timeRules';
import { KNOWLEDGE_AREA_IDS } from '@/data/rules/knowledgeAreas';
import { findTimeActivity } from '@/data/time/activityCatalog';
import { findLocation, findTransport } from '@/data/time/locations';
import { findTemplate } from '@/data/time/routineTemplates';
import {
  academicCalendarSchema,
  appointmentSchema,
  automationSchema,
  conditionSchema,
  eventEffectSchema,
  eventPrerequisiteSchema,
  objectiveSchema,
  PROJECT_CATEGORY_IDS,
  prioritySchema,
  recurrenceRuleSchema,
  relevanceSchema,
  routineSchema,
  routineVariantSchema,
  scheduledEventSchema,
  timeId,
  timingSchema,
  worldMinuteSchema,
  EVENT_KIND_IDS,
  EVENT_VISIBILITY_IDS,
  METHOD_PHASE_STEP_IDS,
  PHASE_REPETITION_IDS,
  type TimeState,
  type RoutineDefinition,
} from '@/services/validation/timeSchemas';
import { calendarFor } from './academic';
import { compareDates, dayIndexOf, isValidDate } from './calendar';
import { findDependencyCycle } from './events';
import { pushTimeline, routineNote } from './ledger';
import { buildRoutine, transitionError, type RoutineSpec } from './routines';
import { sequenceProblem, sequenceSpecs } from './methodSequence';

const opId = timeId;
const name = z.string().trim().min(1).max(80);
const text = (max: number) => z.string().max(max);
const intensity = z.enum(['light', 'moderate', 'intense', 'extreme']);
const routineCategory = routineSchema.shape.category;
const trainingSchema = routineSchema.shape.training;

const routineInput = z.object({
  name, description: text(400).default(''), category: routineCategory, activityId: timeId, recurrence: recurrenceRuleSchema, timing: timingSchema,
  durationMinutes: z.number().int().min(5).max(16 * 60), intensity, priority: prioritySchema, training: trainingSchema.optional(),
  objectives: z.array(objectiveSchema).max(8).optional(), projectIds: z.array(timeId).max(20).optional(), requirements: z.array(timeId).max(12).optional(),
  locationIds: z.array(timeId).max(20).optional(), conditions: z.array(conditionSchema).max(12).optional(), variants: z.array(routineVariantSchema).max(8).optional(),
  conflict: z.enum(['reschedule', 'shorten', 'skip', 'ask']).optional(), onConditionFail: z.enum(['postpone', 'reduce', 'substitute', 'block', 'suspend', 'ask']).optional(),
  substituteActivityId: timeId.nullable().optional(), suspendOnSevereInjury: z.boolean().optional(), startAt: worldMinuteSchema.optional(), endAt: worldMinuteSchema.nullable().optional(),
});

const methodPhaseInput = z.object({
  step: z.enum(METHOD_PHASE_STEP_IDS), label: z.string().trim().min(1).max(40), activityId: timeId, durationMinutes: z.number().int().min(5).max(16 * 60),
  sessions: z.number().int().min(1).max(14), objective: text(200).default(''), prerequisites: text(200).default(''), expectedResult: text(200).default(''),
  repetition: z.enum(PHASE_REPETITION_IDS).default('every-cycle'),
});

const methodSequenceInput = z.object({
  methodId: timeId, methodName: name, startDay: worldMinuteSchema, startMinute: z.number().int().min(0).max(1439), restDays: z.number().int().min(0).max(6).default(0),
  recurring: z.boolean().default(true), intensity, priority: prioritySchema.default('normal'), phases: z.array(methodPhaseInput).min(1).max(12),
});

const projectInput = z.object({
  name, description: text(400).default(''), category: z.enum(PROJECT_CATEGORY_IDS), objective: text(200).default(''), priority: prioritySchema,
  stages: z.array(z.object({ label: z.string().trim().min(1).max(80), requiredMinutes: z.number().int().min(15).max(1e9).nullable() })).max(24).default([]),
  dependencies: z.array(timeId).max(20).default([]), resources: z.array(timeId).max(12).default([]),
  requiredKnowledge: z.array(z.object({ area: z.enum(KNOWLEDGE_AREA_IDS), minLevel: z.number().min(0).max(100_000) })).max(8).default([]),
  relatedActivities: z.array(timeId).max(12).default([]), startNow: z.boolean().default(true),
});

const eventInput = z.object({
  kind: z.enum(EVENT_KIND_IDS), title: z.string().trim().min(1).max(120), publicTitle: text(120).default(''), at: worldMinuteSchema, locationId: timeId.nullable().default(null),
  participants: z.array(timeId).max(20).default([]), priority: z.number().int().min(-100).max(100).default(0), relevance: relevanceSchema,
  prerequisites: z.array(eventPrerequisiteSchema).max(10).default([]), dependencies: z.array(timeId).max(10).default([]),
  visibility: z.enum(EVENT_VISIBILITY_IDS).default('public'), interruption: z.enum(['never', 'policy', 'always']).default('policy'),
  expiresAfterMinutes: z.number().int().min(0).max(1e8).nullable().default(null), effect: eventEffectSchema.default({ kind: 'none' }),
});

const appointmentInput = appointmentSchema.pick({ title: true, category: true, activityId: true, start: true, durationMinutes: true, locationId: true, priority: true, fixed: true, secondary: true, execution: true, interruption: true, intensity: true }).extend({
  participants: z.array(timeId).max(20).default([]), requirements: z.array(timeId).max(12).default([]), notes: text(400).default(''),
});

export const timeCommandSchema = z.discriminatedUnion('type', [
  z.object({ type: z.literal('query-time'), topic: z.enum(['now', 'agenda', 'routines', 'projects', 'events', 'decisions']) }),
  z.object({ type: z.literal('create-routine'), operationId: opId, characterId: timeId, routine: routineInput }),
  /**
   * Sequência de método de treino (§32): cria, de uma vez (tudo ou nada), uma rotina por fase,
   * distribuídas em dias consecutivos de um ciclo. O método (state.mechanics.methods) é verificado
   * pela interface/loja antes do envio; a execução recusa métodos inexistentes.
   */
  z.object({ type: z.literal('create-method-sequence'), operationId: opId, characterId: timeId, sequence: methodSequenceInput }),
  z.object({ type: z.literal('update-routine'), operationId: opId, routineId: timeId, patch: routineInput.partial() }),
  z.object({ type: z.literal('set-routine-status'), operationId: opId, routineId: timeId, status: z.enum(['active', 'paused', 'completed', 'abandoned', 'suspended']), reason: text(200).default('') }),
  z.object({ type: z.literal('reactivate-routine'), operationId: opId, routineId: timeId }),
  z.object({ type: z.literal('apply-template'), operationId: opId, characterId: timeId, templateId: timeId }),
  z.object({ type: z.literal('add-routines'), operationId: opId, characterId: timeId, routines: z.array(routineInput).min(1).max(12) }),
  z.object({ type: z.literal('create-appointment'), operationId: opId, characterId: timeId, appointment: appointmentInput }),
  z.object({ type: z.literal('set-appointment-status'), operationId: opId, appointmentId: timeId, status: z.enum(['confirmed', 'cancelled', 'postponed']), newStart: worldMinuteSchema.optional(), reason: text(200).default('') }),
  /** Edição de um compromisso FUTURO e em aberto (substitui os campos editáveis; nunca retroativa). */
  z.object({ type: z.literal('update-appointment'), operationId: opId, appointmentId: timeId, appointment: appointmentInput }),
  z.object({ type: z.literal('create-project'), operationId: opId, characterId: timeId, project: projectInput }),
  z.object({ type: z.literal('set-project-status'), operationId: opId, projectId: timeId, status: z.enum(['active', 'paused', 'abandoned', 'failed', 'planned']), reason: text(200).default('') }),
  z.object({ type: z.literal('link-project'), operationId: opId, routineId: timeId, projectId: timeId, linked: z.boolean() }),
  z.object({ type: z.literal('schedule-event'), operationId: opId, event: eventInput, origin: z.enum(['player', 'engine', 'test', 'historical', 'ai']).default('player') }),
  z.object({ type: z.literal('cancel-event'), operationId: opId, eventId: timeId, reason: text(200).default('') }),
  z.object({ type: z.literal('resolve-decision'), operationId: opId, decisionId: timeId, choiceId: timeId }),
  z.object({ type: z.literal('set-automation'), operationId: opId, automation: automationSchema }),
  z.object({
    type: z.literal('set-profile'), operationId: opId, characterId: timeId,
    patch: z.object({ sleepNeedHours: z.number().min(4).max(14).nullable(), baseLocationId: timeId, resources: z.array(timeId).max(40), transports: z.array(timeId).max(12), wakeMinute: z.number().int().min(0).max(1439) }).partial(),
  }),
  z.object({ type: z.literal('set-academic-calendar'), operationId: opId, calendar: academicCalendarSchema }),
]);
export type TimeCommand = z.infer<typeof timeCommandSchema>;

/** O mestre narrativo (IA) pode consultar, PROPOR compromissos (sempre com confirmação) e programar acontecimentos não críticos. */
export const AI_ALLOWED_TIME_COMMANDS = ['query-time', 'create-appointment', 'schedule-event'] as const;

export type TimeCommandSource = 'player' | 'engine' | 'ai' | 'test';
export type TimeCommandResult = { ok: true; time: TimeState; result: unknown; changed: boolean } | { ok: false; code: string; message: string };

const reject = (code: string, message: string): TimeCommandResult => ({ ok: false, code, message });

function specFrom(r: z.infer<typeof routineInput>): RoutineSpec {
  return {
    name: r.name, description: r.description, category: r.category, activityId: r.activityId, recurrence: r.recurrence, timing: r.timing, durationMinutes: r.durationMinutes,
    intensity: r.intensity, priority: r.priority, training: r.training, objectives: r.objectives, projectIds: r.projectIds, requirements: r.requirements, locationIds: r.locationIds,
    conditions: r.conditions, variants: r.variants, policies: { conflict: r.conflict, onConditionFail: r.onConditionFail, suspendOnSevereInjury: r.suspendOnSevereInjury },
    substituteActivityId: r.substituteActivityId, startAt: r.startAt, endAt: r.endAt,
  };
}

function routineProblem(r: RoutineDefinition, t: TimeState): string | null {
  if (!findTimeActivity(r.activityId)) return 'Atividade desconhecida.';
  if (r.policies.adaptation.substituteActivityId && !findTimeActivity(r.policies.adaptation.substituteActivityId)) return 'Atividade substituta desconhecida.';
  if (r.timing.kind === 'flexible' && r.timing.windowEnd <= r.timing.windowStart) return 'Janela de horário inválida.';
  if (r.timing.kind === 'flexible' && r.timing.windowEnd - r.timing.windowStart < r.timing.minUsefulMinutes) return 'A janela é menor que a duração mínima útil.';
  if (r.endAt !== null && r.endAt <= r.startAt) return 'O fim precisa ser depois do início.';
  const pat = r.recurrence.pattern;
  if (pat.kind === 'cycle' && pat.days.some((d) => d >= pat.length)) return 'Dia do ciclo fora do tamanho do ciclo.';
  for (const l of r.locationIds) if (!findLocation(l)) return `Local desconhecido: ${l}.`;
  for (const p of r.projectIds) if (!t.projects.some((x) => x.id === p)) return `Projeto inexistente: ${p}.`;
  const parsed = routineSchema.safeParse(r);
  if (!parsed.success) return `Rotina inválida: ${parsed.error.issues[0]?.path.join('.')} ${parsed.error.issues[0]?.message ?? ''}`;
  return null;
}

/**
 * Calendário acadêmico ajustado pela campanha: datas existentes, início ≤ fim, tudo dentro do
 * ano letivo (1º/set → 31/ago) e NENHUMA alteração em datas canônicas — e nenhuma data ajustada
 * pode ser apresentada como canônica.
 */
function academicCalendarProblem(c: z.infer<typeof academicCalendarSchema>): string | null {
  if (c.periods.length === 0) return 'O calendário precisa de ao menos um período.';
  const first = { year: c.startYear, month: 9, day: 1 };
  const last = { year: c.startYear + 1, month: 8, day: 31 };
  const template = calendarFor(c.schoolId, first, []);
  const ids = new Set<string>();
  for (const p of c.periods) {
    const name = p.label || p.id;
    if (ids.has(p.id)) return `Período repetido: ${p.id}.`;
    ids.add(p.id);
    if (!isValidDate(p.start) || !isValidDate(p.end)) return `${name}: data inexistente.`;
    if (compareDates(p.start, p.end) > 0) return `${name}: o início precisa ser antes do fim (ou no mesmo dia).`;
    if (compareDates(p.start, first) < 0 || compareDates(p.end, last) > 0) return `${name}: fora do ano letivo (1º de setembro de ${c.startYear} a 31 de agosto de ${c.startYear + 1}).`;
    const tp = template.periods.find((x) => x.id === p.id);
    if (p.certainty === 'canon' && tp?.certainty !== 'canon') return `${name}: uma data ajustada não pode ser marcada como canônica.`;
  }
  for (const tp of template.periods.filter((x) => x.certainty === 'canon')) {
    const p = c.periods.find((x) => x.id === tp.id);
    if (!p || p.certainty !== 'canon' || compareDates(p.start, tp.start) !== 0 || compareDates(p.end, tp.end) !== 0) return `${tp.label}: datas canônicas não podem ser alteradas nem removidas.`;
  }
  return null;
}

const bump = (t: TimeState, opIdValue: string): TimeState => ({ ...t, seq: t.seq + 1, planVersion: t.planVersion + 1, processed: [...t.processed, opIdValue].slice(-300) });
const nextId = (prefix: string, t: TimeState) => `${prefix}-${t.seq + 1}`;

function query(t: TimeState, topic: Extract<TimeCommand, { type: 'query-time' }>['topic']): unknown {
  switch (topic) {
    case 'now':
      return { now: t.clock.now, origin: t.clock.origin };
    case 'agenda':
      return t.appointments.filter((a) => a.start >= t.clock.now && (a.status === 'planned' || a.status === 'confirmed')).map((a) => ({ id: a.id, title: a.title, start: a.start, status: a.status }));
    case 'routines':
      return t.routines.map((r) => ({ id: r.id, name: r.name, status: r.status }));
    case 'projects':
      return t.projects.map((p) => ({ id: p.id, name: p.name, status: p.status, investedMinutes: p.investedMinutes }));
    case 'events':
      // Sem spoilers: a consulta devolve apenas acontecimentos visíveis.
      return t.events.filter((e) => e.visibility === 'public' || e.visibility === 'known' || e.visibility === 'partial').map((e) => ({ id: e.id, title: e.visibility === 'partial' ? e.publicTitle : e.title, at: e.at, status: e.status }));
    case 'decisions':
      return t.decisions.filter((d) => d.status === 'open');
  }
}

export function executeTimeCommand(t: TimeState, raw: unknown, source: TimeCommandSource = 'player'): TimeCommandResult {
  const parsed = timeCommandSchema.safeParse(raw);
  if (!parsed.success) return reject('invalid-command', `Comando inválido: ${parsed.error.issues[0]?.path.join('.') ?? ''} ${parsed.error.issues[0]?.message ?? ''}`.trim());
  const cmd = parsed.data;
  if (source === 'ai' && !(AI_ALLOWED_TIME_COMMANDS as readonly string[]).includes(cmd.type)) return reject('forbidden-for-ai', 'O mestre narrativo não pode executar este comando temporal.');
  if (cmd.type === 'query-time') return { ok: true, time: t, result: query(t, cmd.topic), changed: false };
  if (t.processed.includes(cmd.operationId)) return reject('duplicate-operation', 'Esta operação já foi processada.');
  if (t.advance?.status === 'running') return reject('advance-running', 'Aguarde o fim do avanço em andamento (ou cancele-o).');
  const now = t.clock.now;
  try {
    switch (cmd.type) {
      case 'create-routine':
      case 'add-routines':
      case 'apply-template': {
        if (!t.profiles.some((p) => p.characterId === cmd.characterId)) return reject('unknown-character', 'Personagem sem perfil temporal.');
        const specs: RoutineSpec[] =
          cmd.type === 'create-routine' ? [specFrom(cmd.routine)] : cmd.type === 'add-routines' ? cmd.routines.map(specFrom) : (findTemplate(cmd.templateId)?.routines ?? null) ?? [];
        if (cmd.type === 'apply-template' && !findTemplate(cmd.templateId)) return reject('unknown-template', 'Modelo inexistente.');
        if (t.routines.length + specs.length > SchedulingRules.maxRoutines) return reject('too-many', 'Limite de rotinas atingido.');
        let next = t;
        const created: string[] = [];
        specs.forEach((spec, i) => {
          const id = `${cmd.type === 'apply-template' ? cmd.templateId : 'rt'}-${t.seq + 1}-${i + 1}`.slice(0, 96);
          const r = buildRoutine(id, cmd.characterId, spec, now);
          const problem = routineProblem(r, next);
          if (problem) throw new Error(`${spec.name}: ${problem}`);
          next = { ...next, routines: [...next.routines, r] };
          created.push(id);
        });
        next = pushTimeline(bump(next, cmd.operationId), {
          at: now, category: 'routine-change', milestone: false,
          text: cmd.type === 'apply-template' ? `Modelo aplicado: ${findTemplate(cmd.templateId)?.label ?? cmd.templateId} (${created.length} rotinas)` : `Rotina criada: ${specs.map((s) => s.name).join(', ')}`,
        });
        return { ok: true, time: next, result: { created }, changed: true };
      }
      case 'create-method-sequence': {
        if (!t.profiles.some((p) => p.characterId === cmd.characterId)) return reject('unknown-character', 'Personagem sem perfil temporal.');
        const input = cmd.sequence;
        if (input.startDay % 1440 !== 0) return reject('invalid-start', 'O ciclo começa no início de um dia.');
        if (input.startDay < dayIndexOf(now) * 1440) return reject('in-past', 'A sequência não pode começar no passado.');
        const problem = sequenceProblem(input);
        if (problem) return reject('invalid-sequence', problem);
        if (t.routines.length + input.phases.length > SchedulingRules.maxRoutines) return reject('too-many', 'Limite de rotinas atingido.');
        const sequenceId = `seq-${t.seq + 1}`;
        let next = t;
        const created: string[] = [];
        sequenceSpecs(sequenceId, input).forEach((spec, i) => {
          const id = `${sequenceId}-${i + 1}`;
          const r = buildRoutine(id, cmd.characterId, spec, now);
          const issue = routineProblem(r, next);
          if (issue) throw new Error(`${spec.name}: ${issue}`);
          next = { ...next, routines: [...next.routines, r] };
          created.push(id);
        });
        next = pushTimeline(bump(next, cmd.operationId), {
          at: now, category: 'routine-change', milestone: false,
          text: `Sequência do método “${input.methodName}” criada: ${input.phases.length} fase(s)${input.recurring ? ', em ciclos' : ', uma passagem'}`,
        });
        return { ok: true, time: next, result: { sequenceId, created }, changed: true };
      }
      case 'update-routine': {
        const r = t.routines.find((x) => x.id === cmd.routineId);
        if (!r) return reject('unknown-routine', 'Rotina inexistente.');
        if (r.status === 'abandoned') return reject('abandoned', 'Rotina abandonada não pode ser editada; reative-a para criar uma nova.');
        const p = cmd.patch;
        const updated: RoutineDefinition = {
          ...r,
          name: p.name ?? r.name, description: p.description ?? r.description, category: p.category ?? r.category, activityId: p.activityId ?? r.activityId,
          recurrence: p.recurrence ?? r.recurrence, timing: p.timing ?? r.timing, durationMinutes: p.durationMinutes ?? r.durationMinutes, intensity: p.intensity ?? r.intensity,
          priority: p.priority ?? r.priority, training: p.training ?? r.training, objectives: p.objectives ?? r.objectives, projectIds: p.projectIds ?? r.projectIds,
          requirements: p.requirements ?? r.requirements, locationIds: p.locationIds ?? r.locationIds, conditions: p.conditions ?? r.conditions, variants: p.variants ?? r.variants,
          startAt: p.startAt ?? r.startAt, endAt: p.endAt !== undefined ? p.endAt : r.endAt,
          policies: {
            ...r.policies, conflict: p.conflict ?? r.policies.conflict, onConditionFail: p.onConditionFail ?? r.policies.onConditionFail,
            suspendOnSevereInjury: p.suspendOnSevereInjury ?? r.policies.suspendOnSevereInjury,
            adaptation: { ...r.policies.adaptation, substituteActivityId: p.substituteActivityId !== undefined ? p.substituteActivityId : r.policies.adaptation.substituteActivityId },
          },
          version: r.version + 1,
        };
        const problem = routineProblem(updated, t);
        if (problem) return reject('invalid-routine', problem);
        const noted = routineNote(updated, now, 'Configuração alterada pelo jogador (histórico anterior preservado)');
        const next = pushTimeline(bump({ ...t, routines: t.routines.map((x) => (x.id === r.id ? noted : x)) }, cmd.operationId), { at: now, category: 'routine-change', text: `Rotina alterada: ${updated.name}`, milestone: false });
        return { ok: true, time: next, result: updated, changed: true };
      }
      case 'set-routine-status': {
        const r = t.routines.find((x) => x.id === cmd.routineId);
        if (!r) return reject('unknown-routine', 'Rotina inexistente.');
        const err = transitionError(r, cmd.status, t.routines);
        if (err) return reject('invalid-transition', err);
        const label = { active: 'retomada', paused: 'pausada', completed: 'concluída', abandoned: 'abandonada definitivamente', suspended: 'suspensa' }[cmd.status];
        const updated: RoutineDefinition = routineNote(
          { ...r, status: cmd.status, statusReason: cmd.reason, statusSince: now, statusBy: 'player', version: r.version + 1, backlogMinutes: cmd.status === 'active' ? r.backlogMinutes : 0 },
          now,
          `${label[0]?.toUpperCase() ?? ''}${label.slice(1)} pelo jogador${cmd.reason ? `: ${cmd.reason}` : ''}`,
        );
        const next = pushTimeline(bump({ ...t, routines: t.routines.map((x) => (x.id === r.id ? updated : x)) }, cmd.operationId), {
          at: now, category: 'routine-change', text: `Rotina ${label}: ${r.name}${cmd.reason ? ` — ${cmd.reason}` : ''}`, milestone: cmd.status === 'abandoned',
        });
        return { ok: true, time: next, result: updated, changed: true };
      }
      case 'reactivate-routine': {
        const r = t.routines.find((x) => x.id === cmd.routineId);
        if (!r) return reject('unknown-routine', 'Rotina inexistente.');
        if (r.status !== 'abandoned') return reject('not-abandoned', 'Só rotinas abandonadas são reativadas (as demais são retomadas).');
        const id = nextId('rt', t);
        const fresh: RoutineDefinition = { ...buildRoutine(id, r.characterId, { ...r, policies: r.policies, substituteActivityId: r.policies.adaptation.substituteActivityId }, now), policies: r.policies, linkedFrom: r.id, objectives: r.objectives.map((o) => ({ ...o, reached: false, reachedAt: null })) };
        const next = pushTimeline(bump({ ...t, routines: [...t.routines, fresh] }, cmd.operationId), { at: now, category: 'routine-change', text: `Nova rotina criada a partir de “${r.name}” (abandonada)`, milestone: false });
        return { ok: true, time: next, result: fresh, changed: true };
      }
      case 'create-appointment': {
        const a = cmd.appointment;
        if (!t.profiles.some((p) => p.characterId === cmd.characterId)) return reject('unknown-character', 'Personagem sem perfil temporal.');
        if (a.start <= now) return reject('in-past', 'O compromisso precisa começar no futuro.');
        if (!findTimeActivity(a.activityId)) return reject('unknown-activity', 'Atividade desconhecida.');
        if (a.locationId && !findLocation(a.locationId)) return reject('unknown-location', 'Local desconhecido.');
        if (t.appointments.length >= SchedulingRules.maxAppointments) return reject('too-many', 'Limite de compromissos atingido.');
        const fromAi = source === 'ai';
        const appt = appointmentSchema.parse({
          ...a, id: nextId('ap', t), characterId: cmd.characterId, status: 'planned', statusReason: '', origin: fromAi ? 'ai' : source === 'engine' ? 'engine' : source === 'test' ? 'demo' : 'player',
          execution: fromAi ? 'ask' : a.execution, version: 1,
        });
        const conflicts = t.appointments.filter((x) => x.characterId === cmd.characterId && ['planned', 'confirmed'].includes(x.status) && x.start < appt.start + appt.durationMinutes && appt.start < x.start + x.durationMinutes && !appt.secondary && !x.secondary);
        const next = bump({ ...t, appointments: [...t.appointments, appt] }, cmd.operationId);
        return { ok: true, time: next, result: { appointment: appt, conflicts: conflicts.map((c) => c.title) }, changed: true };
      }
      case 'set-appointment-status': {
        const a = t.appointments.find((x) => x.id === cmd.appointmentId);
        if (!a) return reject('unknown-appointment', 'Compromisso inexistente.');
        if (!['planned', 'confirmed', 'postponed', 'blocked'].includes(a.status)) return reject('final-status', 'Compromisso já encerrado.');
        if (cmd.status === 'postponed' && (cmd.newStart === undefined || cmd.newStart <= now)) return reject('invalid-date', 'Informe uma nova data futura.');
        const updated = cmd.status === 'postponed'
          ? { ...a, status: 'planned' as const, start: cmd.newStart ?? a.start, statusReason: `Adiado: ${cmd.reason}`.slice(0, 200), version: a.version + 1 }
          : { ...a, status: cmd.status, statusReason: cmd.reason, version: a.version + 1 };
        const next = bump({ ...t, appointments: t.appointments.map((x) => (x.id === a.id ? updated : x)) }, cmd.operationId);
        return { ok: true, time: next, result: updated, changed: true };
      }
      case 'update-appointment': {
        const a = t.appointments.find((x) => x.id === cmd.appointmentId);
        if (!a) return reject('unknown-appointment', 'Compromisso inexistente.');
        // Sem correção retroativa (§15): concluído, cancelado, perdido ou em andamento não se edita.
        if (!['planned', 'confirmed', 'postponed', 'blocked'].includes(a.status)) return reject('final-status', 'Compromisso já encerrado: não pode ser editado.');
        if (a.start <= now) return reject('started', 'O compromisso já começou: só compromissos futuros podem ser editados.');
        const e = cmd.appointment;
        if (e.start <= now) return reject('in-past', 'O compromisso precisa começar no futuro.');
        if (!findTimeActivity(e.activityId)) return reject('unknown-activity', 'Atividade desconhecida.');
        if (e.locationId && !findLocation(e.locationId)) return reject('unknown-location', 'Local desconhecido.');
        // Horário alterado: uma confirmação antiga deixa de valer; bloqueado/adiado volta a "planejado".
        const reschedule = e.start !== a.start;
        const status = a.status === 'confirmed' && reschedule ? 'planned' : a.status === 'blocked' || a.status === 'postponed' ? 'planned' : a.status;
        const updated = appointmentSchema.parse({
          ...a, ...e, id: a.id, characterId: a.characterId, origin: a.origin, status,
          statusReason: status !== a.status ? (a.status === 'confirmed' ? 'Horário alterado: confirme novamente' : 'Editado pelo jogador') : a.statusReason,
          version: a.version + 1,
        });
        const conflicts = t.appointments.filter((x) => x.id !== a.id && x.characterId === a.characterId && ['planned', 'confirmed'].includes(x.status) && x.start < updated.start + updated.durationMinutes && updated.start < x.start + x.durationMinutes && !updated.secondary && !x.secondary);
        const next = bump({ ...t, appointments: t.appointments.map((x) => (x.id === a.id ? updated : x)) }, cmd.operationId);
        return { ok: true, time: next, result: { appointment: updated, conflicts: conflicts.map((c) => c.title) }, changed: true };
      }
      case 'create-project': {
        const p = cmd.project;
        if (t.projects.length >= SchedulingRules.maxProjects) return reject('too-many', 'Limite de projetos atingido.');
        for (const d of p.dependencies) if (!t.projects.some((x) => x.id === d)) return reject('unknown-dependency', `Projeto dependência inexistente: ${d}.`);
        const id = nextId('pj', t);
        const project = {
          id, characterId: cmd.characterId, name: p.name, description: p.description, category: p.category, objective: p.objective, createdAt: now, startAt: now,
          status: p.startNow ? ('active' as const) : ('planned' as const), statusReason: '', priority: p.priority,
          stages: p.stages.map((s, i) => ({ id: `${id}-s${i + 1}`, label: s.label, requiredMinutes: s.requiredMinutes, investedMinutes: 0, done: false })),
          dependencies: p.dependencies, resources: p.resources, requiredKnowledge: p.requiredKnowledge, relatedActivities: p.relatedActivities, responsible: [cmd.characterId],
          blockers: [], investedMinutes: 0, history: [{ at: now, text: 'Projeto criado' }], version: 1,
        };
        const next = pushTimeline(bump({ ...t, projects: [...t.projects, project] }, cmd.operationId), { at: now, category: 'projects', text: `Projeto criado: ${p.name}`, milestone: false });
        return { ok: true, time: next, result: project, changed: true };
      }
      case 'set-project-status': {
        const p = t.projects.find((x) => x.id === cmd.projectId);
        if (!p) return reject('unknown-project', 'Projeto inexistente.');
        if (p.status === 'completed' || p.status === 'abandoned' || p.status === 'failed') return reject('final-status', 'Projeto encerrado não muda de estado.');
        const updated = { ...p, status: cmd.status, statusReason: cmd.reason, history: [...p.history, { at: now, text: `Estado: ${cmd.status}${cmd.reason ? ` — ${cmd.reason}` : ''}`.slice(0, 200) }].slice(-30), version: p.version + 1 };
        const next = pushTimeline(bump({ ...t, projects: t.projects.map((x) => (x.id === p.id ? updated : x)) }, cmd.operationId), { at: now, category: 'projects', text: `Projeto ${p.name}: ${cmd.status}`, milestone: cmd.status === 'abandoned' || cmd.status === 'failed' });
        return { ok: true, time: next, result: updated, changed: true };
      }
      case 'link-project': {
        const r = t.routines.find((x) => x.id === cmd.routineId);
        const p = t.projects.find((x) => x.id === cmd.projectId);
        if (!r || !p) return reject('unknown', 'Rotina ou projeto inexistente.');
        const projectIds = cmd.linked ? [...new Set([...r.projectIds, p.id])].slice(0, 20) : r.projectIds.filter((x) => x !== p.id);
        const next = bump({ ...t, routines: t.routines.map((x) => (x.id === r.id ? { ...x, projectIds, version: x.version + 1 } : x)) }, cmd.operationId);
        return { ok: true, time: next, result: projectIds, changed: true };
      }
      case 'schedule-event': {
        const e = cmd.event;
        const origin = source === 'ai' ? 'ai' : cmd.origin;
        if (source === 'ai' && (e.relevance === 'critical' || e.visibility === 'admin' || e.effect.kind === 'set-flags'))
          return reject('forbidden-for-ai', 'A IA não programa acontecimentos críticos, administrativos ou que alteram o mundo diretamente.');
        if (e.at <= now) return reject('in-past', 'O acontecimento precisa estar no futuro.');
        if (t.events.length >= SchedulingRules.maxEvents) return reject('too-many', 'Limite de acontecimentos atingido.');
        for (const d of e.dependencies) if (!t.events.some((x) => x.id === d)) return reject('unknown-dependency', `Dependência inexistente: ${d}.`);
        const ev = scheduledEventSchema.parse({ ...e, id: nextId('ev', t), status: 'scheduled', statusReason: '', origin });
        const cycle = findDependencyCycle([...t.events, ev]);
        if (cycle) return reject('dependency-cycle', `Dependência cíclica: ${cycle.join(' → ')}.`);
        const next = bump({ ...t, events: [...t.events, ev] }, cmd.operationId);
        return { ok: true, time: next, result: ev, changed: true };
      }
      case 'cancel-event': {
        const e = t.events.find((x) => x.id === cmd.eventId);
        if (!e || e.status !== 'scheduled') return reject('unknown-event', 'Acontecimento inexistente ou já processado.');
        const next = bump({ ...t, events: t.events.map((x) => (x.id === e.id ? { ...x, status: 'cancelled' as const, statusReason: cmd.reason } : x)) }, cmd.operationId);
        return { ok: true, time: next, result: null, changed: true };
      }
      case 'resolve-decision': {
        const d = t.decisions.find((x) => x.id === cmd.decisionId);
        if (!d || d.status !== 'open') return reject('unknown-decision', 'Decisão inexistente ou já resolvida.');
        const option = d.options.find((o) => o.id === cmd.choiceId);
        if (!option) return reject('unknown-option', 'Opção inválida.');
        // Acontecimentos que aguardavam esta decisão são verificados logo em seguida (nunca antes dela).
        const waiting = `Aguardando ${d.eventId}`;
        let next: TimeState = {
          ...t,
          flags: { ...t.flags, ...option.setFlags },
          decisions: t.decisions.map((x) => (x.id === d.id ? { ...x, status: 'resolved' as const, choiceId: option.id, resolvedAt: now } : x)),
          events: t.events.map((e) =>
            e.id === d.eventId
              ? { ...e, status: 'occurred' as const, statusReason: `Decisão: ${option.label}`.slice(0, 200) }
              : e.status === 'scheduled' && e.statusReason === waiting && e.at > now + 1
                ? { ...e, at: now + 1 }
                : e,
          ),
        };
        next = pushTimeline(bump(next, cmd.operationId), { at: now, category: 'event', text: `Decisão tomada: ${option.label}${option.irreversible ? ' (irreversível)' : ''}`, milestone: option.irreversible });
        return { ok: true, time: next, result: option, changed: true };
      }
      case 'set-automation':
        return { ok: true, time: bump({ ...t, automation: cmd.automation }, cmd.operationId), result: cmd.automation, changed: true };
      case 'set-profile': {
        const p = t.profiles.find((x) => x.characterId === cmd.characterId);
        if (!p) return reject('unknown-character', 'Personagem sem perfil temporal.');
        const patch = cmd.patch;
        if (patch.baseLocationId && !findLocation(patch.baseLocationId)) return reject('unknown-location', 'Local desconhecido.');
        for (const tr of patch.transports ?? []) {
          const def = findTransport(tr);
          if (!def) return reject('unknown-transport', `Transporte desconhecido: ${tr}.`);
          if (!def.implemented) return reject('transport-unavailable', `${def.label}: disponível na etapa ${def.futureStage ?? '—'}.`);
        }
        let next: TimeState = {
          ...t,
          profiles: t.profiles.map((x) =>
            x.characterId === p.characterId
              ? { ...x, sleepNeedHours: patch.sleepNeedHours !== undefined ? patch.sleepNeedHours : x.sleepNeedHours, baseLocationId: patch.baseLocationId ?? x.baseLocationId, resources: patch.resources ?? x.resources, transports: patch.transports ?? x.transports }
              : x,
          ),
        };
        if (patch.wakeMinute !== undefined) {
          const wake = patch.wakeMinute;
          next = { ...next, routines: next.routines.map((r) => (r.basic && r.activityId === 'sleep' && r.characterId === p.characterId && r.timing.kind === 'fixed' ? { ...r, timing: { kind: 'fixed' as const, start: (wake - r.durationMinutes + 1440) % 1440 }, version: r.version + 1 } : r)) };
        }
        return { ok: true, time: bump(next, cmd.operationId), result: null, changed: true };
      }
      case 'set-academic-calendar': {
        const c = cmd.calendar;
        const problem = academicCalendarProblem(c);
        if (problem) return reject('invalid-calendar', problem);
        const overrides =[...t.academicOverrides.filter((x) => !(x.schoolId === c.schoolId && x.startYear === c.startYear)), c].slice(-20);
        return { ok: true, time: bump({ ...t, academicOverrides: overrides }, cmd.operationId), result: c, changed: true };
      }
    }
  } catch (e) {
    return reject('invalid', e instanceof Error ? e.message : 'Operação inválida.');
  }
}

/** Dia (índice) de um instante — atalho para a interface. */
export const dayOf = dayIndexOf;
