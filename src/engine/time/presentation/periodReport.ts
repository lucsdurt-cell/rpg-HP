/**
 * Relatórios por período (etapa 4, §13, §61–§64): agrupamento do relatório de um avanço (dia,
 * semana, mês, ano) e relatório de desenvolvimento de qualquer intervalo (dia, semana, mês, ano,
 * ano letivo, década ou personalizado).
 *
 * Tudo sai dos resumos de período e das amostras mensais GRAVADOS pelo motor. Nada é estimado:
 * quando o histórico já foi compactado (dias → meses → anos, ou blocos agrupados), o resumo aparece
 * na resolução disponível — inteiro, nunca dividido por estimativa — e isso é informado.
 */
import { ATTRIBUTE_IDS, type AttributeId } from '@/types/creationEnums';
import { ATTRIBUTE_INFO } from '@/data/creation/options';
import { CalendarRules, InterruptionRules } from '@/data/rules/timeRules';
import type { AutomationSettings, Bucket, PeriodReport, PeriodSummary, TimeState } from '@/services/validation/timeSchemas';
import { dateOf, dayNumber, formatShortDate, MAX_WORLD_MINUTE, MONTH_LABEL, weekdayOfDayNumber, type WorldDate } from '../calendar';
import type { TimeSim } from '../advance';
import { attrVector } from '../ledger';
import { BUCKET_LABEL, hoursText } from './labels';
import { pointsText } from './reportView';

const DAY = 1440;

export const GROUP_BY_IDS = ['day', 'week', 'month', 'year'] as const;
export type GroupBy = (typeof GROUP_BY_IDS)[number];
export const GROUP_BY_LABEL: Record<GroupBy, string> = { day: 'Dia', week: 'Semana', month: 'Mês', year: 'Ano' };

/** Agrupamento padrão do relatório conforme a política do avanço (o jogador pode reagrupar). */
export const defaultGroupBy = (policy: AutomationSettings['defaultPolicy']): GroupBy =>
  policy === 'custom' ? InterruptionRules.customReportGranularity : InterruptionRules.policies[policy].reportGranularity;

/* ---------- Limites de calendário ---------- */

const startOfYearMinute = (year: number): number => (year > CalendarRules.maxYear ? MAX_WORLD_MINUTE + 1 : dayNumber({ year, month: 1, day: 1 }) * DAY);
const startOfMonthMinute = (year: number, month: number): number => (month > 12 ? startOfYearMinute(year + 1) : year > CalendarRules.maxYear ? MAX_WORLD_MINUTE + 1 : dayNumber({ year, month, day: 1 }) * DAY);
/** Segunda-feira (número do dia) da semana que contém `dn`. */
const mondayOf = (dn: number): number => dn - ((weekdayOfDayNumber(dn) + 6) % 7);

/** Período de calendário de granularidade `g` que contém o instante `m`. */
function groupPeriod(m: number, g: GroupBy): { start: number; end: number } {
  const dn = Math.floor(m / DAY);
  const d = dateOf(m);
  switch (g) {
    case 'day':
      return { start: dn * DAY, end: (dn + 1) * DAY };
    case 'week': {
      const mon = mondayOf(dn);
      return { start: mon * DAY, end: (mon + 7) * DAY };
    }
    case 'month':
      return { start: startOfMonthMinute(d.year, d.month), end: startOfMonthMinute(d.year, d.month + 1) };
    case 'year':
      return { start: startOfYearMinute(d.year), end: startOfYearMinute(d.year + 1) };
  }
}

function periodLabel(start: number, end: number, g: GroupBy | null): string {
  const a = dateOf(start);
  const b = dateOf(Math.max(start, end - 1));
  if (g === 'day') return formatShortDate(a);
  if (g === 'month') return `${MONTH_LABEL[a.month - 1]} de ${a.year}`;
  if (g === 'year') return String(a.year);
  return `${formatShortDate(a)} – ${formatShortDate(b)}`;
}

/* ---------- Acumulação ---------- */

interface Acc {
  start: number;
  end: number;
  minutes: Partial<Record<Bucket, number>>;
  gains: Partial<Record<AttributeId, number>>;
  routines: Record<string, { done: number; missed: number; rescheduled: number; minutes: number }>;
  events: number;
  exceptions: string[];
  summaries: number;
}

const emptyAcc = (start: number, end: number): Acc => ({ start, end, minutes: {}, gains: {}, routines: {}, events: 0, exceptions: [], summaries: 0 });

function absorb(acc: Acc, s: PeriodSummary): void {
  for (const [k, v] of Object.entries(s.minutesByBucket) as Array<[Bucket, number]>) acc.minutes[k] = (acc.minutes[k] ?? 0) + v;
  for (const [k, v] of Object.entries(s.gainsUnits) as Array<[AttributeId, number]>) acc.gains[k] = (acc.gains[k] ?? 0) + v;
  for (const [id, r] of Object.entries(s.routines)) {
    const row = acc.routines[id] ?? { done: 0, missed: 0, rescheduled: 0, minutes: 0 };
    acc.routines[id] = { done: row.done + r.done, missed: row.missed + r.missed, rescheduled: row.rescheduled + r.rescheduled, minutes: row.minutes + r.minutes };
  }
  acc.events += s.events;
  for (const e of s.exceptions) if (acc.exceptions.length < 10) acc.exceptions.push(e);
  acc.start = Math.min(acc.start, s.start);
  acc.end = Math.max(acc.end, s.end);
  acc.summaries += 1;
}

const sumMinutes = (m: Partial<Record<Bucket, number>>, keys: readonly Bucket[]): number => keys.reduce((s, k) => s + (m[k] ?? 0), 0);
const sumGains = (g: Partial<Record<AttributeId, number>>): number => Object.values(g).reduce((s, v) => s + (v ?? 0), 0);
const sumRoutines = (r: Acc['routines'], k: 'done' | 'missed' | 'rescheduled'): number => Object.values(r).reduce((s, v) => s + v[k], 0);

/** Colunas fixas de horas (§61): estudo (inclui aulas), treino, pesquisa, descanso (inclui sono). */
const HOUR_COLUMNS = { study: ['study', 'class'], training: ['training'], research: ['research'], rest: ['rest', 'sleep'] } as const satisfies Record<string, readonly Bucket[]>;

/* ---------- Relatório de um avanço agrupado ---------- */

export interface BreakdownRowView {
  id: string;
  period: string;
  /** Resumo gravado numa resolução maior que o agrupamento pedido (mês/ano compactado ou bloco agrupado). */
  coarser: boolean;
  /** A linha inclui horas antes do início ou depois do fim do relatório (dias inteiros do histórico). */
  partial: boolean;
  study: string;
  training: string;
  research: string;
  rest: string;
  total: string;
  gains: string;
  /** Valores brutos (minutos e pontos ×10 000) para conferência e gráficos. */
  totalMinutes: number;
  gainsUnits: number;
  done: number;
  missed: number;
  events: number;
  exceptions: string[];
}

export interface BreakdownView {
  groupBy: GroupBy;
  rows: BreakdownRowView[];
  notes: string[];
}

/**
 * Quebra do período de um relatório em linhas de dia/semana/mês/ano a partir dos resumos gravados.
 * Cada resumo entra inteiro na linha do período que o contém; se não couber (resolução maior), vira
 * uma linha própria marcada como "resolução do histórico".
 */
export function reportBreakdown(t: TimeState, r: Pick<PeriodReport, 'start' | 'end'>, groupBy: GroupBy): BreakdownView {
  const inRange = t.summaries.filter((s) => s.end > r.start && s.start < r.end).sort((a, b) => a.start - b.start);
  const groups = new Map<string, { acc: Acc; coarser: boolean; g: GroupBy | null }>();
  for (const s of inRange) {
    const p = groupPeriod(s.start, groupBy);
    const fits = s.end <= p.end;
    const key = fits ? `${groupBy}:${p.start}` : `own:${s.id}`;
    const entry = groups.get(key) ?? { acc: emptyAcc(s.start, s.end), coarser: !fits, g: fits ? groupBy : null };
    absorb(entry.acc, s);
    groups.set(key, entry);
  }
  const rows: BreakdownRowView[] = [...groups.entries()].map(([key, { acc, coarser, g }]) => {
    const p = g ? groupPeriod(acc.start, g) : { start: acc.start, end: acc.end };
    return {
      id: key,
      period: periodLabel(p.start, p.end, g),
      coarser,
      partial: acc.start < r.start || acc.end > r.end,
      study: hoursText(sumMinutes(acc.minutes, HOUR_COLUMNS.study)),
      training: hoursText(sumMinutes(acc.minutes, HOUR_COLUMNS.training)),
      research: hoursText(sumMinutes(acc.minutes, HOUR_COLUMNS.research)),
      rest: hoursText(sumMinutes(acc.minutes, HOUR_COLUMNS.rest)),
      total: hoursText(Object.values(acc.minutes).reduce((x, v) => x + (v ?? 0), 0)),
      gains: pointsText(sumGains(acc.gains), true),
      totalMinutes: Object.values(acc.minutes).reduce((x, v) => x + (v ?? 0), 0),
      gainsUnits: sumGains(acc.gains),
      done: sumRoutines(acc.routines, 'done'),
      missed: sumRoutines(acc.routines, 'missed'),
      events: acc.events,
      exceptions: acc.exceptions.slice(0, 3),
    };
  });
  const notes: string[] = [];
  if (rows.some((x) => x.coarser)) notes.push('Parte do período já foi compactada no histórico (dias antigos viram meses e anos; blocos agrupados ficam inteiros): essas linhas aparecem na resolução disponível, sem divisão estimada.');
  if (rows.some((x) => x.partial)) notes.push('Linhas marcadas como parciais incluem horas do mesmo dia antes do início ou depois do fim deste relatório (o histórico guarda dias inteiros).');
  const lastClosed = inRange.at(-1)?.end ?? r.start;
  if (r.end > lastClosed) notes.push(`O trecho a partir de ${formatShortDate(dateOf(lastClosed))} ainda não tem resumo: o dia em andamento entra no histórico quando termina.`);
  return { groupBy, rows, notes };
}

/* ---------- Relatório de desenvolvimento por período (§62) ---------- */

export const PERIOD_KIND_IDS = ['day', 'week', 'month', 'year', 'school-year', 'decade', 'custom'] as const;
export type PeriodKind = (typeof PERIOD_KIND_IDS)[number];
export const PERIOD_KIND_LABEL: Record<PeriodKind, string> = {
  day: 'Dia', week: 'Semana', month: 'Mês', year: 'Ano', 'school-year': 'Ano letivo (1º/set a 31/ago)', decade: 'Década', custom: 'Intervalo personalizado',
};

export interface PeriodRange {
  from: number;
  to: number;
  label: string;
}

/** Intervalo de calendário [from, to) do período pedido. `until` (inclusive) só no personalizado. */
export function periodRange(kind: PeriodKind, anchor: WorldDate, until?: WorldDate): PeriodRange {
  const dn = dayNumber(anchor);
  switch (kind) {
    case 'day':
      return { from: dn * DAY, to: (dn + 1) * DAY, label: `Dia ${formatShortDate(anchor)}` };
    case 'week': {
      const mon = mondayOf(dn);
      return { from: mon * DAY, to: (mon + 7) * DAY, label: `Semana de ${formatShortDate(dateOf(mon * DAY))} a ${formatShortDate(dateOf((mon + 6) * DAY))}` };
    }
    case 'month':
      return { from: startOfMonthMinute(anchor.year, anchor.month), to: startOfMonthMinute(anchor.year, anchor.month + 1), label: `${MONTH_LABEL[anchor.month - 1]} de ${anchor.year}` };
    case 'year':
      return { from: startOfYearMinute(anchor.year), to: startOfYearMinute(anchor.year + 1), label: `Ano de ${anchor.year}` };
    case 'school-year': {
      const y = anchor.month >= 9 ? anchor.year : anchor.year - 1;
      return { from: startOfMonthMinute(y, 9), to: startOfMonthMinute(y + 1, 9), label: `Ano letivo ${y}–${y + 1}` };
    }
    case 'decade': {
      const d = Math.floor(anchor.year / 10) * 10;
      return { from: startOfYearMinute(Math.max(CalendarRules.minYear, d)), to: startOfYearMinute(d + 10), label: `Década de ${d}` };
    }
    case 'custom': {
      const end = until && dayNumber(until) >= dn ? until : anchor;
      return { from: dn * DAY, to: (dayNumber(end) + 1) * DAY, label: `${formatShortDate(anchor)} a ${formatShortDate(end)}` };
    }
  }
}

export interface DevelopmentReportView {
  title: string;
  /** Situação do período em relação ao relógio da campanha. */
  timing: 'future' | 'ongoing' | 'past';
  hasData: boolean;
  covered: string | null;
  resolution: string | null;
  notes: string[];
  totalHours: string;
  /** `permille` = fração do tempo registrado no período (0–1000), para a barra de distribuição. */
  hours: Array<{ id: Bucket; label: string; minutes: number; text: string; permille: number; share: string }>;
  /** Ganhos registrados nos resumos do período (observados). */
  gains: Array<{ id: AttributeId; label: string; units: number; value: string }>;
  totalGain: string;
  /** Atributos (soma) nas amostras mensais dentro do período; null sem amostras. */
  attributes: {
    startAt: string;
    endAt: string;
    start: string;
    end: string;
    growth: string;
    relative: string;
    rows: Array<{ id: AttributeId; label: string; start: string; end: string; growth: string; relative: string; growthUnits: number }>;
  } | null;
  /** `ratePermille` = cumprimento (0–1000) para a barra; null sem ocorrências decididas. */
  routines: Array<{ id: string; name: string; done: number; missed: number; rescheduled: number; hours: string; rate: string; ratePermille: number | null; basic: boolean }>;
  events: number;
  exceptions: string[];
}

const relativeText = (start: number, end: number): string => {
  if (start <= 0) return end > 0 ? 'novo' : '0%';
  const v = ((end - start) / start) * 100;
  return `${v > 0 ? '+' : v < 0 ? '−' : ''}${Math.abs(v).toLocaleString('pt-BR', { maximumFractionDigits: 2 })}%`;
};

const SCALE_TEXT = { day: 'dias', month: 'meses ou blocos agrupados', year: 'anos' } as const;

/**
 * Desenvolvimento num intervalo: soma SOMENTE os resumos inteiramente dentro do período (resumos
 * que atravessam os limites não são divididos — ficam de fora e isso é informado). Atributos vêm
 * das amostras mensais registradas dentro do período (e do valor atual, se o período inclui agora).
 */
export function developmentReport(t: TimeState, range: PeriodRange, current?: readonly number[]): DevelopmentReportView {
  const now = t.clock.now;
  const timing: DevelopmentReportView['timing'] = range.from >= now ? 'future' : range.to > now ? 'ongoing' : 'past';
  const inside = t.summaries.filter((s) => s.start >= range.from && s.end <= range.to).sort((a, b) => a.start - b.start);
  const straddling = t.summaries.filter((s) => s.end > range.from && s.start < range.to && !(s.start >= range.from && s.end <= range.to));
  const acc = emptyAcc(Number.POSITIVE_INFINITY, Number.NEGATIVE_INFINITY);
  for (const s of inside) absorb(acc, s);

  const notes: string[] = [];
  if (timing === 'future') notes.push('Período futuro: nada aconteceu ainda. Visualizar datas futuras não avança o mundo.');
  if (timing === 'ongoing') notes.push('O período ainda está em andamento: os dados vão até o último dia completo.');
  if (straddling.length > 0)
    notes.push(`${straddling.length.toLocaleString('pt-BR')} resumo(s) do histórico atravessam os limites do período (resolução maior que o pedido) e não foram somados — nenhum valor é dividido por estimativa.`);
  if (t.summaries.length > 0 && (t.summaries[0]?.start ?? 0) > range.from && timing !== 'future') notes.push('O histórico desta campanha começa depois do início do período.');

  // Amostras mensais dentro do período (+ valor atual, que também é observado).
  const pts: Array<{ at: number; v: readonly number[] }> = t.series.filter((p) => p.at >= range.from && p.at <= range.to);
  if (current && now >= range.from && now <= range.to && (pts.at(-1)?.at ?? -1) < now) pts.push({ at: now, v: current });
  const first = pts[0];
  const last = pts.at(-1);
  let attributes: DevelopmentReportView['attributes'] = null;
  if (first && last && last.at > first.at) {
    const total = (v: readonly number[]) => v.reduce((s, x) => s + x, 0);
    attributes = {
      startAt: formatShortDate(dateOf(first.at)),
      endAt: formatShortDate(dateOf(last.at)),
      start: pointsText(total(first.v)),
      end: pointsText(total(last.v)),
      growth: pointsText(total(last.v) - total(first.v), true),
      relative: relativeText(total(first.v), total(last.v)),
      rows: ATTRIBUTE_IDS.map((id, i) => {
        const a = first.v[i] ?? 0;
        const b = last.v[i] ?? 0;
        return { id, label: ATTRIBUTE_INFO[id].label, start: pointsText(a), end: pointsText(b), growth: pointsText(b - a, true), relative: relativeText(a, b), growthUnits: b - a };
      }).sort((x, y) => y.growthUnits - x.growthUnits || x.label.localeCompare(y.label, 'pt-BR')),
    };
  } else if (timing !== 'future') {
    notes.push('Sem duas amostras de atributos no período (as amostras são mensais): use os relatórios de cada avanço para valores exatos.');
  }

  const totalMinutes = Object.values(acc.minutes).reduce((s, v) => s + (v ?? 0), 0);
  const coarsest = inside.reduce<PeriodSummary['scale'] | null>((m, s) => (m === null || ['day', 'month', 'year'].indexOf(s.scale) > ['day', 'month', 'year'].indexOf(m) ? s.scale : m), null);
  return {
    title: range.label,
    timing,
    hasData: inside.length > 0,
    covered: inside.length > 0 ? `${formatShortDate(dateOf(acc.start))} a ${formatShortDate(dateOf(acc.end - 1))} (${inside.length.toLocaleString('pt-BR')} resumo(s))` : null,
    resolution: coarsest ? SCALE_TEXT[coarsest] : null,
    notes,
    totalHours: hoursText(totalMinutes),
    hours: (Object.entries(acc.minutes) as Array<[Bucket, number]>)
      .filter(([, v]) => v > 0)
      .sort((a, b) => b[1] - a[1])
      .map(([id, minutes]) => {
        const permille = totalMinutes > 0 ? Math.round((minutes / totalMinutes) * 1000) : 0;
        return { id, label: BUCKET_LABEL[id], minutes, text: hoursText(minutes), permille, share: `${(permille / 10).toLocaleString('pt-BR', { maximumFractionDigits: 1 })}%` };
      }),
    gains: (Object.entries(acc.gains) as Array<[AttributeId, number]>)
      .filter(([, v]) => v !== 0)
      .sort((a, b) => b[1] - a[1])
      .map(([id, units]) => ({ id, label: ATTRIBUTE_INFO[id].label, units, value: pointsText(units, true) })),
    totalGain: pointsText(sumGains(acc.gains), true),
    attributes,
    routines: Object.entries(acc.routines)
      .map(([id, v]) => {
        const r = t.routines.find((x) => x.id === id);
        const decided = v.done + v.missed;
        return {
          id, name: r?.name ?? `Rotina removida (${id})`, done: v.done, missed: v.missed, rescheduled: v.rescheduled, hours: hoursText(v.minutes),
          rate: decided > 0 ? `${Math.round((v.done / decided) * 100)}%` : '—',
          ratePermille: decided > 0 ? Math.round((v.done / decided) * 1000) : null,
          basic: r?.basic ?? false,
        };
      })
      .sort((a, b) => b.done - a.done || a.name.localeCompare(b.name, 'pt-BR')),
    events: acc.events,
    exceptions: acc.exceptions,
  };
}

/* ---------- Opções dos campos ---------- */

export const GROUP_BY_OPTIONS: ReadonlyArray<{ value: GroupBy; label: string }> = GROUP_BY_IDS.map((value) => ({ value, label: GROUP_BY_LABEL[value] }));
export const PERIOD_KIND_OPTIONS: ReadonlyArray<{ value: PeriodKind; label: string }> = PERIOD_KIND_IDS.map((value) => ({ value, label: PERIOD_KIND_LABEL[value] }));

/** Relatório de desenvolvimento da campanha atual (inclui o valor atual dos atributos quando o período contém o presente). */
export function developmentReportFor(sim: Pick<TimeSim, 'time' | 'char'>, kind: PeriodKind, anchor: WorldDate, until?: WorldDate): DevelopmentReportView {
  return developmentReport(sim.time, periodRange(kind, anchor, until), attrVector(sim.char.mechanics));
}
