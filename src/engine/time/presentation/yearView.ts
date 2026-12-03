/**
 * Visão anual da agenda (etapa 4, §15): os doze meses em miniatura, com as fases do calendário
 * escolar (aulas, exames, férias), os dias com marcações (compromissos, acontecimentos conhecidos e
 * aniversários) e contagens por mês. Cada mês vem de `monthView` — as mesmas regras da grade
 * mensal: ocultos e administrativos nunca aparecem. Tudo o que a miniatura mostra por cor e traço
 * também vem em texto (faixas de fase e dias marcados). Navegar entre anos nunca avança o relógio.
 */
import { CalendarRules } from '@/data/rules/timeRules';
import type { TimeSim } from '../advance';
import { dateOf, dayIndexOf, dayNumber, MONTH_LABEL } from '../calendar';
import { monthView, type MonthCellView } from './agendaView';
import { ACADEMIC_PHASE_LABEL } from './labels';

export type AcademicKind = NonNullable<MonthCellView['academic']>;

/** Legenda das linhas de fase (cor e traço; o texto de cada mês repete a informação). */
export const YEAR_LEGEND: ReadonlyArray<{ academic: AcademicKind; label: string; line: string }> = [
  { academic: 'term', label: ACADEMIC_PHASE_LABEL.term, line: 'linha contínua' },
  { academic: 'exams', label: ACADEMIC_PHASE_LABEL.exams, line: 'linha dupla' },
  { academic: 'holiday', label: ACADEMIC_PHASE_LABEL.holiday, line: 'linha tracejada' },
];

const WEEKDAY_INITIALS = ['D', 'S', 'T', 'Q', 'Q', 'S', 'S'] as const;

export interface YearDayView {
  day: number;
  dayOfMonth: number;
  isToday: boolean;
  isPast: boolean;
  academic: MonthCellView['academic'];
  /** Quantidade de marcações do dia (compromissos, acontecimentos, aniversários). */
  marks: number;
}

/** Faixa contínua de dias do mês na mesma fase do calendário escolar. */
export interface PhaseRunView {
  academic: AcademicKind;
  label: string;
  from: number;
  to: number;
}

export interface YearMonthView {
  year: number;
  month: number;
  /** "agosto". */
  name: string;
  /** "agosto de 1991". */
  label: string;
  /** Semanas de domingo a sábado; null = dia de outro mês. */
  weeks: Array<Array<YearDayView | null>>;
  appointments: number;
  events: number;
  birthdays: number;
  /** Faixas de fase escolar na ordem do mês (vazio para quem não estuda). */
  phaseRuns: PhaseRunView[];
  /** "Férias de verão: dias 1 a 31" — a mesma informação das linhas coloridas, em texto. */
  phaseText: string;
  /** Dias do mês com alguma marcação. */
  markedDays: number[];
  /** "Dias com marcações: 3, 15 e 24" ou "" quando não há. */
  markedText: string;
  containsToday: boolean;
  /** "Hoje: dia 24" no mês atual; "" nos demais. */
  todayText: string;
  /** Dia a selecionar ao abrir o mês na grade mensal: hoje, se estiver no mês; senão, o dia 1. */
  focusDay: number;
  /** "2 compromissos · 1 acontecimento" ou "Sem marcações". */
  summary: string;
}

export interface YearView {
  year: number;
  label: string;
  months: YearMonthView[];
  /** null nos extremos do calendário suportado. */
  prevYear: number | null;
  nextYear: number | null;
  /** Ano do relógio do mundo (para "Este ano"). */
  currentYear: number;
  /** Iniciais dos dias da semana (domingo a sábado) para o cabeçalho das miniaturas. */
  weekdayInitials: readonly string[];
  /** Dia do mês de hoje, usado como amostra na legenda. */
  todayMarker: string;
  containsToday: boolean;
  totals: { appointments: number; events: number; birthdays: number };
  /** "No ano: 3 compromissos · 2 aniversários" ou "Nenhuma marcação conhecida neste ano." */
  totalsText: string;
}

/** Mantém a navegação dentro do calendário suportado. */
export const clampCalendarYear = (year: number): number => Math.min(CalendarRules.maxYear, Math.max(CalendarRules.minYear, Math.trunc(year)));

const plural = (n: number, one: string, many: string) => `${n.toLocaleString('pt-BR')} ${n === 1 ? one : many}`;

function countsText(a: number, e: number, b: number): string {
  const parts: string[] = [];
  if (a) parts.push(plural(a, 'compromisso', 'compromissos'));
  if (e) parts.push(plural(e, 'acontecimento', 'acontecimentos'));
  if (b) parts.push(plural(b, 'aniversário', 'aniversários'));
  return parts.join(' · ');
}

const listText = (items: readonly string[]): string =>
  items.length <= 1 ? (items[0] ?? '') : `${items.slice(0, -1).join(', ')} e ${items[items.length - 1] ?? ''}`;

const runText = (r: PhaseRunView): string => `${r.label}: ${r.from === r.to ? `dia ${r.from}` : `dias ${r.from} a ${r.to}`}`;

export function yearView(sim: TimeSim, year: number): YearView {
  const y = clampCalendarYear(year);
  const today = dayIndexOf(sim.time.clock.now);
  const months: YearMonthView[] = [];
  const totals = { appointments: 0, events: 0, birthdays: 0 };
  for (let m = 1; m <= 12; m++) {
    const mv = monthView(sim, y, m);
    let appointments = 0;
    let events = 0;
    let birthdays = 0;
    let containsToday = false;
    let todayOfMonth = 0;
    const phaseRuns: PhaseRunView[] = [];
    const markedDays: number[] = [];
    const weeks = mv.weeks.map((week) =>
      week.map((c): YearDayView | null => {
        if (!c.inMonth) return null;
        for (const k of c.markers) {
          if (k.kind === 'appointment') appointments++;
          else if (k.kind === 'birthday') birthdays++;
          else events++;
        }
        if (c.markers.length) markedDays.push(c.dayOfMonth);
        if (c.academic) {
          const label = c.academicLabel || ACADEMIC_PHASE_LABEL[c.academic];
          const last = phaseRuns[phaseRuns.length - 1];
          if (last && last.label === label && last.academic === c.academic && last.to === c.dayOfMonth - 1) last.to = c.dayOfMonth;
          else phaseRuns.push({ academic: c.academic, label, from: c.dayOfMonth, to: c.dayOfMonth });
        }
        if (c.isToday) {
          containsToday = true;
          todayOfMonth = c.dayOfMonth;
        }
        return { day: c.day, dayOfMonth: c.dayOfMonth, isToday: c.isToday, isPast: c.isPast, academic: c.academic, marks: c.markers.length };
      }),
    );
    totals.appointments += appointments;
    totals.events += events;
    totals.birthdays += birthdays;
    const name = MONTH_LABEL[m - 1] ?? '';
    months.push({
      year: y, month: m, name, label: `${name} de ${y}`, weeks, appointments, events, birthdays,
      phaseRuns,
      phaseText: phaseRuns.map(runText).join(' · '),
      markedDays,
      markedText: markedDays.length ? `${markedDays.length === 1 ? 'Dia com marcação' : 'Dias com marcações'}: ${listText(markedDays.map(String))}` : '',
      containsToday,
      todayText: containsToday ? `Hoje: dia ${todayOfMonth}` : '',
      focusDay: containsToday ? today : dayNumber({ year: y, month: m, day: 1 }),
      summary: countsText(appointments, events, birthdays) || 'Sem marcações',
    });
  }
  const todayDate = dateOf(sim.time.clock.now);
  const currentYear = todayDate.year;
  const total = countsText(totals.appointments, totals.events, totals.birthdays);
  return {
    year: y,
    label: `Ano de ${y}`,
    months,
    prevYear: y > CalendarRules.minYear ? y - 1 : null,
    nextYear: y < CalendarRules.maxYear ? y + 1 : null,
    currentYear,
    weekdayInitials: WEEKDAY_INITIALS,
    todayMarker: String(todayDate.day),
    containsToday: currentYear === y,
    totals,
    totalsText: total ? `No ano: ${total}.` : 'Nenhuma marcação conhecida neste ano.',
  };
}
