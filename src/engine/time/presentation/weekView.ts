/**
 * Visão semanal da agenda (etapa 4, §77): sete dias lado a lado no computador e lista cronológica
 * no celular. Cada dia vem de `dayAgendaView` (o mesmo planejador real: hoje = plano real, futuro =
 * previsão, passado = só registros guardados) — nada é montado aqui por conta própria. Conflitos são
 * os itens que o planejador não conseguiu encaixar (perdidos, reagendados, fora do dia).
 * Navegar entre semanas nunca avança o relógio nem revela acontecimentos ocultos.
 */
import type { TimeSim } from '../advance';
import { dateFromDayNumber, dayIndexOf, dayNumber, formatShortDate, weekdayOfDayNumber, WEEKDAY_SHORT, type WorldDate } from '../calendar';
import { CalendarRules } from '@/data/rules/timeRules';
import { dayAgendaView, type AgendaItemView, type DayAgendaView } from './agendaView';

export const WEEK_FILTER_IDS = ['all', 'no-needs', 'commitments'] as const;
export type WeekFilter = (typeof WEEK_FILTER_IDS)[number];

export const WEEK_FILTER_OPTIONS: ReadonlyArray<{ value: WeekFilter; label: string }> = [
  { value: 'all', label: 'Tudo (inclui sono, refeições e higiene)' },
  { value: 'no-needs', label: 'Sem as necessidades básicas' },
  { value: 'commitments', label: 'Só compromissos, viagens e acontecimentos' },
];

export interface WeekItemView {
  key: string;
  time: string;
  title: string;
  kind: AgendaItemView['kind'];
  kindLabel: string;
  status: AgendaItemView['status'];
  statusLabel: string;
  secondary: boolean;
  /** Termina no dia seguinte (ex.: sono da noite). */
  untilNextDay: boolean;
}

export interface WeekDayView {
  day: number;
  date: WorldDate;
  /** "seg, 19/08". */
  shortLabel: string;
  /** "segunda-feira, 19 de agosto de 1991". */
  fullLabel: string;
  kind: DayAgendaView['kind'];
  isToday: boolean;
  academic: string | null;
  travel: string | null;
  location: string;
  items: WeekItemView[];
  /** Itens escondidos pelo filtro escolhido (contados, nunca apagados). */
  hiddenByFilter: number;
  appointments: DayAgendaView['appointments'];
  events: DayAgendaView['events'];
  /** O que o planejador não encaixou: perdido, reagendado, fora do dia. */
  conflicts: Array<{ key: string; title: string; reason: string; outcomeLabel: string }>;
  /** Dia passado: o que ficou registrado (ocorrências individuais não são guardadas). */
  record: Array<{ label: string; text: string }> | null;
  note: string;
}

export interface WeekView {
  /** Domingo da semana exibida (mesma convenção da grade mensal). */
  startDay: number;
  label: string;
  days: WeekDayView[];
  conflicts: number;
  /** Âncoras para navegação (domingo da semana anterior/seguinte). */
  prevStart: number;
  nextStart: number;
  containsToday: boolean;
}

const FIRST_DAY = dayNumber({ year: CalendarRules.minYear, month: 1, day: 1 });
const LAST_DAY = dayNumber({ year: CalendarRules.maxYear, month: 12, day: 31 });

/** Mantém a navegação dentro do calendário suportado (anos 1 a 9999). */
export const clampCalendarDay = (day: number): number => Math.min(LAST_DAY, Math.max(FIRST_DAY, day));

/**
 * Domingo da semana do dia (as linhas da grade mensal também começam no domingo). Nos extremos
 * do calendário suportado a semana é deslocada para caber inteira.
 */
export const weekStartOf = (day: number): number => Math.min(LAST_DAY - 6, Math.max(FIRST_DAY, day - weekdayOfDayNumber(day)));

const shortDate = (d: WorldDate) => formatShortDate(d).slice(0, 5);

function keep(item: AgendaItemView, filter: WeekFilter): boolean {
  if (item.kind === 'free') return false;
  if (item.fromPreviousDay) return false; // já aparece no dia em que começou
  if (filter === 'no-needs') return item.kind !== 'need';
  if (filter === 'commitments') return item.kind === 'appointment' || item.kind === 'travel';
  return true;
}

export function weekView(sim: TimeSim, anyDay: number, filter: WeekFilter = 'all'): WeekView {
  const start = weekStartOf(anyDay);
  const today = dayIndexOf(sim.time.clock.now);
  const days: WeekDayView[] = [];
  for (let d = start; d < start + 7; d++) {
    const a = dayAgendaView(sim, d);
    const visible = a.items.filter((i) => i.kind !== 'free' && !i.fromPreviousDay);
    const items = visible.filter((i) => keep(i, filter));
    const date = dateFromDayNumber(d);
    days.push({
      day: d,
      date,
      shortLabel: `${WEEKDAY_SHORT[weekdayOfDayNumber(d)] ?? ''}, ${shortDate(date)}`,
      fullLabel: a.dateLabel,
      kind: a.kind,
      isToday: d === today,
      academic: a.academic,
      travel: a.travel,
      location: a.location,
      items: items.map((i) => ({
        key: i.key, time: `${i.start}–${i.end}`, title: i.title, kind: i.kind, kindLabel: i.kindLabel, status: i.status, statusLabel: i.statusLabel, secondary: i.secondary, untilNextDay: i.untilNextDay,
      })),
      hiddenByFilter: visible.length - items.length,
      appointments: a.appointments,
      events: a.events,
      conflicts: a.unplaced.map((u) => ({ key: u.key, title: u.title, reason: u.reason, outcomeLabel: u.outcomeLabel })),
      record: a.summary ? a.summary.rows : null,
      note: a.note,
    });
  }
  const first = days[0]?.date ?? dateFromDayNumber(start);
  const last = days[6]?.date ?? dateFromDayNumber(start + 6);
  return {
    startDay: start,
    label: `Semana de ${formatShortDate(first)} a ${formatShortDate(last)}`,
    days,
    conflicts: days.reduce((s, d) => s + d.conflicts.length, 0),
    prevStart: start - 7,
    nextStart: start + 7,
    containsToday: today >= start && today < start + 7,
  };
}
