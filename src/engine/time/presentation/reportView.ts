/**
 * Relatórios de avanço, linha do tempo pessoal, resumos agregados e séries (etapa 4). Tudo vem
 * de registros REAIS do motor; as contribuições por atividade somam exatamente o ganho de cada
 * atributo. Sono, descanso e revisões aparecem como CONSOLIDAÇÃO (não criam conhecimento novo).
 */
import { ATTRIBUTE_IDS, type AttributeId } from '@/types/creationEnums';
import { ATTRIBUTE_INFO } from '@/data/creation/options';
import { FIXED_SCALE } from '@/data/rules/mechanicsRules';
import type { Relevance } from '@/data/rules/timeRules';
import { findTimeActivity } from '@/data/time/activityCatalog';
import type { Bucket, PeriodReport, ReportDetail, TimeState, TimelineEntry } from '@/services/validation/timeSchemas';
import { dateOf, diffDays, formatMinute, formatShortDate, MONTH_SHORT } from '../calendar';
import { formatDurationMinutes } from '../duration';
import { ADVANCE_STATUS_LABEL, activityLabel, BUCKET_LABEL, hoursText, POLICY_LABEL, PROJECT_STATUS_LABEL, RELEVANCE_LABEL, TIMELINE_CATEGORY_LABEL } from './labels';

/** Pontos com até 3 casas; valores minúsculos não viram "0". */
export function pointsText(units: number, signed = false): string {
  const v = units / FIXED_SCALE;
  if (units !== 0 && Math.abs(v) < 0.001) return `${units > 0 ? (signed ? '+' : '') : '−'}< 0,001`;
  const s = Math.abs(v).toLocaleString('pt-BR', { maximumFractionDigits: 3 });
  return `${v < 0 ? '−' : signed && v > 0 ? '+' : ''}${s}`;
}

export const isConsolidation = (activityId: string): boolean => {
  const k = findTimeActivity(activityId)?.engine.kind;
  return k === 'sleep' || k === 'rest' || k === 'consolidate';
};

export interface ReportListItem {
  id: string;
  label: string;
  status: string;
}

/** Limites do modo "Resumido" (o "Detalhado" mostra tudo o que o relatório guarda). */
export const SUMMARY_LIMITS = { contributions: 3, routines: 8 } as const;

export interface ReportView {
  id: string;
  /** Detalhe efetivo desta visualização e o escolhido no avanço (padrão do relatório). */
  detail: ReportDetail;
  storedDetail: ReportDetail;
  policy: PeriodReport['policy'];
  policyLabel: string;
  /** Itens omitidos no modo resumido (nunca descartados: o modo detalhado mostra). */
  hidden: { contributions: number; routines: number; events: number; missed: number; rescheduled: number; adaptations: number };
  status: PeriodReport['status'];
  statusLabel: string;
  period: string;
  elapsed: string;
  requested: string | null;
  blocks: number;
  batchedWeeks: number;
  hours: Array<{ id: Bucket; label: string; minutes: number; text: string; share: number }>;
  totalHours: string;
  attributes: Array<{
    id: AttributeId;
    label: string;
    start: string;
    end: string;
    delta: string;
    deltaUnits: number;
    contributions: Array<{ activityId: string; label: string; value: string; units: number; consolidation: boolean }>;
  }>;
  routines: Array<{ id: string; name: string; planned: number; done: number; missed: number; rescheduled: number; blocked: number; hours: string }>;
  projects: Array<{ id: string; name: string; hours: string; before: string; after: string }>;
  rank: { before: string; after: string; changed: boolean };
  vitals: { energy: string; fatigue: string };
  knowledgeConsolidated: string;
  events: Array<{ at: string; text: string; relevance: Relevance; relevanceLabel: string }>;
  missed: Array<{ at: string; text: string }>;
  rescheduled: Array<{ at: string; text: string }>;
  adaptations: Array<{ at: string; text: string }>;
  pendingDecisions: number;
}

const advanceStatusOf = (t: TimeState, r: PeriodReport): string => {
  const op = t.advance && t.advance.reportId === r.id ? t.advance : null;
  if (op) return ADVANCE_STATUS_LABEL[op.status];
  return r.status === 'complete' ? 'Concluído' : 'Parcial (interrompido ou cancelado)';
};

export function reportList(t: TimeState): ReportListItem[] {
  return [...t.reports].reverse().map((r) => ({
    id: r.id,
    label: `${formatShortDate(dateOf(r.start))} → ${formatShortDate(dateOf(r.end))} (${formatDurationMinutes(Math.max(0, r.end - r.start))})`,
    status: advanceStatusOf(t, r),
  }));
}

/**
 * Relatório de um avanço. `detail` muda só a apresentação: "summary" mostra as principais origens
 * de cada ganho, as rotinas mais frequentes e os acontecimentos relevantes (com a contagem do que foi
 * omitido); "detailed" mostra tudo. O padrão é o detalhe escolhido no avanço.
 */
export function reportView(src: { time: TimeState }, reportId?: string, detail?: ReportDetail): ReportView | null {
  const t = src.time;
  const r = reportId ? t.reports.find((x) => x.id === reportId) : t.reports.at(-1);
  if (!r) return null;
  const mode = detail ?? r.detail;
  const brief = mode === 'summary';
  const total = Object.values(r.minutesByBucket).reduce((s, v) => s + (v ?? 0), 0);
  const days = diffDays(dateOf(r.start), dateOf(r.end));
  const hidden = { contributions: 0, routines: 0, events: 0, missed: 0, rescheduled: 0, adaptations: 0 };
  const allRoutines = Object.entries(r.routines)
    .map(([id, v]) => ({ id, name: t.routines.find((x) => x.id === id)?.name ?? id, planned: v.planned, done: v.done, missed: v.missed, rescheduled: v.rescheduled, blocked: v.blocked, hours: hoursText(v.minutes) }))
    .sort((a, b) => b.done - a.done || a.name.localeCompare(b.name, 'pt-BR'));
  const routines = brief ? allRoutines.slice(0, SUMMARY_LIMITS.routines) : allRoutines;
  hidden.routines = allRoutines.length - routines.length;
  const allEvents = r.events.map((e) => ({ at: formatMinute(e.at), text: e.text, relevance: e.relevance, relevanceLabel: RELEVANCE_LABEL[e.relevance] }));
  const events = brief ? allEvents.filter((e) => e.relevance === 'relevant' || e.relevance === 'important' || e.relevance === 'critical') : allEvents;
  hidden.events = allEvents.length - events.length;
  const notes = (list: PeriodReport['missed'], key: 'missed' | 'rescheduled' | 'adaptations') => {
    if (brief) {
      hidden[key] = list.length;
      return [];
    }
    return list.map((e) => ({ at: formatMinute(e.at), text: e.text }));
  };
  return {
    id: r.id,
    detail: mode,
    storedDetail: r.detail,
    policy: r.policy,
    policyLabel: POLICY_LABEL[r.policy],
    hidden,
    status: r.status,
    statusLabel: advanceStatusOf(t, r),
    period: `${formatMinute(r.start)} → ${formatMinute(r.end)}`,
    elapsed: `${formatDurationMinutes(Math.max(0, r.end - r.start))}${days >= 2 ? ` (${days.toLocaleString('pt-BR')} dias de calendário)` : ''}`,
    requested: r.requestedEnd !== r.end ? `Destino pedido: ${formatMinute(r.requestedEnd)}` : null,
    blocks: r.blocks,
    batchedWeeks: r.batchedWeeks,
    hours: (Object.entries(r.minutesByBucket) as Array<[Bucket, number]>)
      .filter(([, v]) => v > 0)
      .sort((a, b) => b[1] - a[1])
      .map(([id, minutes]) => ({ id, label: BUCKET_LABEL[id], minutes, text: hoursText(minutes), share: total > 0 ? minutes / total : 0 })),
    totalHours: hoursText(total),
    attributes: ATTRIBUTE_IDS.map((id, i) => {
      const start = r.attrStart[i] ?? 0;
      const end = r.attrEnd[i] ?? 0;
      const all = Object.entries(r.contributions[id] ?? {})
        .filter(([, v]) => v !== 0)
        .sort((a, b) => b[1] - a[1])
        .map(([activityId, units]) => {
          const consolidation = isConsolidation(activityId);
          return { activityId, label: `${activityLabel(activityId)}${consolidation ? ' (consolidação)' : ''}`, value: pointsText(units, true), units, consolidation };
        });
      const contrib = brief ? all.slice(0, SUMMARY_LIMITS.contributions) : all;
      hidden.contributions += all.length - contrib.length;
      return { id, label: ATTRIBUTE_INFO[id].label, start: pointsText(start), end: pointsText(end), delta: pointsText(end - start, true), deltaUnits: end - start, contributions: contrib };
    }),
    routines,
    projects: Object.entries(r.projects).map(([id, v]) => ({
      id, name: t.projects.find((x) => x.id === id)?.name ?? id, hours: hoursText(v.minutes),
      before: PROJECT_STATUS_LABEL[v.statusBefore as keyof typeof PROJECT_STATUS_LABEL] ?? v.statusBefore,
      after: PROJECT_STATUS_LABEL[v.statusAfter as keyof typeof PROJECT_STATUS_LABEL] ?? v.statusAfter,
    })),
    rank: { before: r.rankBefore, after: r.rankAfter, changed: r.rankBefore !== r.rankAfter },
    vitals: {
      energy: `${Math.round(r.vitalsStart.energy)} → ${Math.round(r.vitalsEnd.energy)}`,
      fatigue: `${Math.round(r.vitalsStart.fatigue)} → ${Math.round(r.vitalsEnd.fatigue)}`,
    },
    knowledgeConsolidated: pointsText(r.knowledgeConsolidated),
    events,
    missed: notes(r.missed, 'missed'),
    rescheduled: notes(r.rescheduled, 'rescheduled'),
    adaptations: notes(r.adaptations, 'adaptations'),
    pendingDecisions: r.pendingDecisions.length,
  };
}

/* ---------- Linha do tempo pessoal ---------- */

export interface TimelineRowView {
  id: string;
  at: string;
  until: string | null;
  category: TimelineEntry['category'];
  categoryLabel: string;
  text: string;
  count: number;
  milestone: boolean;
}

export interface TimelineFilter {
  category: TimelineEntry['category'] | 'all';
  milestonesOnly: boolean;
}

export function timelineView(t: TimeState, filter: TimelineFilter, limit = 120): { rows: TimelineRowView[]; total: number; shown: number; categories: Array<{ value: string; label: string }> } {
  const all = t.timeline.filter((e) => (filter.category === 'all' || e.category === filter.category) && (!filter.milestonesOnly || e.milestone));
  const present = [...new Set(t.timeline.map((e) => e.category))];
  return {
    rows: all.slice(-limit).reverse().map((e) => ({
      id: e.id, at: formatMinute(e.at), until: e.until !== null && e.until !== e.at ? formatMinute(e.until) : null, category: e.category,
      categoryLabel: TIMELINE_CATEGORY_LABEL[e.category], text: e.text, count: e.count, milestone: e.milestone,
    })),
    total: all.length,
    shown: Math.min(all.length, limit),
    categories: [{ value: 'all', label: 'Todas as categorias' }, ...present.map((c) => ({ value: c, label: TIMELINE_CATEGORY_LABEL[c] }))],
  };
}

/* ---------- Resumos agregados ---------- */

export interface SummaryRowView {
  id: string;
  scale: 'day' | 'month' | 'year';
  scaleLabel: string;
  period: string;
  hours: Array<{ label: string; text: string }>;
  gains: string;
  events: number;
  exceptions: string[];
}

const SCALE_LABEL = { day: 'Dia', month: 'Mês', year: 'Ano' } as const;

export function summaryRows(t: TimeState, limit = 60): SummaryRowView[] {
  return [...t.summaries].reverse().slice(0, limit).map((s) => {
    const a = dateOf(s.start);
    const b = dateOf(Math.max(s.start, s.end - 1));
    const period = s.scale === 'day' ? formatShortDate(a) : s.scale === 'month' && a.year === b.year && a.month === b.month ? `${MONTH_SHORT[a.month - 1]} ${a.year}` : `${formatShortDate(a)} – ${formatShortDate(b)}`;
    const gainsUnits = Object.values(s.gainsUnits).reduce((x, v) => x + (v ?? 0), 0);
    return {
      id: s.id, scale: s.scale, scaleLabel: SCALE_LABEL[s.scale], period,
      hours: (Object.entries(s.minutesByBucket) as Array<[Bucket, number]>).filter(([, v]) => v > 0).sort((x, y) => y[1] - x[1]).slice(0, 4).map(([k, v]) => ({ label: BUCKET_LABEL[k], text: hoursText(v) })),
      gains: pointsText(gainsUnits, true), events: s.events, exceptions: s.exceptions,
    };
  });
}

/* ---------- Séries (gráficos) ---------- */

export interface SeriesChartView {
  points: Array<{ x: number; y: number; label: string }>;
  title: string;
  yLabel: string;
  sampled: number;
  total: number;
}

/* ---------- Gráficos leves do histórico (§83): sempre a partir de registros reais ---------- */

/** Ordem das categorias de tempo no seletor do gráfico. */
const BUCKET_CHART_ORDER: readonly Bucket[] = ['study', 'training', 'research', 'rest', 'sleep', 'class', 'social', 'work', 'travel', 'meals', 'hygiene', 'other', 'free'];

/** Séries do gráfico do histórico: atributos (amostras mensais), horas por categoria e cumprimento das rotinas. */
export function chartSeriesOptions(t: TimeState): Array<{ value: string; label: string }> {
  const used = new Set<string>();
  for (const s of t.summaries) for (const [b, v] of Object.entries(s.minutesByBucket)) if ((v ?? 0) > 0) used.add(b);
  return [
    { value: 'total', label: 'Soma dos atributos' },
    ...ATTRIBUTE_IDS.map((id) => ({ value: id, label: `Atributo — ${ATTRIBUTE_INFO[id].label}` })),
    ...BUCKET_CHART_ORDER.filter((b) => used.has(b)).map((b) => ({ value: `time:${b}`, label: `Tempo — ${BUCKET_LABEL[b]} (horas por dia)` })),
    { value: 'compliance', label: 'Rotinas — cumprimento (%)' },
  ];
}

const pick = <T,>(all: readonly T[], maxPoints: number): T[] => {
  const step = Math.max(1, Math.ceil(all.length / Math.max(2, maxPoints)));
  return all.filter((_, i) => i % step === 0 || i === all.length - 1);
};

/** Rótulo do eixo conforme a resolução do resumo (dia, mês/bloco ou ano). */
function summaryLabel(s: TimeState['summaries'][number]): string {
  const d = dateOf(s.start);
  if (s.scale === 'year') return String(d.year);
  if (s.scale === 'month' && !s.id.startsWith('b-')) return `${MONTH_SHORT[d.month - 1]} ${d.year}`;
  return formatShortDate(d);
}

/**
 * Horas por dia de uma categoria, por resumo do histórico. Cada ponto é a MÉDIA DIÁRIA do período
 * registrado (dia, mês/bloco ou ano) — resoluções diferentes ficam comparáveis sem inventar divisões.
 */
export function timeChart(t: TimeState, bucket: Bucket, maxPoints = 240): SeriesChartView {
  const all = [...t.summaries].sort((a, b) => a.start - b.start);
  const picked = pick(all, maxPoints);
  const label = BUCKET_LABEL[bucket];
  return {
    points: picked.map((s) => {
      const days = Math.max(1 / 24, (s.end - s.start) / 1440);
      return { x: s.start, y: Math.round(((s.minutesByBucket[bucket] ?? 0) / 60 / days) * 100) / 100, label: summaryLabel(s) };
    }),
    title: `${label}: horas por dia ao longo do tempo`,
    yLabel: `${label} (horas por dia; média de cada resumo do histórico — dias recentes, meses, blocos ou anos)`,
    sampled: picked.length,
    total: all.length,
  };
}

/**
 * Cumprimento das rotinas (sem necessidades básicas) por resumo: realizadas ÷ (realizadas + perdidas).
 * Resumos sem nenhuma ocorrência decidida ficam fora do gráfico.
 */
export function complianceChart(t: TimeState, maxPoints = 240): SeriesChartView {
  const basic = new Set(t.routines.filter((r) => r.basic).map((r) => r.id));
  const all = [...t.summaries]
    .sort((a, b) => a.start - b.start)
    .map((s) => {
      let done = 0;
      let missed = 0;
      for (const [id, v] of Object.entries(s.routines)) {
        if (basic.has(id)) continue;
        done += v.done;
        missed += v.missed;
      }
      return { s, done, missed };
    })
    .filter((x) => x.done + x.missed > 0);
  const picked = pick(all, maxPoints);
  return {
    points: picked.map(({ s, done, missed }) => ({ x: s.start, y: Math.round((done / (done + missed)) * 1000) / 10, label: summaryLabel(s) })),
    title: 'Cumprimento das rotinas ao longo do tempo',
    yLabel: 'Cumprimento das rotinas (%; realizadas ÷ realizadas + perdidas, sem as necessidades básicas)',
    sampled: picked.length,
    total: all.length,
  };
}

/** Gráfico escolhido no seletor do histórico. */
export function historyChart(t: TimeState, series: string, maxPoints = 240): SeriesChartView & { unit: 'points' | 'hours' | 'percent' } {
  if (series === 'compliance') return { ...complianceChart(t, maxPoints), unit: 'percent' };
  if (series.startsWith('time:')) return { ...timeChart(t, series.slice(5) as Bucket, maxPoints), unit: 'hours' };
  return { ...seriesChart(t, (ATTRIBUTE_IDS as readonly string[]).includes(series) ? (series as AttributeId) : 'total', maxPoints), unit: 'points' };
}

/** Série mensal de um atributo (ou da soma) em pontos; `maxPoints` reduz no modo econômico. */
export function seriesChart(t: TimeState, attribute: AttributeId | 'total', maxPoints = 240): SeriesChartView {
  const idx = attribute === 'total' ? -1 : ATTRIBUTE_IDS.indexOf(attribute);
  const all = t.series;
  const step = Math.max(1, Math.ceil(all.length / Math.max(2, maxPoints)));
  const picked = all.filter((_, i) => i % step === 0 || i === all.length - 1);
  const label = attribute === 'total' ? 'Soma dos atributos' : ATTRIBUTE_INFO[attribute].label;
  return {
    points: picked.map((p) => {
      const units = idx < 0 ? p.v.reduce((s, v) => s + v, 0) : (p.v[idx] ?? 0);
      const d = dateOf(p.at);
      return { x: p.at, y: Math.round((units / FIXED_SCALE) * 100) / 100, label: `${MONTH_SHORT[d.month - 1]} ${d.year}` };
    }),
    title: `${label} ao longo do tempo`,
    yLabel: `${label} (pontos, amostra mensal)`,
    sampled: picked.length,
    total: all.length,
  };
}
