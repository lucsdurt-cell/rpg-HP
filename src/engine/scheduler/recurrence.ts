/**
 * Recorrência de rotinas (etapa 4). As ocorrências NUNCA são pré-geradas: são calculadas sob
 * demanda a partir da definição (padrão + filtros acadêmicos/estações + variantes + status).
 */
import { SchedulingRules } from '@/data/rules/timeRules';
import { daysInMonth, dayIndexOf, dayNumber } from '@/engine/time/calendar';
import { birthdayInYear } from '@/engine/time/age';
import type { DayContext } from '@/engine/time/context';
import type { RecurrencePattern, RoutineDefinition, RoutineVariant } from '@/services/validation/timeSchemas';

/** Status que podem gerar ocorrências. Abandonadas/concluídas/pausadas/suspensas: nunca. */
export const SCHEDULABLE_STATUSES: ReadonlySet<RoutineDefinition['status']> = new Set(['active', 'blocked']);

export function patternMatches(p: RecurrencePattern, dayIdx: number, startDayIdx: number, ctx: Pick<DayContext, 'date' | 'weekday'>): boolean {
  switch (p.kind) {
    case 'daily':
    case 'when-free':
      return true;
    case 'weekdays':
      return p.days.includes(ctx.weekday);
    case 'weekly': {
      if (ctx.weekday !== p.weekday) return false;
      const weeks = Math.floor((dayIdx - startDayIdx) / 7);
      return weeks >= 0 && weeks % p.interval === 0;
    }
    case 'monthly':
      return ctx.date.day === Math.min(p.dayOfMonth, daysInMonth(ctx.date.year, ctx.date.month));
    case 'yearly': {
      // Mesmo tratamento do aniversário: 29/fev em ano comum → 28/fev.
      const d = birthdayInYear({ year: 2000, month: p.month, day: Math.min(p.day, daysInMonth(2000, p.month)) }, ctx.date.year);
      return ctx.date.month === d.month && ctx.date.day === d.day;
    }
    case 'interval': {
      const diff = dayIdx - startDayIdx;
      return diff >= 0 && diff % p.everyDays === 0;
    }
    case 'cycle': {
      const diff = dayIdx - startDayIdx;
      return diff >= 0 && p.days.includes(diff % p.length);
    }
  }
}

/** Variante aplicável ao contexto do dia (prioridade: recuperação > viagem > período letivo/férias > fim de semana). */
export function variantFor(r: RoutineDefinition, ctx: DayContext, flags: { recovery: boolean }): RoutineVariant | null {
  const enabled = r.variants.filter((v) => v.enabled);
  if (!enabled.length) return null;
  const travel = ctx.locationId !== ctx.previousLocationId;
  const order: Array<RoutineVariant['context']> = [];
  if (flags.recovery) order.push('recovery');
  if (travel) order.push('travel');
  if (ctx.academic === 'holiday' || (ctx.academic === null && enabled.some((v) => v.context === 'holiday'))) order.push('holiday');
  if (ctx.academic === 'term' || ctx.academic === 'exams') order.push('term');
  if (ctx.weekend) order.push('weekend');
  for (const c of order) {
    const v = enabled.find((x) => x.context === c);
    if (v) return v;
  }
  return null;
}

export interface Occurrence {
  routine: RoutineDefinition;
  key: string;
  variant: RoutineVariant | null;
  /** Minuto do dia preferido (fixo ou flexível). */
  start: number;
  duration: number;
  intensity: RoutineDefinition['intensity'];
}

export type OccurrenceCheck = { occurs: true; occurrence: Occurrence } | { occurs: false; reason: string };

/** A rotina ocorre neste dia? (sem avaliar condições de execução — isso é do planejador). */
export function occurrenceOn(r: RoutineDefinition, ctx: DayContext, flags: { recovery: boolean }): OccurrenceCheck {
  if (!SCHEDULABLE_STATUSES.has(r.status)) return { occurs: false, reason: `Rotina ${r.status}` };
  const dayStart = ctx.dayIndex * 1440;
  if (r.startAt >= dayStart + 1440) return { occurs: false, reason: 'Ainda não começou' };
  if (r.endAt !== null && r.endAt <= dayStart) return { occurs: false, reason: 'Encerrada' };
  if (!patternMatches(r.recurrence.pattern, ctx.dayIndex, dayIndexOf(r.startAt), ctx)) return { occurs: false, reason: 'Fora da recorrência' };
  const termTime = ctx.academic === 'term' || ctx.academic === 'exams';
  if (r.recurrence.academic === 'term' && !termTime) return { occurs: false, reason: 'Somente no período letivo' };
  if (r.recurrence.academic === 'holiday' && termTime) return { occurs: false, reason: 'Somente nas férias' };
  if (r.recurrence.seasons.length && !r.recurrence.seasons.includes(ctx.season)) return { occurs: false, reason: 'Fora da estação' };
  const variant = variantFor(r, ctx, flags);
  if (variant && !variant.occurs) return { occurs: false, reason: `Variante “${variant.label}”: não ocorre` };
  const base = r.timing.kind === 'fixed' ? r.timing.start : r.timing.preferredStart;
  return {
    occurs: true,
    occurrence: {
      routine: r,
      key: `r:${r.id}@${ctx.dayIndex}`,
      variant,
      start: variant?.start ?? base,
      duration: variant?.durationMinutes ?? r.durationMinutes,
      intensity: variant?.intensity ?? r.intensity,
    },
  };
}

/** Próximas datas de ocorrência (consulta sob demanda, limitada). */
export function nextOccurrences(r: RoutineDefinition, fromDay: number, count: number, ctxFor: (day: number) => DayContext, maxDays = 400): number[] {
  const out: number[] = [];
  const limit = Math.min(count, SchedulingRules.maxOccurrencesPerQuery);
  for (let d = fromDay; d < fromDay + maxDays && out.length < limit; d++) {
    if (occurrenceOn(r, ctxFor(d), { recovery: false }).occurs) out.push(d);
  }
  return out;
}

export const dayIndexOfDate = dayNumber;
