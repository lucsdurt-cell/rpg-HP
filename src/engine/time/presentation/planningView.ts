/**
 * Rotinas, compromissos e projetos prontos para exibição (etapa 4). As ações oferecidas vêm das
 * regras do motor (transições permitidas, necessidades básicas, estados finais) — a interface só
 * mostra e dispara os comandos.
 */
import { KNOWLEDGE_AREA_LABEL } from '@/data/rules/knowledgeAreas';
import { ATTRIBUTE_INFO } from '@/data/creation/options';
import { TIME_ACTIVITIES } from '@/data/time/activityCatalog';
import { LOCATIONS } from '@/data/time/locations';
import { ROUTINE_TEMPLATES } from '@/data/time/routineTemplates';
import type { AttributeId } from '@/types/creationEnums';
import type { Appointment, ProjectDefinition, ProjectStatus, RoutineDefinition, RoutineStatus, ScheduledEvent } from '@/services/validation/timeSchemas';
import { ensurePlan, objectiveValue, type TimeSim } from '../advance';
import { occurrenceOn, SCHEDULABLE_STATUSES } from '@/engine/scheduler/recurrence';
import { dateFromDayNumber, dateOf, dayIndexOf, formatMinute, formatShortDate, formatTime, weekdayOfDayNumber, WEEKDAY_SHORT } from '../calendar';
import { dayContext, type DayContext } from '../context';
import { profileOf } from '../current';
import { ALLOWED_TRANSITIONS, transitionError } from '../routines';
import { locationLabel, relativeText } from './clockView';
import {
  activityLabel,
  APPOINTMENT_CATEGORY_LABEL,
  APPOINTMENT_ORIGIN_LABEL,
  APPOINTMENT_STATUS_LABEL,
  BUCKET_LABEL,
  CONDITION_FAIL_LABEL,
  CONFLICT_LABEL,
  describeRecurrence,
  describeTiming,
  hoursText,
  INTENSITY_LABEL,
  minutesText,
  OBJECTIVE_KIND_LABEL,
  ON_REACHED_LABEL,
  PRIORITY_LABEL,
  PROJECT_CATEGORY_LABEL,
  PROJECT_STATUS_LABEL,
  RELEVANCE_LABEL,
  ROUTINE_CATEGORY_LABEL,
  ROUTINE_STATUS_HINT,
  ROUTINE_STATUS_LABEL,
} from './labels';

/* ---------- Rotinas ---------- */

export interface RoutineActionView {
  id: 'activate' | 'pause' | 'complete' | 'abandon' | 'suspend' | 'reactivate';
  label: string;
  /** Estado de destino (set-routine-status); null = reativação (nova rotina vinculada). */
  status: Exclude<RoutineStatus, 'blocked'> | null;
  tone: 'primary' | 'secondary' | 'danger';
  confirm: { title: string; description: string; confirmLabel: string } | null;
  disabledReason: string | null;
}

export interface ObjectiveView {
  id: string;
  label: string;
  kind: string;
  reached: boolean;
  reachedAt: string | null;
  valueText: string;
  progress: { value: number; max: number; label: string } | null;
  onReached: string;
}

export interface RoutineRowView {
  id: string;
  name: string;
  /** Histórico resumido da rotina (mais recente primeiro): estados, objetivos e edições. */
  history: Array<{ at: string; text: string }>;
  description: string;
  categoryLabel: string;
  activity: string;
  status: RoutineStatus;
  statusLabel: string;
  statusHint: string;
  statusReason: string;
  statusBy: string;
  since: string;
  basic: boolean;
  schedule: string;
  timing: string;
  duration: string;
  intensity: string;
  priority: string;
  /** Próxima ocorrência: plano real de hoje ou previsão pela recorrência. */
  next: string;
  validity: string;
  locations: string;
  requirements: string;
  conditions: number;
  policies: { conflict: string; onConditionFail: string; substitute: string | null; adaptive: string };
  stats: { planned: number; done: number; missed: number; rescheduled: number; blocked: number; hours: string; last: string | null };
  objectives: ObjectiveView[];
  projects: Array<{ id: string; name: string }>;
  linkedFrom: string | null;
  backlog: string | null;
  editable: boolean;
  actions: RoutineActionView[];
}

const TRANSITION_ACTION: Record<Exclude<RoutineStatus, 'blocked'>, Pick<RoutineActionView, 'id' | 'label' | 'tone'>> = {
  active: { id: 'activate', label: 'Retomar', tone: 'primary' },
  paused: { id: 'pause', label: 'Pausar', tone: 'secondary' },
  completed: { id: 'complete', label: 'Concluir', tone: 'secondary' },
  suspended: { id: 'suspend', label: 'Suspender', tone: 'secondary' },
  abandoned: { id: 'abandon', label: 'Abandonar definitivamente', tone: 'danger' },
};

function routineActions(r: RoutineDefinition, all: readonly RoutineDefinition[]): RoutineActionView[] {
  if (r.status === 'abandoned') {
    return [{
      id: 'reactivate', label: 'Reativar (nova rotina)', status: null, tone: 'primary', disabledReason: null,
      confirm: { title: `Reativar “${r.name}”?`, description: 'Uma NOVA rotina será criada com a mesma configuração e vinculada a esta. A rotina abandonada e seu histórico permanecem como estão.', confirmLabel: 'Criar nova rotina' },
    }];
  }
  return ALLOWED_TRANSITIONS[r.status]
    .filter((s): s is Exclude<RoutineStatus, 'blocked'> => s !== 'blocked')
    .map((to) => {
      const base = TRANSITION_ACTION[to];
      return {
        ...base,
        status: to,
        disabledReason: transitionError(r, to, all),
        confirm: to === 'abandoned'
          ? { title: `Abandonar “${r.name}” definitivamente?`, description: 'Rotinas abandonadas NUNCA são retomadas automaticamente, nem por mudanças de condição. O histórico é preservado; para voltar, será preciso reativar (o que cria uma nova rotina vinculada).', confirmLabel: 'Abandonar definitivamente' }
          : to === 'completed'
            ? { title: `Concluir “${r.name}”?`, description: 'A rotina deixa de acontecer, mas pode ser retomada depois.', confirmLabel: 'Concluir' }
            : null,
      };
    });
}

function objectiveView(sim: TimeSim, r: RoutineDefinition, o: RoutineDefinition['objectives'][number]): ObjectiveView {
  const value = objectiveValue(sim, r, o);
  const unit = o.kind === 'hours' ? ' h' : o.kind === 'project-stage' ? ' etapas' : ' pontos';
  const fmt = (v: number) => (Math.round(v * 10) / 10).toLocaleString('pt-BR');
  const targetName = o.kind === 'attribute'
    ? ATTRIBUTE_INFO[o.target as AttributeId]?.label ?? o.target
    : o.kind === 'knowledge'
      ? KNOWLEDGE_AREA_LABEL[o.target as keyof typeof KNOWLEDGE_AREA_LABEL] ?? o.target
      : o.kind === 'project-stage'
        ? sim.time.projects.find((p) => p.id === o.target)?.name ?? o.target
        : null;
  return {
    id: o.id,
    label: o.label || (targetName ?? OBJECTIVE_KIND_LABEL[o.kind]),
    kind: `${OBJECTIVE_KIND_LABEL[o.kind]}${targetName ? `: ${targetName}` : ''}`,
    reached: o.reached,
    reachedAt: o.reachedAt !== null ? formatMinute(o.reachedAt) : null,
    valueText: o.reached ? 'Alcançado' : `${fmt(value)} de ${fmt(o.value)}${unit}`,
    progress: o.value > 0 ? { value: Math.min(o.value, o.reached ? o.value : value), max: o.value, label: `Progresso do objetivo ${o.label || OBJECTIVE_KIND_LABEL[o.kind]}` } : null,
    onReached: ON_REACHED_LABEL[o.onReached],
  };
}

/* ---------- Próximas ocorrências (consulta sob demanda) ---------- */

export interface NextOccurrence {
  at: number;
  /** Já começou e ainda não terminou (plano real de hoje). */
  running: boolean;
  /** true = plano real de hoje; false = previsão pela recorrência (condições avaliadas só no dia). */
  real: boolean;
}

/** Limite da busca da próxima ocorrência (rotinas anuais cabem com folga). */
const NEXT_SEARCH_DAYS = 400;

/**
 * Próxima ocorrência de cada rotina: hoje, pelo plano REAL (o mesmo que o motor executa); depois,
 * pela recorrência, como previsão. Contextos diários ficam em cache durante a consulta.
 */
export function nextOccurrenceIndex(sim: TimeSim): (r: RoutineDefinition) => NextOccurrence | null {
  const t = sim.time;
  const now = t.clock.now;
  const today = dayIndexOf(now);
  const profile = profileOf(t, sim.tc.id);
  const ctxCache = new Map<number, DayContext>();
  const ctxFor = (d: number): DayContext => {
    let c = ctxCache.get(d);
    if (!c) {
      c = dayContext(t, profile, sim.tc, d);
      ctxCache.set(d, c);
    }
    return c;
  };
  let todayStarts: Map<string, { start: number; end: number }> | null = null;
  const fromToday = () => {
    if (todayStarts) return todayStarts;
    const map = new Map<string, { start: number; end: number }>();
    const cur = ensurePlan(sim, true).time;
    const executed = new Set(cur.dayLog.executed);
    for (const s of [...cur.pendingSegments, ...(cur.dayPlan?.segments ?? [])]) {
      if ((s.sourceKind !== 'routine' && s.sourceKind !== 'need') || s.end <= now || executed.has(s.key)) continue;
      const prev = map.get(s.sourceId);
      if (!prev || s.start < prev.start) map.set(s.sourceId, { start: s.start, end: s.end });
    }
    todayStarts = map;
    return map;
  };
  return (r) => {
    if (r.characterId !== sim.tc.id || !SCHEDULABLE_STATUSES.has(r.status)) return null;
    const td = fromToday().get(r.id);
    if (td) return { at: td.start, running: td.start < now, real: true };
    for (let d = today + 1; d <= today + NEXT_SEARCH_DAYS; d++) {
      const o = occurrenceOn(r, ctxFor(d), { recovery: false });
      if (o.occurs) return { at: d * 1440 + o.occurrence.start, running: false, real: false };
    }
    return null;
  };
}

/** "Hoje às 10:00", "Amanhã às 07:00 (previsão)", "qui, 22/08/1991 às 10:00 (previsão)". */
export function nextOccurrenceText(sim: TimeSim, n: NextOccurrence | null, status: RoutineStatus): string {
  if (!n) return SCHEDULABLE_STATUSES.has(status) ? `Nenhuma nos próximos ${NEXT_SEARCH_DAYS} dias` : `Nenhuma (rotina ${ROUTINE_STATUS_LABEL[status].toLowerCase()})`;
  if (n.running) return `Em andamento (desde ${formatTime(n.at)})`;
  const day = dayIndexOf(n.at);
  const today = dayIndexOf(sim.time.clock.now);
  const when = day === today ? 'Hoje' : day === today + 1 ? 'Amanhã' : `${WEEKDAY_SHORT[weekdayOfDayNumber(day)] ?? ''}, ${formatShortDate(dateFromDayNumber(day))}`;
  return `${when} às ${formatTime(n.at)}${n.real ? '' : ' (previsão)'}`;
}

export function routineRow(sim: TimeSim, r: RoutineDefinition, nextOf: (r: RoutineDefinition) => NextOccurrence | null = nextOccurrenceIndex(sim)): RoutineRowView {
  const t = sim.time;
  const st = r.stats;
  const engineHeld = (r.status === 'blocked' || r.status === 'suspended') && r.statusBy === 'engine';
  const adaptive = [
    r.policies.adaptation.reduceIntensityOnFatigue ? 'reduz intensidade com fadiga' : null,
    r.policies.adaptation.restWhenExhausted ? 'descansa se exausto' : null,
    r.policies.suspendOnSevereInjury ? 'suspende com ferimento grave' : null,
  ].filter(Boolean).join('; ');
  return {
    id: r.id,
    name: r.name,
    description: r.description,
    categoryLabel: ROUTINE_CATEGORY_LABEL[r.category],
    activity: activityLabel(r.activityId),
    status: r.status,
    statusLabel: ROUTINE_STATUS_LABEL[r.status],
    statusHint: ROUTINE_STATUS_HINT[r.status],
    statusReason: r.statusReason,
    statusBy: engineHeld ? 'Definido pelo motor: retoma sozinha quando a causa desaparecer.' : r.status === 'active' ? '' : 'Definido por você.',
    since: formatMinute(r.statusSince),
    basic: r.basic,
    schedule: describeRecurrence(r.recurrence),
    timing: describeTiming(r.timing, r.durationMinutes),
    duration: minutesText(r.durationMinutes),
    intensity: INTENSITY_LABEL[r.intensity],
    priority: PRIORITY_LABEL[r.priority],
    next: nextOccurrenceText(sim, nextOf(r), r.status),
    validity: r.endAt !== null ? `${formatShortDate(dateOf(r.startAt))} – ${formatShortDate(dateOf(r.endAt))}` : `Desde ${formatShortDate(dateOf(r.startAt))}`,
    locations: r.locationIds.length ? r.locationIds.map(locationLabel).join(', ') : 'Qualquer local com os recursos necessários',
    requirements: r.requirements.join(', '),
    conditions: r.conditions.length,
    policies: {
      conflict: CONFLICT_LABEL[r.policies.conflict],
      onConditionFail: CONDITION_FAIL_LABEL[r.policies.onConditionFail],
      substitute: r.policies.adaptation.substituteActivityId ? activityLabel(r.policies.adaptation.substituteActivityId) : null,
      adaptive: adaptive || 'Sem adaptação automática',
    },
    stats: { planned: st.planned, done: st.done, missed: st.missed, rescheduled: st.rescheduled, blocked: st.blocked, hours: hoursText(st.minutes), last: st.lastAt !== null ? `${formatMinute(st.lastAt)} — ${st.lastResult}` : null },
    history: [...r.notes].reverse().map((n) => ({ at: formatMinute(n.at), text: n.text })),
    objectives: r.objectives.map((o) => objectiveView(sim, r, o)),
    projects: r.projectIds.map((id) => ({ id, name: t.projects.find((p) => p.id === id)?.name ?? id })),
    linkedFrom: r.linkedFrom ? t.routines.find((x) => x.id === r.linkedFrom)?.name ?? r.linkedFrom : null,
    backlog: r.backlogMinutes > 0 ? `${minutesText(r.backlogMinutes)} adiados a recuperar` : null,
    editable: r.status !== 'abandoned',
    actions: routineActions(r, t.routines),
  };
}

export interface RoutineGroupsView {
  current: RoutineRowView[];
  basic: RoutineRowView[];
  finished: RoutineRowView[];
  counts: { active: number; paused: number; blocked: number; suspended: number; completed: number; abandoned: number };
}

const ORDER: Record<RoutineStatus, number> = { active: 0, blocked: 1, suspended: 2, paused: 3, completed: 4, abandoned: 5 };

export function routineGroups(sim: TimeSim): RoutineGroupsView {
  const mine = sim.time.routines.filter((r) => r.characterId === sim.tc.id);
  const sorted = [...mine].sort((a, b) => ORDER[a.status] - ORDER[b.status] || a.name.localeCompare(b.name, 'pt-BR'));
  const counts = { active: 0, paused: 0, blocked: 0, suspended: 0, completed: 0, abandoned: 0 };
  for (const r of mine) counts[r.status] += 1;
  const nextOf = nextOccurrenceIndex(sim);
  return {
    current: sorted.filter((r) => !r.basic && r.status !== 'completed' && r.status !== 'abandoned').map((r) => routineRow(sim, r, nextOf)),
    basic: sorted.filter((r) => r.basic && r.status !== 'abandoned').map((r) => routineRow(sim, r, nextOf)),
    finished: sorted.filter((r) => r.status === 'completed' || r.status === 'abandoned').map((r) => routineRow(sim, r, nextOf)),
    counts,
  };
}

/* ---------- Compromissos ---------- */

export interface AppointmentRowView {
  id: string;
  title: string;
  category: string;
  activity: string;
  when: string;
  relative: string;
  duration: string;
  location: string;
  status: Appointment['status'];
  statusLabel: string;
  statusReason: string;
  priority: string;
  origin: string;
  fixed: string;
  execution: string;
  interruption: string;
  awaitingConfirmation: boolean;
  notes: string;
  past: boolean;
  canConfirm: boolean;
  canCancel: boolean;
  canPostpone: boolean;
  /** Só compromissos futuros e em aberto (sem edição retroativa). */
  canEdit: boolean;
}

const OPEN_APPOINTMENT: ReadonlySet<Appointment['status']> = new Set(['planned', 'confirmed', 'postponed', 'blocked']);

export function appointmentRow(sim: TimeSim, a: Appointment): AppointmentRowView {
  const now = sim.time.clock.now;
  const open = OPEN_APPOINTMENT.has(a.status) && a.start > now;
  return {
    id: a.id,
    title: a.title,
    category: APPOINTMENT_CATEGORY_LABEL[a.category],
    activity: activityLabel(a.activityId),
    when: formatMinute(a.start),
    relative: relativeText(now, a.start),
    duration: minutesText(a.durationMinutes),
    location: a.locationId ? locationLabel(a.locationId) : 'Onde o personagem estiver',
    status: a.status,
    statusLabel: APPOINTMENT_STATUS_LABEL[a.status],
    statusReason: a.statusReason,
    priority: PRIORITY_LABEL[a.priority],
    origin: APPOINTMENT_ORIGIN_LABEL[a.origin],
    fixed: a.fixed ? 'Horário fixo' : 'Flexível (pode ser reagendado)',
    execution: a.execution === 'ask' ? 'Pede confirmação antes de acontecer' : 'Acontece automaticamente',
    interruption: RELEVANCE_LABEL[a.interruption],
    awaitingConfirmation: a.execution === 'ask' && a.status === 'planned' && a.start > now,
    notes: a.notes,
    past: a.start <= now || !OPEN_APPOINTMENT.has(a.status),
    canConfirm: open && a.status === 'planned',
    canCancel: open,
    canPostpone: open,
    canEdit: open,
  };
}

export function appointmentLists(sim: TimeSim, historyLimit = 40): { upcoming: AppointmentRowView[]; history: AppointmentRowView[] } {
  const rows = sim.time.appointments
    .filter((a) => a.characterId === sim.tc.id && a.activityId !== 'direct-training' && a.activityId !== 'direct-rest')
    .sort((a, b) => a.start - b.start || (a.id < b.id ? -1 : 1))
    .map((a) => appointmentRow(sim, a));
  return { upcoming: rows.filter((r) => !r.past), history: rows.filter((r) => r.past).reverse().slice(0, historyLimit) };
}

/* ---------- Lembretes pessoais (acontecimentos criados pelo jogador) ---------- */

export interface ReminderRowView {
  id: string;
  title: string;
  when: string;
  relative: string;
  relevance: string;
  interruption: string;
  status: ScheduledEvent['status'];
  statusLabel: string;
  canCancel: boolean;
}

const EVENT_STATUS_LABEL: Record<ScheduledEvent['status'], string> = {
  scheduled: 'Agendado', occurred: 'Ocorreu', cancelled: 'Cancelado', expired: 'Expirou', 'awaiting-decision': 'Aguarda decisão',
};
const REMINDER_INTERRUPTION: Record<ScheduledEvent['interruption'], string> = {
  never: 'Nunca interrompe o avanço', policy: 'Interrompe conforme a política do avanço', always: 'Sempre interrompe o avanço',
};

export function reminderRows(sim: TimeSim, historyLimit = 20): { upcoming: ReminderRowView[]; history: ReminderRowView[] } {
  const now = sim.time.clock.now;
  const rows = sim.time.events
    .filter((e) => e.origin === 'player' && e.kind === 'personal')
    .sort((a, b) => a.at - b.at || (a.id < b.id ? -1 : 1))
    .map((e) => ({
      id: e.id, title: e.title, when: formatMinute(e.at), relative: relativeText(now, e.at), relevance: RELEVANCE_LABEL[e.relevance],
      interruption: REMINDER_INTERRUPTION[e.interruption], status: e.status, statusLabel: EVENT_STATUS_LABEL[e.status], canCancel: e.status === 'scheduled' && e.at > now,
    }));
  return { upcoming: rows.filter((r) => r.status === 'scheduled'), history: rows.filter((r) => r.status !== 'scheduled').reverse().slice(0, historyLimit) };
}

/* ---------- Projetos ---------- */

export interface ProjectActionView {
  id: string;
  label: string;
  status: Exclude<ProjectStatus, 'completed' | 'blocked'>;
  tone: 'primary' | 'secondary' | 'danger';
  confirm: { title: string; description: string; confirmLabel: string } | null;
}

export interface ProjectRowView {
  id: string;
  name: string;
  description: string;
  objective: string;
  category: string;
  status: ProjectStatus;
  statusLabel: string;
  statusReason: string;
  priority: string;
  invested: string;
  stagesDone: string;
  /** Primeira etapa ainda não concluída (null se todas estiverem concluídas). */
  currentStage: string | null;
  /** Próxima sessão prevista de uma rotina vinculada (ativa ou bloqueada pelo motor). */
  nextSession: string | null;
  /** Aviso fixo quando o RESULTADO do projeto depende de um motor de etapa futura. */
  resolutionNotice: string | null;
  progress: { value: number; max: number; label: string } | null;
  stages: Array<{ id: string; label: string; done: boolean; invested: string; required: string; progress: { value: number; max: number; label: string } | null }>;
  blockers: Array<{ id: string; reason: string; since: string }>;
  dependencies: Array<{ id: string; name: string; status: string }>;
  knowledge: string[];
  resources: string[];
  routines: Array<{ id: string; name: string; status: string }>;
  history: Array<{ at: string; text: string }>;
  final: boolean;
  actions: ProjectActionView[];
}

function projectActions(p: ProjectDefinition): ProjectActionView[] {
  if (p.status === 'completed' || p.status === 'abandoned' || p.status === 'failed') return [];
  const abandon: ProjectActionView = {
    id: 'abandon', label: 'Abandonar', status: 'abandoned', tone: 'danger',
    confirm: { title: `Abandonar “${p.name}”?`, description: 'Projetos abandonados são encerrados definitivamente. O tempo investido e o histórico permanecem registrados.', confirmLabel: 'Abandonar projeto' },
  };
  const fail: ProjectActionView = {
    id: 'fail', label: 'Declarar fracasso', status: 'failed', tone: 'danger',
    confirm: { title: `Declarar “${p.name}” como fracassado?`, description: 'O projeto é encerrado como fracasso (estado final). O histórico permanece.', confirmLabel: 'Declarar fracasso' },
  };
  const pause: ProjectActionView = { id: 'pause', label: 'Pausar', status: 'paused', tone: 'secondary', confirm: null };
  const activate: ProjectActionView = { id: 'activate', label: p.status === 'planned' ? 'Iniciar' : 'Retomar', status: 'active', tone: 'primary', confirm: null };
  if (p.status === 'active') return [pause, fail, abandon];
  if (p.status === 'blocked') return [pause, abandon];
  return [activate, abandon];
}

/** Mensagem exigida para projetos cujo resultado ainda não tem motor (sem progresso fictício). */
export const PROJECT_FUTURE_ENGINE_NOTICE = 'Projeto planejado. Motor de resolução disponível em uma etapa futura.';

/**
 * Categorias cujo RESULTADO (descoberta, feitiço novo, poção, invenção, vassoura, lucro, obra,
 * expedição) depende de motores das próximas etapas. Nesta etapa elas só registram tempo,
 * etapas, dependências e bloqueios reais. Estudo acadêmico e treinamento já produzem efeitos
 * reais pelas rotinas vinculadas (motor de progressão da etapa 3); "outro" não promete resultado.
 */
const FUTURE_RESOLUTION: ReadonlySet<ProjectDefinition['category']> = new Set([
  'magical-research', 'spell-creation', 'alchemy', 'invention', 'broom-development', 'business', 'construction', 'expedition',
]);

export function projectRow(sim: TimeSim, p: ProjectDefinition, nextOf: (r: RoutineDefinition) => NextOccurrence | null = nextOccurrenceIndex(sim)): ProjectRowView {
  const t = sim.time;
  const measurable = p.stages.length > 0 && p.stages.every((s) => s.requiredMinutes !== null);
  const required = p.stages.reduce((s, x) => s + (x.requiredMinutes ?? 0), 0);
  const linked = t.routines.filter((r) => r.projectIds.includes(p.id));
  const open = p.status !== 'completed' && p.status !== 'abandoned' && p.status !== 'failed';
  let next: { r: RoutineDefinition; n: NextOccurrence } | null = null;
  if (open)
    for (const r of linked) {
      const n = nextOf(r);
      if (n && (!next || n.at < next.n.at)) next = { r, n };
    }
  return {
    id: p.id,
    name: p.name,
    description: p.description,
    objective: p.objective,
    category: PROJECT_CATEGORY_LABEL[p.category],
    status: p.status,
    statusLabel: PROJECT_STATUS_LABEL[p.status],
    statusReason: p.statusReason,
    priority: PRIORITY_LABEL[p.priority],
    invested: hoursText(p.investedMinutes),
    stagesDone: `${p.stages.filter((s) => s.done).length} de ${p.stages.length} etapas`,
    currentStage: p.stages.find((s) => !s.done)?.label ?? null,
    nextSession: next ? `${next.r.name}: ${nextOccurrenceText(sim, next.n, next.r.status)}` : null,
    resolutionNotice: FUTURE_RESOLUTION.has(p.category) ? PROJECT_FUTURE_ENGINE_NOTICE : null,
    progress: measurable && required > 0 ? { value: Math.min(required, p.stages.reduce((s, x) => s + Math.min(x.investedMinutes, x.requiredMinutes ?? 0), 0)), max: required, label: `Progresso de ${p.name}` } : null,
    stages: p.stages.map((s) => ({
      id: s.id, label: s.label, done: s.done, invested: hoursText(s.investedMinutes),
      required: s.requiredMinutes === null ? 'Sem duração definida (não conclui sozinha)' : hoursText(s.requiredMinutes),
      progress: s.requiredMinutes ? { value: Math.min(s.investedMinutes, s.requiredMinutes), max: s.requiredMinutes, label: `Etapa ${s.label}` } : null,
    })),
    blockers: p.blockers.map((b) => ({ id: b.id, reason: b.reason, since: formatMinute(b.since) })),
    dependencies: p.dependencies.map((id) => {
      const d = t.projects.find((x) => x.id === id);
      return { id, name: d?.name ?? id, status: d ? PROJECT_STATUS_LABEL[d.status] : 'Inexistente' };
    }),
    knowledge: p.requiredKnowledge.map((k) => `${KNOWLEDGE_AREA_LABEL[k.area] ?? k.area} ≥ ${k.minLevel.toLocaleString('pt-BR')}`),
    resources: p.resources,
    routines: linked.map((r) => ({ id: r.id, name: r.name, status: ROUTINE_STATUS_LABEL[r.status] })),
    history: [...p.history].reverse().map((h) => ({ at: formatMinute(h.at), text: h.text })),
    final: p.status === 'completed' || p.status === 'abandoned' || p.status === 'failed',
    actions: projectActions(p),
  };
}

export interface ProjectEffortRow {
  id: string;
  name: string;
  status: string;
  minutes: number;
  text: string;
  /** Tempo investido relativo ao projeto com mais tempo (0–1000): compara esforço, não conclusão. */
  permille: number;
  /** Meta mensurável (soma das etapas) ou a explicação de que não há meta. */
  target: string;
}

/** Comparativo do tempo REALMENTE investido por projeto (gráfico leve de barras). */
export function projectEffortView(sim: TimeSim): ProjectEffortRow[] {
  const mine = sim.time.projects.filter((p) => p.characterId === sim.tc.id);
  const max = mine.reduce((m, p) => Math.max(m, p.investedMinutes), 0);
  return [...mine]
    .sort((a, b) => b.investedMinutes - a.investedMinutes || a.name.localeCompare(b.name, 'pt-BR'))
    .map((p) => {
      const measurable = p.stages.length > 0 && p.stages.every((s) => s.requiredMinutes !== null);
      const required = p.stages.reduce((s, x) => s + (x.requiredMinutes ?? 0), 0);
      return {
        id: p.id,
        name: p.name,
        status: PROJECT_STATUS_LABEL[p.status],
        minutes: p.investedMinutes,
        text: hoursText(p.investedMinutes),
        permille: max > 0 ? Math.round((p.investedMinutes / max) * 1000) : 0,
        target: measurable && required > 0 ? `meta de ${hoursText(required)}` : 'sem meta mensurável',
      };
    });
}

export function projectLists(sim: TimeSim): { open: ProjectRowView[]; closed: ProjectRowView[] } {
  const nextOf = nextOccurrenceIndex(sim);
  const mine = sim.time.projects.filter((p) => p.characterId === sim.tc.id).map((p) => projectRow(sim, p, nextOf));
  return { open: mine.filter((p) => !p.final), closed: mine.filter((p) => p.final) };
}

/* ---------- Modelos e opções de formulário ---------- */

export interface TemplateView {
  id: string;
  label: string;
  description: string;
  routines: Array<{ name: string; schedule: string; timing: string }>;
}

export const templateViews = (): TemplateView[] =>
  ROUTINE_TEMPLATES.filter((t) => t.routines.length > 0).map((t) => ({
    id: t.id, label: t.label, description: t.description,
    routines: t.routines.map((r) => ({ name: r.name, schedule: describeRecurrence(r.recurrence), timing: describeTiming(r.timing, r.durationMinutes) })),
  }));

/** Atividades que o jogador pode usar em rotinas e compromissos (as técnicas ficam de fora). */
const HIDDEN_ACTIVITIES = new Set(['direct-training', 'direct-rest', 'test-event', 'free-time']);

export interface ActivityOption {
  value: string;
  label: string;
  group: string;
  requires: string;
  description: string;
  duration: { min: number; default: number; max: number };
  /** Atividade de treino do motor de progressão: aceita um método de treino (§32). */
  acceptsMethod: boolean;
}

export const activityOptions = (): ActivityOption[] =>
  TIME_ACTIVITIES.filter((a) => !HIDDEN_ACTIVITIES.has(a.id)).map((a) => ({
    value: a.id, label: a.label, group: BUCKET_LABEL[a.bucket], requires: a.requires.join(', '), description: a.description, duration: a.duration,
    acceptsMethod: a.engine.kind === 'train',
  }));

export const locationOptions = () => LOCATIONS.map((l) => ({ value: l.id, label: l.label }));
