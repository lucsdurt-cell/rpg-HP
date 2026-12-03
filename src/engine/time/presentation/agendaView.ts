/**
 * Agenda e calendário (etapa 4): plano do dia (real para hoje; PREVISÃO para dias futuros,
 * claramente identificada), orçamento diário, grade mensal e calendário acadêmico com a
 * natureza de cada data (canônica, estimada, regra do jogo). Usa o planejador real — a
 * interface nunca monta planos por conta própria.
 */
import { CalendarRules } from '@/data/rules/timeRules';
import { SEASON_LABEL } from '../seasons';
import type { PlannedSegment, UnplacedItem } from '@/services/validation/timeSchemas';
import { dailyBudget, planDay } from '@/engine/scheduler/planner';
import { academicStatus, calendarFor, CERTAINTY_LABEL, type Certainty } from '../academic';
import { ensurePlan, type TimeSim } from '../advance';
import { dateFromDayNumber, dateOf, dayIndexOf, dayNumber, daysInMonth, formatDate, formatShortDate, formatTime, MONTH_LABEL, weekdayOfDayNumber, WEEKDAY_LABEL, compareDates, type WorldDate } from '../calendar';
import { dayContext, sleepNeedHours } from '../context';
import { profileOf } from '../current';
import { displayTitle, isVisibleToPlayer, queueBetween, virtualEvents } from '../events';
import { locationLabel } from './clockView';
import {
  ACADEMIC_KIND_LABEL,
  ACADEMIC_PHASE_LABEL,
  activityLabel,
  APPOINTMENT_STATUS_LABEL,
  BUCKET_LABEL,
  CERTAINTY_SHORT,
  EVENT_KIND_LABEL,
  hoursText,
  minutesText,
  SEGMENT_KIND_LABEL,
  UNPLACED_OUTCOME_LABEL,
} from './labels';

const DAY = 1440;

export type AgendaItemStatus = 'done' | 'running' | 'planned';

export interface AgendaItemView {
  key: string;
  startMin: number;
  endMin: number;
  start: string;
  end: string;
  /** Começou no dia anterior (ex.: sono da noite). */
  fromPreviousDay: boolean;
  /** Termina no dia seguinte. */
  untilNextDay: boolean;
  title: string;
  activity: string;
  kind: PlannedSegment['sourceKind'];
  kindLabel: string;
  status: AgendaItemStatus;
  statusLabel: string;
  duration: string;
  secondary: boolean;
  adaptation: string | null;
  projects: string[];
}

export interface UnplacedView {
  key: string;
  title: string;
  reason: string;
  outcome: UnplacedItem['outcome'];
  outcomeLabel: string;
}

export interface BudgetView {
  rows: Array<{ id: string; label: string; minutes: number; text: string }>;
  sleep: string;
  sleepNeed: string;
  demanding: string;
  free: string;
  overloaded: boolean;
  warnings: string[];
}

export interface DayAgendaView {
  day: number;
  date: WorldDate;
  dateLabel: string;
  kind: 'today' | 'future' | 'past';
  /** Explicação da natureza do plano exibido. */
  note: string;
  location: string;
  travel: string | null;
  academic: string | null;
  season: string;
  items: AgendaItemView[];
  unplaced: UnplacedView[];
  budget: BudgetView | null;
  appointments: Array<{ id: string; title: string; time: string; status: string }>;
  events: Array<{ id: string; title: string; time: string; kind: string }>;
  /** Resumo registrado (dias passados ainda não compactados). */
  summary: { rows: Array<{ label: string; text: string }>; events: number } | null;
  timeline: Array<{ id: string; time: string; text: string; milestone: boolean }>;
}

const STATUS_LABEL: Record<AgendaItemStatus, string> = { done: 'Concluída', running: 'Em andamento', planned: 'Planejada' };

function titleOf(sim: TimeSim, s: PlannedSegment): string {
  const t = sim.time;
  if (s.sourceKind === 'routine' || s.sourceKind === 'need') return t.routines.find((r) => r.id === s.sourceId)?.name ?? activityLabel(s.activityId);
  if (s.sourceKind === 'appointment') return t.appointments.find((a) => a.id === s.sourceId)?.title ?? activityLabel(s.activityId);
  if (s.sourceKind === 'travel') {
    const [from, to] = s.sourceId.split('>');
    return `Viagem: ${locationLabel(from)} → ${locationLabel(to)}`;
  }
  if (s.sourceKind === 'automation') return `${activityLabel(s.activityId)} automática`;
  return 'Tempo livre';
}

function unplacedTitle(sim: TimeSim, u: UnplacedItem): string {
  if (u.sourceKind === 'routine' || u.sourceKind === 'need') return sim.time.routines.find((r) => r.id === u.sourceId)?.name ?? u.sourceId;
  if (u.sourceKind === 'appointment') return sim.time.appointments.find((a) => a.id === u.sourceId)?.title ?? u.sourceId;
  if (u.sourceKind === 'travel') return `Viagem para ${locationLabel(u.sourceId)}`;
  return u.sourceId || 'Atividade';
}

function itemOf(sim: TimeSim, s: PlannedSegment, day: number, now: number, executed: ReadonlySet<string>): AgendaItemView {
  const dayStart = day * DAY;
  const status: AgendaItemStatus = executed.has(s.key) || s.end <= now ? 'done' : s.start < now ? 'running' : 'planned';
  return {
    key: s.key,
    startMin: s.start,
    endMin: s.end,
    start: formatTime(s.start),
    end: formatTime(s.end),
    fromPreviousDay: s.start < dayStart,
    untilNextDay: s.end > dayStart + DAY,
    title: titleOf(sim, s),
    activity: activityLabel(s.activityId),
    kind: s.sourceKind,
    kindLabel: s.secondary ? 'Multitarefa (secundária)' : SEGMENT_KIND_LABEL[s.sourceKind],
    status,
    statusLabel: STATUS_LABEL[status],
    duration: minutesText(s.end - s.start),
    secondary: s.secondary,
    adaptation: s.adaptation || null,
    projects: s.projectIds.map((id) => sim.time.projects.find((p) => p.id === id)?.name ?? id),
  };
}

function budgetOf(segments: readonly PlannedSegment[], day: number, sleepNeedMin: number): BudgetView {
  const b = dailyBudget({ day, segments: [...segments] }, sleepNeedMin);
  return {
    rows: Object.entries(b.byBucket)
      .filter(([, v]) => v > 0)
      .sort((x, y) => y[1] - x[1])
      .map(([id, minutes]) => ({ id, label: BUCKET_LABEL[id as keyof typeof BUCKET_LABEL] ?? id, minutes, text: minutesText(minutes) })),
    sleep: hoursText(b.sleepMinutes),
    sleepNeed: hoursText(b.sleepNeedMinutes),
    demanding: hoursText(b.demandingMinutes),
    free: hoursText(b.freeMinutes),
    overloaded: b.overloaded,
    warnings: b.warnings,
  };
}

/** Plano projetado de um dia futuro (com o estado atual) e os segmentos que vêm do dia anterior. */
function projectedPlan(sim: TimeSim, day: number, keepRoutines: boolean): { segments: PlannedSegment[]; unplaced: UnplacedItem[] } {
  const t = sim.time;
  const today = dayIndexOf(t.clock.now);
  const profile = profileOf(t, sim.tc.id);
  let carry: PlannedSegment[];
  if (day - 1 === today) {
    const cur = ensurePlan(sim, keepRoutines).time;
    carry = [...cur.pendingSegments, ...(cur.dayPlan?.segments ?? [])];
  } else {
    const prev = planDay({ state: t, profile, ch: sim.tc, mech: sim.char, dayIndex: day - 1, from: (day - 1) * DAY, busyUntil: 0, executed: new Set(), keepRoutines });
    carry = prev.segments;
  }
  carry = carry.filter((s) => s.end > day * DAY && s.sourceKind !== 'free' && !s.secondary);
  const plan = planDay({
    state: t, profile, ch: sim.tc, mech: sim.char, dayIndex: day, from: day * DAY, busyUntil: carry.reduce((m, s) => Math.max(m, s.end), 0),
    occupied: carry.map((s) => ({ start: s.start, end: s.end })), executed: new Set(carry.map((s) => s.key)), keepRoutines,
  });
  return { segments: [...carry, ...plan.segments], unplaced: plan.unplaced };
}

export function dayAgendaView(sim: TimeSim, day: number, keepRoutines = true): DayAgendaView {
  const t = sim.time;
  const now = t.clock.now;
  const today = dayIndexOf(now);
  const profile = profileOf(t, sim.tc.id);
  const ctx = dayContext(t, profile, sim.tc, day);
  const date = dateFromDayNumber(day);
  const kind: DayAgendaView['kind'] = day === today ? 'today' : day > today ? 'future' : 'past';
  const sleepNeedMin = Math.round(sleepNeedHours(profile, ctx.age) * 60);
  let items: AgendaItemView[] = [];
  let unplaced: UnplacedView[] = [];
  let budget: BudgetView | null = null;
  let note: string;
  if (kind === 'today') {
    const cur = ensurePlan(sim, keepRoutines).time;
    const executed = new Set(cur.dayLog.executed);
    const segs = [...cur.pendingSegments, ...(cur.dayPlan?.segments ?? [])].filter((s, i, all) => all.findIndex((x) => x.key === s.key) === i);
    items = segs.sort((a, b) => a.start - b.start || Number(a.secondary) - Number(b.secondary)).map((s) => itemOf(sim, s, day, now, executed));
    unplaced = (cur.dayPlan?.unplaced ?? []).map((u) => ({ key: u.key, title: unplacedTitle(sim, u), reason: u.reason, outcome: u.outcome, outcomeLabel: UNPLACED_OUTCOME_LABEL[u.outcome] }));
    budget = budgetOf(segs, day, sleepNeedMin);
    note = 'Plano real de hoje (o mesmo que o motor executa). Mudanças na agenda ou nas rotinas recalculam o restante do dia.';
  } else if (kind === 'future') {
    const p = projectedPlan(sim, day, keepRoutines);
    items = p.segments.sort((a, b) => a.start - b.start || Number(a.secondary) - Number(b.secondary)).map((s) => itemOf(sim, s, day, now, new Set()));
    unplaced = p.unplaced.map((u) => ({ key: u.key, title: unplacedTitle(sim, u), reason: u.reason, outcome: u.outcome, outcomeLabel: UNPLACED_OUTCOME_LABEL[u.outcome] }));
    budget = budgetOf(p.segments, day, sleepNeedMin);
    note = 'Previsão com o estado atual do personagem. O plano real é montado quando o dia começar e pode mudar (fadiga, ferimentos, novos compromissos, acontecimentos).';
  } else {
    note = 'Dia passado: ocorrências individuais não são guardadas (só contadores, resumos e a linha do tempo).';
  }
  const dayStart = day * DAY;
  const dayEnd = dayStart + DAY;
  const appointments = t.appointments
    .filter((a) => a.characterId === sim.tc.id && a.start >= dayStart && a.start < dayEnd)
    .sort((a, b) => a.start - b.start)
    .map((a) => ({ id: a.id, title: a.title, time: `${formatTime(a.start)}–${formatTime(a.start + a.durationMinutes)}`, status: APPOINTMENT_STATUS_LABEL[a.status] }));
  const events = kind === 'past'
    ? t.events.filter((e) => e.at >= dayStart && e.at < dayEnd && isVisibleToPlayer(e)).map((e) => ({ id: e.id, title: displayTitle(e) ?? 'Acontecimento', time: formatTime(e.at), kind: EVENT_KIND_LABEL[e.kind] }))
    : queueBetween(t, profile, sim.tc, Math.max(now, dayStart - 1), dayEnd - 1)
      .filter(isVisibleToPlayer)
      .map((e) => ({ id: e.id, title: displayTitle(e) ?? 'Acontecimento', time: formatTime(e.at), kind: EVENT_KIND_LABEL[e.kind] }));
  const sum = t.summaries.find((s) => s.scale === 'day' && s.start <= dayStart && s.end >= dayEnd - 1) ?? null;
  return {
    day,
    date,
    dateLabel: `${WEEKDAY_LABEL[weekdayOfDayNumber(day)] ?? ''}, ${formatDate(date)}`,
    kind,
    note,
    location: locationLabel(ctx.locationId),
    travel: ctx.locationId !== ctx.previousLocationId ? `${locationLabel(ctx.previousLocationId)} → ${locationLabel(ctx.locationId)}` : null,
    academic: ctx.academic ? `${ACADEMIC_PHASE_LABEL[ctx.academic]}${ctx.academicLabel ? ` — ${ctx.academicLabel}` : ''}` : null,
    season: SEASON_LABEL[ctx.season],
    items,
    unplaced,
    budget,
    appointments,
    events,
    summary: sum
      ? {
          rows: Object.entries(sum.minutesByBucket).filter(([, v]) => (v ?? 0) > 0).map(([id, v]) => ({ label: BUCKET_LABEL[id as keyof typeof BUCKET_LABEL] ?? id, text: minutesText(v ?? 0) })),
          events: sum.events,
        }
      : null,
    timeline: t.timeline.filter((e) => e.at >= dayStart && e.at < dayEnd).map((e) => ({ id: e.id, time: formatTime(e.at), text: e.text, milestone: e.milestone })),
  };
}

/* ---------- Grade mensal ---------- */

export interface MonthCellView {
  day: number;
  dayOfMonth: number;
  inMonth: boolean;
  isToday: boolean;
  isPast: boolean;
  weekend: boolean;
  academic: 'term' | 'holiday' | 'exams' | null;
  academicLabel: string | null;
  travel: boolean;
  markers: Array<{ id: string; label: string; kind: 'event' | 'appointment' | 'birthday' }>;
  /** Rótulo acessível completo da célula. */
  ariaLabel: string;
}

export interface MonthView {
  year: number;
  month: number;
  label: string;
  weekdays: readonly string[];
  weeks: MonthCellView[][];
  /** null no primeiro mês do calendário suportado (janeiro do ano 1). */
  prev: { year: number; month: number } | null;
  /** null no último mês do calendário suportado (dezembro de 9999). */
  next: { year: number; month: number } | null;
}

export function monthView(sim: TimeSim, year: number, month: number): MonthView {
  const t = sim.time;
  const now = t.clock.now;
  const today = dayIndexOf(now);
  const profile = profileOf(t, sim.tc.id);
  const first = dayNumber({ year, month, day: 1 });
  const last = first + daysInMonth(year, month) - 1;
  const gridStart = first - weekdayOfDayNumber(first);
  const gridEnd = last + (6 - weekdayOfDayNumber(last));
  const from = gridStart * DAY;
  const to = (gridEnd + 1) * DAY;
  const markers = new Map<number, MonthCellView['markers']>();
  const add = (day: number, m: MonthCellView['markers'][number]) => markers.set(day, [...(markers.get(day) ?? []), m]);
  // Acontecimentos visíveis: virtuais derivados (aniversários e marcos acadêmicos, passados e
  // futuros — nunca gravados) e persistidos programados ou já ocorridos. Ocultos nunca aparecem.
  for (const e of virtualEvents(t, profile, sim.tc, from - 1, to - 1))
    add(dayIndexOf(e.at), { id: e.id, label: e.title, kind: e.kind === 'birthday' ? 'birthday' : 'event' });
  for (const e of t.events.filter((x) => x.at >= from && x.at < to && isVisibleToPlayer(x) && (x.status === 'scheduled' || x.status === 'occurred' || x.status === 'awaiting-decision')))
    add(dayIndexOf(e.at), { id: e.id, label: displayTitle(e) ?? 'Acontecimento', kind: 'event' });
  for (const a of t.appointments.filter((x) => x.characterId === sim.tc.id && x.start >= from && x.start < to && x.status !== 'cancelled'))
    add(dayIndexOf(a.start), { id: a.id, label: `${formatTime(a.start)} ${a.title}`, kind: 'appointment' });
  const weeks: MonthCellView[][] = [];
  for (let d = gridStart; d <= gridEnd; d += 7) {
    const row: MonthCellView[] = [];
    for (let i = 0; i < 7; i++) {
      const day = d + i;
      const date = dateFromDayNumber(day);
      const ctx = dayContext(t, profile, sim.tc, day);
      const ms = markers.get(day) ?? [];
      const parts = [`${date.day} de ${MONTH_LABEL[date.month - 1]}`];
      if (day === today) parts.push('hoje');
      if (ctx.academic) parts.push(ACADEMIC_PHASE_LABEL[ctx.academic]);
      if (ctx.locationId !== ctx.previousLocationId) parts.push('dia de viagem');
      if (ms.length) parts.push(ms.map((m) => m.label).join('; '));
      row.push({
        day, dayOfMonth: date.day, inMonth: day >= first && day <= last, isToday: day === today, isPast: day < today, weekend: ctx.weekend,
        academic: ctx.academic, academicLabel: ctx.academicLabel, travel: ctx.locationId !== ctx.previousLocationId, markers: ms, ariaLabel: parts.join(' · '),
      });
    }
    weeks.push(row);
  }
  return {
    year, month, label: `${MONTH_LABEL[month - 1]} de ${year}`, weekdays: ['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sáb'], weeks,
    prev: month > 1 ? { year, month: month - 1 } : year > CalendarRules.minYear ? { year: year - 1, month: 12 } : null,
    next: month < 12 ? { year, month: month + 1 } : year < CalendarRules.maxYear ? { year: year + 1, month: 1 } : null,
  };
}

/* ---------- Calendário acadêmico ---------- */

export interface AcademicPeriodView {
  id: string;
  label: string;
  kind: string;
  range: string;
  certainty: Certainty;
  certaintyShort: string;
  certaintyLabel: string;
  note: string;
  current: boolean;
  appliesTo: string;
  applies: boolean;
  start: WorldDate;
  end: WorldDate;
  /** Datas canônicas nunca são editáveis; estimadas e de regra do jogo podem ser ajustadas. */
  editable: boolean;
  /** Difere do modelo (ajustada nesta campanha). */
  adjusted: boolean;
}

export interface AcademicCalendarView {
  schoolId: string;
  label: string;
  startYear: number;
  schoolYear: number | null;
  status: string | null;
  /** Algum período foi ajustado nesta campanha. */
  customized: boolean;
  periods: AcademicPeriodView[];
  legend: Array<{ id: Certainty; short: string; label: string }>;
}

/** Calendário do ano letivo (do personagem, se estudante). `startYear` escolhe outro ano letivo. */
export function academicCalendarView(sim: TimeSim, startYear?: number): AcademicCalendarView | null {
  const t = sim.time;
  const profile = profileOf(t, sim.tc.id);
  if (!profile.schoolId) return null;
  const nowDate = dateOf(t.clock.now);
  // Sem ano escolhido: o ano letivo vigente; nas férias de verão (julho/agosto), o PRÓXIMO.
  const year = startYear ?? (nowDate.month >= 7 ? nowDate.year : nowDate.year - 1);
  const ref: WorldDate = { year, month: 9, day: 1 };
  const cal = calendarFor(profile.schoolId, ref, t.academicOverrides);
  const template = calendarFor(profile.schoolId, ref, []);
  const ctxNow = dayContext(t, profile, sim.tc, dayIndexOf(t.clock.now));
  const yearCtx = dayContext(t, profile, sim.tc, dayNumber({ year: cal.startYear, month: 9, day: 15 }));
  const schoolYear = yearCtx.schoolYear;
  const status = ctxNow.academic && ctxNow.schoolYear !== null ? academicStatus(profile.schoolId, nowDate, ctxNow.schoolYear, t.academicOverrides) : null;
  const periods = [...cal.periods]
    .sort((a, b) => compareDates(a.start, b.start) || compareDates(a.end, b.end))
    .map((p) => {
      const applies = p.schoolYears.length === 0 || (schoolYear !== null && p.schoolYears.includes(schoolYear));
      const current = compareDates(nowDate, p.start) >= 0 && compareDates(nowDate, p.end) <= 0;
      const tp = template.periods.find((x) => x.id === p.id);
      return {
        id: p.id, label: p.label, kind: ACADEMIC_KIND_LABEL[p.kind], certainty: p.certainty, certaintyShort: CERTAINTY_SHORT[p.certainty], certaintyLabel: CERTAINTY_LABEL[p.certainty],
        range: compareDates(p.start, p.end) === 0 ? formatShortDate(p.start) : `${formatShortDate(p.start)} – ${formatShortDate(p.end)}`,
        note: p.note, current, applies, appliesTo: p.schoolYears.length === 0 ? 'Todos os anos' : `${p.schoolYears.join('º, ')}º ano`,
        start: p.start, end: p.end, editable: p.certainty !== 'canon',
        adjusted: !tp || compareDates(tp.start, p.start) !== 0 || compareDates(tp.end, p.end) !== 0,
      };
    });
  return {
    schoolId: profile.schoolId,
    label: cal.label,
    startYear: cal.startYear,
    schoolYear,
    status: status ? `${ACADEMIC_PHASE_LABEL[status.phase]} — ${status.label}` : null,
    customized: periods.some((p) => p.adjusted),
    periods,
    legend: (['canon', 'estimated', 'design'] as const).map((id) => ({ id, short: CERTAINTY_SHORT[id], label: CERTAINTY_LABEL[id] })),
  };
}
