/**
 * Contabilidade do tempo (etapa 4): estatísticas de rotinas, esforço em projetos, objetivos,
 * relatórios, resumos agregados (dia → mês → ano), linha do tempo compacta e séries mensais.
 * Tudo a partir de dados REAIS produzidos pelo motor (nunca valores inventados).
 */
import { ATTRIBUTE_IDS, type AttributeId } from '@/types/creationEnums';
import { AggregationRules, ProjectRules, RoutineRules } from '@/data/rules/timeRules';
import { findTimeActivity } from '@/data/time/activityCatalog';
import { FIXED_SCALE } from '@/data/rules/mechanicsRules';
import type { CharacterMechanics } from '@/services/validation/mechanicsSchemas';
import type {
  Bucket,
  DayLog,
  PeriodReport,
  PeriodSummary,
  PlannedSegment,
  ProjectDefinition,
  RoutineDefinition,
  TimeState,
  TimelineEntry,
} from '@/services/validation/timeSchemas';
import type { Relevance } from '@/data/rules/timeRules';
import { dateOf, minuteOfDate } from './calendar';

export const attrVector = (m: CharacterMechanics): number[] => ATTRIBUTE_IDS.map((a) => Math.max(0, m.attributes[a].units));

export const emptyDayLog = (day: number, coveredFrom: number): DayLog => ({ day, coveredFrom, executed: [], sleepMinutes: 0, meals: 0, minutesByBucket: {}, gainsUnits: {}, events: 0 });

export function newReport(
  id: string,
  advanceId: string | null,
  start: number,
  requestedEnd: number,
  m: CharacterMechanics,
  rank: string,
  vitals: { energy: number; fatigue: number },
  presentation: Pick<PeriodReport, 'policy' | 'detail'>,
): PeriodReport {
  const v = attrVector(m);
  return {
    id, advanceId, start, end: start, requestedEnd, status: 'partial', attrStart: v, attrEnd: v, contributions: {}, minutesByBucket: {}, routines: {}, projects: {},
    rankBefore: rank, rankAfter: rank, vitalsStart: vitals, vitalsEnd: vitals, knowledgeConsolidated: 0, events: [], missed: [], rescheduled: [], adaptations: [],
    pendingDecisions: [], blocks: 0, batchedWeeks: 0, policy: presentation.policy, detail: presentation.detail,
  };
}

const push = <T,>(list: readonly T[], item: T, max: number): T[] => (list.length >= max ? [...list.slice(1), item] : [...list, item]);

export function reportNote(r: PeriodReport, field: 'missed' | 'rescheduled' | 'adaptations', at: number, text: string): PeriodReport {
  return { ...r, [field]: push(r[field], { at, text: text.slice(0, 160) }, 60) };
}

export function reportEvent(r: PeriodReport, at: number, text: string, relevance: Relevance): PeriodReport {
  return { ...r, events: push(r.events, { at, text: text.slice(0, 200), relevance }, 80) };
}

export const addBuckets = (a: Partial<Record<Bucket, number>>, b: Partial<Record<Bucket, number>>, k = 1): Partial<Record<Bucket, number>> => {
  const out = { ...a };
  for (const [key, v] of Object.entries(b) as Array<[Bucket, number]>) out[key] = (out[key] ?? 0) + Math.round(v * k);
  return out;
};

export const addGains = (a: Partial<Record<AttributeId, number>>, b: Partial<Record<AttributeId, number>>, k = 1): Partial<Record<AttributeId, number>> => {
  const out = { ...a };
  for (const [key, v] of Object.entries(b) as Array<[AttributeId, number]>) out[key] = (out[key] ?? 0) + Math.round(v * k);
  return out;
};

/** Contribuições por atividade (ganhos reais do motor). */
export function addContributions(r: PeriodReport, activityId: string, gains: Partial<Record<AttributeId, number>>, k = 1): PeriodReport {
  if (!Object.keys(gains).length) return r;
  const contributions = { ...r.contributions };
  for (const [a, g] of Object.entries(gains) as Array<[AttributeId, number]>) {
    const row = { ...(contributions[a] ?? {}) };
    row[activityId] = (row[activityId] ?? 0) + Math.round(g * k);
    contributions[a] = row;
  }
  return { ...r, contributions };
}

type RoutineRow = PeriodReport['routines'][string];
const emptyRow = (): RoutineRow => ({ planned: 0, done: 0, missed: 0, rescheduled: 0, blocked: 0, minutes: 0 });
export function reportRoutine(r: PeriodReport, id: string, patch: Partial<RoutineRow>): PeriodReport {
  const row = { ...(r.routines[id] ?? emptyRow()) };
  for (const [k, v] of Object.entries(patch) as Array<[keyof RoutineRow, number]>) row[k] += v;
  return { ...r, routines: { ...r.routines, [id]: row } };
}

/* ---------- Rotinas ---------- */

/** Acrescenta uma linha ao histórico resumido da rotina (mudanças de estado, objetivos, edições). */
export function routineNote(r: RoutineDefinition, at: number, text: string): RoutineDefinition {
  return { ...r, notes: [...r.notes, { at, text: text.slice(0, 200) }].slice(-RoutineRules.maxNotes) };
}

export function bumpRoutine(r: RoutineDefinition, patch: Partial<Pick<RoutineDefinition['stats'], 'planned' | 'done' | 'missed' | 'rescheduled' | 'blocked' | 'minutes'>>, at: number, result: string): RoutineDefinition {
  const stats = { ...r.stats };
  for (const [k, v] of Object.entries(patch) as Array<[keyof typeof patch, number]>) stats[k] = Math.max(0, stats[k] + v);
  return { ...r, stats: { ...stats, lastAt: at, lastResult: result.slice(0, 160) } };
}

/* ---------- Projetos ---------- */

/** Investe minutos no primeiro estágio pendente; conclui estágios somente quando há exigência explícita. */
export function investProject(p: ProjectDefinition, minutes: number, at: number): { project: ProjectDefinition; stagesDone: string[]; completed: boolean } {
  if (minutes <= 0 || p.status !== 'active') return { project: p, stagesDone: [], completed: false };
  let left = minutes;
  const stagesDone: string[] = [];
  const stages = p.stages.map((s) => ({ ...s }));
  for (const s of stages) {
    if (s.done || left <= 0) continue;
    if (s.requiredMinutes === null) {
      // Sem exigência mensurável: registra o tempo, mas nunca conclui automaticamente.
      s.investedMinutes += left;
      left = 0;
      break;
    }
    const need = Math.max(0, s.requiredMinutes - s.investedMinutes);
    const use = Math.min(need, left);
    s.investedMinutes += use;
    left -= use;
    if (s.investedMinutes >= s.requiredMinutes) {
      s.done = true;
      stagesDone.push(s.label);
    }
  }
  const completed = stages.length > 0 && stages.every((s) => s.done);
  const history = stagesDone.length ? [...p.history, ...stagesDone.map((l) => ({ at, text: `Estágio concluído: ${l}`.slice(0, 200) }))].slice(-30) : p.history;
  return {
    project: { ...p, stages, investedMinutes: p.investedMinutes + minutes, status: completed ? 'completed' : p.status, statusReason: completed ? 'Todos os estágios concluídos' : p.statusReason, history },
    stagesDone, completed,
  };
}

/** Motivo de bloqueio de um projeto (dependências, conhecimento, recursos) ou null. */
export function projectBlocker(p: ProjectDefinition, all: readonly ProjectDefinition[], knowledge: (area: string) => number, resources: ReadonlySet<string>): string | null {
  for (const d of p.dependencies) {
    const dep = all.find((x) => x.id === d);
    if (!dep || dep.status !== 'completed') return `Depende de “${dep?.name ?? d}”`;
  }
  for (const k of p.requiredKnowledge) if (knowledge(k.area) < k.minLevel) return `Conhecimento insuficiente em ${k.area}`;
  for (const r of p.resources) if (!resources.has(r)) return `Recurso indisponível: ${r}`;
  return null;
}

/** Divide o esforço de um segmento entre projetos ativos compatíveis (nunca duplica). */
export function splitProjectMinutes(seg: PlannedSegment, projects: readonly ProjectDefinition[]): Array<[string, number]> {
  const def = findTimeActivity(seg.activityId);
  if (!def?.development) return [];
  const minutes = Math.round((seg.end - seg.start) * seg.productivity);
  const targets = seg.projectIds.filter((id) => projects.some((p) => p.id === id && p.status === 'active'));
  if (!targets.length || minutes < ProjectRules.minUsefulMinutes) return [];
  const each = Math.floor(minutes / targets.length);
  return targets.map((id, i) => [id, i === 0 ? minutes - each * (targets.length - 1) : each]);
}

/* ---------- Linha do tempo ---------- */

export function pushTimeline(t: TimeState, entry: Omit<TimelineEntry, 'id' | 'count' | 'until'> & { until?: number | null }): TimeState {
  const list = [...t.timeline];
  const last = list[list.length - 1];
  if (last && !entry.milestone && !last.milestone && last.category === entry.category && last.text === entry.text) {
    list[list.length - 1] = { ...last, count: last.count + 1, until: entry.until ?? entry.at };
  } else {
    list.push({ id: `tl-${t.seq + 1}-${list.length}`, at: entry.at, until: entry.until ?? null, category: entry.category, text: entry.text.slice(0, 240), count: 1, milestone: entry.milestone });
  }
  while (list.length > AggregationRules.maxTimelineEntries) {
    const idx = list.findIndex((e) => !e.milestone);
    list.splice(idx >= 0 ? idx : 0, 1);
  }
  return { ...t, timeline: list, seq: t.seq + 1 };
}

/* ---------- Resumos agregados ---------- */

const monthKey = (m: number) => {
  const d = dateOf(m);
  return d.year * 12 + d.month - 1;
};

function merge(scale: PeriodSummary['scale'], list: readonly PeriodSummary[], id: string): PeriodSummary {
  const first = list[0];
  const last = list[list.length - 1];
  if (!first || !last) throw new Error('Resumo vazio');
  let minutesByBucket: PeriodSummary['minutesByBucket'] = {};
  let gainsUnits: PeriodSummary['gainsUnits'] = {};
  const routines: PeriodSummary['routines'] = {};
  let events = 0;
  const exceptions: string[] = [];
  for (const s of list) {
    minutesByBucket = addBuckets(minutesByBucket, s.minutesByBucket);
    gainsUnits = addGains(gainsUnits, s.gainsUnits);
    for (const [k, v] of Object.entries(s.routines)) {
      const r = routines[k] ?? { done: 0, missed: 0, rescheduled: 0, minutes: 0 };
      routines[k] = { done: r.done + v.done, missed: r.missed + v.missed, rescheduled: r.rescheduled + v.rescheduled, minutes: r.minutes + v.minutes };
    }
    events += s.events;
    for (const e of s.exceptions) if (exceptions.length < 10) exceptions.push(e);
  }
  return { id, scale, start: first.start, end: last.end, minutesByBucket, gainsUnits, routines, events, exceptions };
}

/** Acrescenta um resumo e compacta: dias antigos → meses; meses antigos → anos. */
export function addSummary(t: TimeState, s: PeriodSummary): TimeState {
  let list = [...t.summaries, s];
  const days = list.filter((x) => x.scale === 'day');
  if (days.length > 62) {
    const firstDay = days[0];
    if (firstDay) {
      const key = monthKey(firstDay.start);
      const group = days.filter((x) => monthKey(x.start) === key);
      const merged = merge('month', group, `m-${key}-${firstDay.start}`);
      list = [...list.filter((x) => !group.includes(x)), merged].sort((a, b) => a.start - b.start);
    }
  }
  const months = list.filter((x) => x.scale === 'month');
  if (months.length > 120) {
    const firstMonth = months[0];
    if (firstMonth) {
      const year = dateOf(firstMonth.start).year;
      const group = months.filter((x) => dateOf(x.start).year === year);
      const merged = merge('year', group, `y-${year}-${firstMonth.start}`);
      list = [...list.filter((x) => !group.includes(x)), merged].sort((a, b) => a.start - b.start);
    }
  }
  while (list.length > AggregationRules.maxPeriodSummaries) {
    // Anos mais antigos se fundem dois a dois (nunca se perde o total).
    const years = list.filter((x) => x.scale === 'year');
    const [a, b] = years;
    if (!a || !b) {
      list.shift();
      continue;
    }
    const merged = merge('year', [a, b], `y-${a.id}`.slice(0, 96));
    list = [...list.filter((x) => x !== a && x !== b), merged].sort((x, y) => x.start - y.start);
  }
  return { ...t, summaries: list };
}

/** Amostra mensal de atributos (gráficos); acima do limite, mantém um ponto a cada dois nos antigos. */
export function pushSeries(t: TimeState, at: number, m: CharacterMechanics): TimeState {
  let list = [...t.series, { at, v: attrVector(m) }];
  if (list.length > AggregationRules.maxSeriesPoints) {
    const head = list.slice(0, list.length - 240).filter((_, i) => i % 2 === 0);
    list = [...head, ...list.slice(-240)];
  }
  return { ...t, series: list };
}

/** Primeiro instante do mês seguinte (para amostragem mensal). */
export function nextMonthStart(m: number): number {
  const d = dateOf(m);
  return minuteOfDate(d.month === 12 ? { year: d.year + 1, month: 1, day: 1 } : { year: d.year, month: d.month + 1, day: 1 });
}

export const unitsToPoints = (u: number) => u / FIXED_SCALE;
