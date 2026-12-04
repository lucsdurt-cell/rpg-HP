/**
 * View models da linha temporal (etapa 8 §61–§65). Puros; as páginas só exibem.
 *
 * Visibilidade (§45, §103): a linha do tempo mostra o passado PÚBLICO anterior ao início (a história
 * que qualquer bruxo pode ler) e, depois do início, só o que o protagonista ficou sabendo (notícias,
 * o que viveu, o que fez). Segredos e o futuro nunca aparecem. A comparação com o cânone (§61) é
 * opcional, desligada por padrão e marcada como conteúdo com spoilers.
 */
import { HISTORY_EVENTS } from '@/data/history/events';
import { INITIAL_ALTERATIONS } from '@/data/history/interventions';
import { dateOf } from '@/engine/time/calendar';
import type { Divergence, HistoryRecord, HistoryState } from '@/services/validation/historySchemas';
import type { HPrecision, Scale } from '@/types/history';
import { FINAL_STATUSES } from '@/types/history';
import { ARTIFACT_BY_ID, EVENT_BY_ID, hEarliest, personName, windowStart } from './registry';

const MONTHS = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];

/** Data com a precisão conhecida (nunca um dia exato inventado). */
export function dateLabel(at: number, precision: HPrecision | HistoryRecord['precision']): string {
  const d = dateOf(at);
  switch (precision) {
    case 'day': return `${d.day} de ${MONTHS[d.month - 1]} de ${d.year}`;
    case 'month': return `${MONTHS[d.month - 1]} de ${d.year}`;
    case 'year': return String(d.year);
    case 'approx-year': return `por volta de ${d.year}`;
    case 'decade': return `década de ${Math.floor(d.year / 10) * 10}`;
    case 'century': return `século ${toRoman(Math.floor((d.year - 1) / 100) + 1)}`;
  }
}

function toRoman(n: number): string {
  const map: [number, string][] = [[1000, 'M'], [900, 'CM'], [500, 'D'], [400, 'CD'], [100, 'C'], [90, 'XC'], [50, 'L'], [40, 'XL'], [10, 'X'], [9, 'IX'], [5, 'V'], [4, 'IV'], [1, 'I']];
  let out = '';
  for (const [v, s] of map) while (n >= v) { out += s; n -= v; }
  return out;
}

export const SCALE_LABEL: Record<Scale, string> = {
  individual: 'Individual', interpersonal: 'Entre pessoas', local: 'Local', institutional: 'Institucional', national: 'Nacional', international: 'Internacional', historical: 'Histórica',
};

const KIND_LABEL: Record<HistoryRecord['kind'], string> = {
  event: 'Acontecimento', consequence: 'Consequência', intervention: 'Sua ação', knowledge: 'Descoberta', status: 'Situação', death: 'Morte', artifact: 'Objeto',
  original: 'Acontecimento da campanha', initial: 'Alteração inicial', correction: 'Correção', config: 'Configuração',
};

/** O protagonista pode ver este registro agora? */
export function recordVisible(r: HistoryRecord, now: number): boolean {
  if (r.at > now) return false;
  if (r.known) return true;
  // Passado público anterior à campanha: a história dos livros escolares, sem segredos.
  return r.preCampaign && r.visibility === 'public' && (r.kind === 'event' || r.kind === 'initial');
}

export interface TimelineFilter {
  period: 'all' | 'before' | 'campaign';
  kind: 'all' | 'world' | 'mine';
  scale: 'all' | Scale;
  page: number;
}

export interface TimelineItem {
  id: string;
  at: number;
  date: string;
  title: string;
  text: string;
  kindLabel: string;
  scaleLabel: string;
  mine: boolean;
  preCampaign: boolean;
  divergent: boolean;
  hasCauses: boolean;
}

export const TIMELINE_PAGE_SIZE = 20;

/** Texto público de um registro de acontecimento (o resumo público, quando houver). */
function publicText(r: HistoryRecord): string {
  if (r.kind === 'event' && r.eventId && r.preCampaign) {
    const ev = EVENT_BY_ID.get(r.eventId);
    return ev?.publicSummary || r.text;
  }
  return r.text;
}

export function timelineView(h: HistoryState, now: number, f: TimelineFilter): { items: TimelineItem[]; total: number; pages: number; page: number } {
  const divergent = new Set(h.divergences.map((d) => d.recordId).filter(Boolean) as string[]);
  const all = h.records.filter((r) => {
    if (!recordVisible(r, now)) return false;
    if (f.period === 'before' && !r.preCampaign) return false;
    if (f.period === 'campaign' && r.preCampaign) return false;
    const mine = r.kind === 'intervention' || r.origin === 'player';
    if (f.kind === 'mine' && !mine) return false;
    if (f.kind === 'world' && mine) return false;
    if (f.scale !== 'all' && r.scale !== f.scale) return false;
    return true;
  });
  const sorted = [...all].sort((a, b) => b.at - a.at || b.id.localeCompare(a.id));
  const pages = Math.max(1, Math.ceil(sorted.length / TIMELINE_PAGE_SIZE));
  const page = Math.min(Math.max(1, f.page), pages);
  const items = sorted.slice((page - 1) * TIMELINE_PAGE_SIZE, page * TIMELINE_PAGE_SIZE).map((r) => ({
    id: r.id,
    at: r.at,
    date: dateLabel(r.at, r.precision),
    title: r.title,
    text: publicText(r),
    kindLabel: KIND_LABEL[r.kind],
    scaleLabel: SCALE_LABEL[r.scale],
    mine: r.kind === 'intervention' || r.origin === 'player',
    preCampaign: r.preCampaign,
    divergent: divergent.has(r.id) && r.known,
    hasCauses: r.causes.length > 0,
  }));
  return { items, total: sorted.length, pages, page };
}

/* ---------------- Cadeia causal (§84) ---------------- */

export interface CauseNode { id: string; depth: number; title: string; date: string; known: boolean }

/** Causas de um registro, até `maxDepth` níveis; as que o protagonista não conhece aparecem como desconhecidas. */
export function causeChain(h: HistoryState, recordId: string, now: number, maxDepth = 6): CauseNode[] {
  const byId = new Map(h.records.map((r) => [r.id, r]));
  const out: CauseNode[] = [];
  const seen = new Set<string>([recordId]);
  let frontier = [...(byId.get(recordId)?.causes ?? [])];
  for (let depth = 1; depth <= maxDepth && frontier.length; depth++) {
    const next: string[] = [];
    for (const id of frontier) {
      if (seen.has(id)) continue;
      seen.add(id);
      const r = byId.get(id);
      if (!r) continue;
      const visible = recordVisible(r, now);
      out.push({ id, depth, title: visible ? r.title : 'Uma causa que você desconhece', date: visible ? dateLabel(r.at, r.precision) : '—', known: visible });
      if (visible) next.push(...r.causes);
    }
    frontier = next;
  }
  return out;
}

/* ---------------- Mudanças conhecidas (§63) ---------------- */

const DIVERGENCE_LABEL: Record<Divergence['kind'], string> = {
  altered: 'Aconteceu de outro jeito', prevented: 'Não aconteceu', replaced: 'Foi substituído', postponed: 'Foi adiado', survival: 'Sobreviveu',
  death: 'Morte', ownership: 'Mudou de dono', artifact: 'Objeto', legal: 'Situação legal', original: 'Novo acontecimento', initial: 'Alteração inicial', institution: 'Instituição',
};

export interface ChangeItem { id: string; date: string; label: string; subject: string; campaign: string; canon: string | null }

function subjectName(id: string): string {
  return EVENT_BY_ID.get(id)?.name ?? ARTIFACT_BY_ID.get(id)?.publicName ?? INITIAL_ALTERATIONS.find((a) => a.id === id)?.label ?? personName(id);
}

/**
 * Mudanças em relação aos livros que o PROTAGONISTA pode perceber: as ligadas a registros que ele
 * conhece e as alterações iniciais escolhidas. Com a comparação ligada, mostra também o que os
 * livros diziam (spoiler opcional).
 */
export function changesView(h: HistoryState, now: number): ChangeItem[] {
  const byId = new Map(h.records.map((r) => [r.id, r]));
  return h.divergences
    .filter((d) => d.at <= now && (d.kind === 'initial' || (d.recordId !== null && byId.get(d.recordId)?.known === true && d.visibility !== 'secret')))
    .sort((a, b) => b.at - a.at)
    .map((d) => ({
      id: d.id,
      date: dateLabel(d.at, 'month'),
      label: DIVERGENCE_LABEL[d.kind],
      subject: subjectName(d.subject),
      campaign: d.campaign,
      canon: h.config.compareWithCanon ? d.canon : null,
    }));
}

/* ---------------- Comparação com o cânone (§61, opcional) ---------------- */

const STATUS_LABEL: Record<string, string> = {
  'not-started': 'Ainda não chegou', potential: 'Possível', scheduled: 'Previsto', conditional: 'Depende de condições', preparing: 'Em preparação',
  'in-progress': 'Em andamento', completed: 'Aconteceu', altered: 'Aconteceu de outro jeito', postponed: 'Adiado', prevented: 'Impedido',
  cancelled: 'Cancelado', replaced: 'Substituído', impossible: 'Inviável', unresolved: 'Não aconteceu',
};

export interface ComparisonItem { id: string; name: string; canonDate: string; canon: string; campaign: string; status: string; same: boolean; future: boolean }

/** Livros × campanha, acontecimento por acontecimento. Só com a comparação ligada (contém spoilers). */
export function comparisonView(h: HistoryState, now: number): ComparisonItem[] | null {
  if (!h.config.compareWithCanon) return null;
  return HISTORY_EVENTS.filter((e) => e.continuity === 'books' && e.implementation === 'modeled')
    .sort((a, b) => windowStart(a) - windowStart(b))
    .map((e) => {
      const inst = h.events[e.id];
      const status = inst?.status ?? 'not-started';
      const done = FINAL_STATUSES.includes(status);
      return {
        id: e.id,
        name: e.name,
        canonDate: dateLabel(hEarliest(e.window.earliest), e.window.precision),
        canon: e.publicSummary || e.summary,
        campaign: done ? `${STATUS_LABEL[status]}${inst?.at ? ` (${dateLabel(inst.at, e.window.precision)})` : ''}` : STATUS_LABEL[status] ?? status,
        status,
        same: status === 'completed' && inst?.outcome === 'canon',
        future: windowStart(e) > now,
      };
    });
}

/** Números gerais (sem revelar segredos: só contagens do que é visível). */
export function historySummary(h: HistoryState, now: number) {
  const visible = h.records.filter((r) => recordVisible(r, now));
  return {
    visible: visible.length,
    campaign: visible.filter((r) => !r.preCampaign).length,
    mine: visible.filter((r) => r.kind === 'intervention').length,
    changes: changesView(h, now).length,
    pendingNews: h.news.filter((n) => n.delivered && !n.narrated).length,
  };
}
