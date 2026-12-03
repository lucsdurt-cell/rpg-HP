/**
 * Consultas e escrita da memória (§41–§98) sobre IndexedDB. Sempre por índice e paginado:
 * nada carrega a campanha inteira. A visibilidade é aplicada antes de devolver qualquer coisa —
 * inclusive trechos de pesquisa e resumos.
 */
import { PageSizes } from '@/data/rules/memoryRules';
import { buildContext, type ContextBundle, type ContextRequest, type ContextState } from '@/engine/memory/context';
import { executeMemoryCommand, type MemoryCommandResult, type MemorySource } from '@/engine/memory/commands';
import { normalizeText, queryTokens, snippet } from '@/engine/memory/normalize';
import { stripIndex } from '@/engine/memory/records';
import { summarizePeriod } from '@/engine/memory/summaries';
import { accessOf, searchableText, visibleView, type Viewer, type VisibleEntry } from '@/engine/memory/visibility';
import { IMPORTANCE_RANK, type EntryKind, type Importance, type MemoryEntry, type SummaryLevel } from '@/services/validation/memorySchemas';
import { ATTRIBUTE_IDS } from '@/types/creationEnums';
import { ATTRIBUTE_INFO } from '@/data/creation/options';
import { campaignTopBar } from '@/engine/creation/campaignView';
import { engineCharacterFromCampaign } from '@/engine/mechanics/factory';
import { wholeValues } from '@/engine/mechanics/attributes';
import type { CampaignRecord } from '@/services/validation/creationSchemas';
import { PersistenceError, type EntryRow, type WwDatabase } from './db';
import { getState, recordEntries, updateEntry } from './campaignDb';
import { dateOf, fromWorldMinute } from '@/engine/time/calendar';

/* ---------------- Comandos ---------------- */

export async function runMemoryCommand(db: WwDatabase, campaignId: string, command: unknown, source: MemorySource): Promise<MemoryCommandResult & { entries?: MemoryEntry[] }> {
  const state = await getState(db, campaignId);
  if (!state) return { ok: false, code: 'not-found', message: 'Campanha não encontrada.' };
  const targetId = (command as { id?: unknown } | null)?.id;
  const existingRow = typeof targetId === 'string' ? await db.entries.get([campaignId, targetId]) : undefined;
  // Evidências de resolução precisam existir nesta campanha (não se cumpre promessa com registro inventado).
  const evidence = (command as { type?: unknown; evidence?: unknown } | null)?.type === 'resolve-promise' ? (command as { evidence?: { kind?: string; id?: unknown }[] }).evidence : undefined;
  if (Array.isArray(evidence)) {
    for (const ev of evidence) {
      if (typeof ev?.id !== 'string') continue;
      const isEntry = !['project', 'routine', 'appointment', 'time-event', 'report', 'character', 'location', 'checkpoint'].includes(String(ev.kind));
      if (isEntry && !(await db.entries.get([campaignId, ev.id]))) return { ok: false, code: 'missing-evidence', message: `A evidência "${ev.id}" não existe nos registros desta campanha.` };
    }
  }
  const res = executeMemoryCommand(command, { campaignId, protagonistId: state.protagonistId, now: state.state.time.clock.now, existing: existingRow ? stripIndex(existingRow) : null }, source);
  if (!res.ok) return res;
  // Idempotência: o id deriva do operationId — repetir o mesmo comando não duplica.
  const dupes = await db.entries.bulkGet(res.create.map((c) => [campaignId, c.id] as [string, string]));
  const fresh = res.create.filter((_, i) => !dupes[i]);
  // Grava os registros novos; as alterações vão junto só quando não há atualização (senão seguem com ela).
  const needsRecord = fresh.length > 0 || (!res.update && res.changes.length > 0);
  const written = needsRecord ? await recordEntries(db, campaignId, fresh, res.update ? [] : res.changes) : [];
  if (res.update) {
    const upd = res.update;
    const [first, ...rest] = res.changes;
    const saved = await updateEntry(db, campaignId, upd.id, () => upd, first);
    if (rest.length) await recordEntries(db, campaignId, [], rest);
    return { ...res, entries: [...written, saved] };
  }
  return { ...res, entries: written };
}

/* ---------------- Consultas ---------------- */

export interface EntryFilter {
  kinds?: EntryKind[];
  from?: number | null;
  to?: number | null;
  entity?: string;
  tag?: string;
  text?: string;
  minImportance?: Importance;
  pinned?: boolean;
  /** Estados por tipo (ex.: promessas ativas, projetos abandonados via fatos). */
  states?: string[];
  location?: string;
  sort?: 'recent' | 'oldest' | 'importance' | 'relevance';
  offset?: number;
  limit?: number;
}

export interface EntryPage {
  items: (VisibleEntry & { snippet: string; score: number })[];
  total: number;
  hasMore: boolean;
  /** Registros que existem mas não são visíveis a este observador (só a contagem, sem conteúdo). */
  hidden: number;
}

const stateOf = (e: MemoryEntry): string => {
  const d = e.data;
  return 'state' in d ? String(d.state) : '';
};

/** Escolhe o índice mais seletivo e devolve as linhas candidatas desta campanha. */
async function candidates(db: WwDatabase, campaignId: string, f: EntryFilter): Promise<EntryRow[]> {
  const p = `${campaignId}|`;
  const tokens = f.text ? queryTokens(f.text) : [];
  if (tokens.length > 0) {
    // Primeiro token por prefixo; os demais são verificados em memória (AND).
    const longest = [...tokens].sort((a, b) => b.length - a.length)[0]!;
    // Chaves primárias + deduplicação + bulkGet: `distinct()` em índice multiEntry é muito mais lento (medido, etapa 5).
    const keys = await db.entries.where('_terms').startsWith(p + longest).primaryKeys();
    const seen = new Set<string>();
    const unique = keys.filter((k) => {
      const id = String(k[1]);
      if (seen.has(id)) return false;
      seen.add(id);
      return true;
    });
    return (await db.entries.bulkGet(unique)).filter((r): r is EntryRow => !!r);
  }
  if (f.entity) return db.entries.where('_ents').equals(p + f.entity).toArray();
  if (f.tag) return db.entries.where('_tags').equals(p + normalizeText(f.tag)).toArray();
  const lo = f.from ?? -1;
  const hi = f.to ?? Number.MAX_SAFE_INTEGER;
  if (f.kinds && f.kinds.length === 1) {
    if (f.from == null && f.to == null) return db.entries.where('[campaignId+kind]').equals([campaignId, f.kinds[0]!]).toArray();
    return db.entries.where('[campaignId+kind+at]').between([campaignId, f.kinds[0]!, lo], [campaignId, f.kinds[0]!, hi], true, true).toArray();
  }
  if (f.from != null || f.to != null) return db.entries.where('[campaignId+at]').between([campaignId, lo], [campaignId, hi], true, true).toArray();
  return db.entries.where('campaignId').equals(campaignId).toArray();
}

export async function queryEntries(db: WwDatabase, campaignId: string, viewer: Viewer, f: EntryFilter): Promise<EntryPage> {
  const rows = await candidates(db, campaignId, f);
  const tokens = f.text ? queryTokens(f.text) : [];
  const out: (VisibleEntry & { snippet: string; score: number })[] = [];
  let hidden = 0;
  for (const row of rows) {
    if (row.campaignId !== campaignId) continue;
    const e = stripIndex(row);
    if (f.kinds && !f.kinds.includes(e.kind)) continue;
    if (f.from != null && (e.at === null || e.at < f.from)) continue;
    if (f.to != null && (e.at === null || e.at > f.to)) continue;
    if (f.entity && !row._ents.includes(`${campaignId}|${f.entity}`)) continue;
    if (f.tag && !row._tags.includes(`${campaignId}|${normalizeText(f.tag)}`)) continue;
    if (f.minImportance && IMPORTANCE_RANK[e.importance] < IMPORTANCE_RANK[f.minImportance]) continue;
    if (f.pinned !== undefined && e.pinned !== f.pinned) continue;
    if (f.states && !f.states.includes(stateOf(e))) continue;
    if (f.location && normalizeText(e.location) !== normalizeText(f.location)) continue;
    const view = visibleView(e, viewer);
    if (!view) {
      hidden += 1;
      continue;
    }
    let score = 0;
    if (tokens.length) {
      // A correspondência é refeita sobre o texto AUTORIZADO: um segredo nunca casa por palavra-chave.
      const terms = new Set(normalizeText(searchableText(e, view.access)).split(/[^a-z0-9]+/));
      const hits = tokens.filter((tk) => [...terms].some((x) => x.startsWith(tk)));
      if (hits.length < tokens.length) {
        if (view.access === 'partial') hidden += 1;
        continue;
      }
      score = hits.length * 10 + IMPORTANCE_RANK[e.importance] * 3 + (normalizeText(view.title).includes(tokens[0]!) ? 8 : 0);
    }
    out.push({ ...view, snippet: view.access !== 'full' ? '' : view.text ? snippet(view.text, tokens) : tokens.length ? snippet(searchableText(e, 'full'), tokens) : '', score });
  }
  const sort = f.sort ?? (tokens.length ? 'relevance' : 'recent');
  out.sort((a, b) =>
    sort === 'oldest' ? (a.entry.at ?? 0) - (b.entry.at ?? 0)
    : sort === 'importance' ? IMPORTANCE_RANK[b.entry.importance] - IMPORTANCE_RANK[a.entry.importance] || (b.entry.at ?? 0) - (a.entry.at ?? 0)
    : sort === 'relevance' ? b.score - a.score || (b.entry.at ?? 0) - (a.entry.at ?? 0)
    : (b.entry.at ?? 0) - (a.entry.at ?? 0) || b.entry.seq - a.entry.seq,
  );
  const offset = f.offset ?? 0;
  const limit = f.limit ?? PageSizes.search;
  return { items: out.slice(offset, offset + limit), total: out.length, hasMore: offset + limit < out.length, hidden };
}

export async function getEntry(db: WwDatabase, campaignId: string, id: string, viewer: Viewer): Promise<VisibleEntry | null> {
  const row = await db.entries.get([campaignId, id]);
  return row ? visibleView(stripIndex(row), viewer) : null;
}

/** Registros que referenciam um registro (navegação contextual §108). */
export async function backlinks(db: WwDatabase, campaignId: string, id: string, viewer: Viewer, limit = 30): Promise<VisibleEntry[]> {
  const out: VisibleEntry[] = [];
  await db.entries.where('campaignId').equals(campaignId).until(() => out.length >= limit).each((row) => {
    if (row.refs.some((r) => r.id === id)) {
      const v = visibleView(stripIndex(row), viewer);
      if (v) out.push(v);
    }
  });
  return out;
}

export async function getChapterBody(db: WwDatabase, campaignId: string, id: string) {
  return db.bodies.get([campaignId, id]);
}

/** Histórico de alterações de um registro/projeto/rotina (§96). */
export async function changesOf(db: WwDatabase, campaignId: string, targetId: string) {
  const list = await db.changes.where('[campaignId+targetId]').equals([campaignId, targetId]).toArray();
  return list.sort((a, b) => a.seq - b.seq);
}

/* ---------------- Linha do tempo (§98) ---------------- */

export const TIMELINE_KINDS: EntryKind[] = ['event', 'decision', 'promise', 'chapter', 'achievement', 'consequence', 'relationship-event'];
export type TimelineGroup = 'day' | 'month' | 'year' | 'decade' | 'arc';

export interface TimelineGroupView {
  key: string;
  label: string;
  items: VisibleEntry[];
}

const MONTHS = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];

export function groupLabel(at: number, g: TimelineGroup): { key: string; label: string } {
  const d = dateOf(at);
  switch (g) {
    case 'day':
      return { key: `${d.year}-${d.month}-${d.day}`, label: `${d.day} de ${MONTHS[d.month - 1]} de ${d.year}` };
    case 'month':
      return { key: `${d.year}-${d.month}`, label: `${MONTHS[d.month - 1]} de ${d.year}` };
    case 'decade': {
      const dec = Math.floor(d.year / 10) * 10;
      return { key: String(dec), label: `Década de ${dec}` };
    }
    default:
      return { key: String(d.year), label: `Ano de ${d.year}` };
  }
}

export async function timelinePage(db: WwDatabase, campaignId: string, viewer: Viewer, group: TimelineGroup, opts: { kinds?: EntryKind[]; before?: number | null; limit?: number; minImportance?: Importance }) {
  const limit = opts.limit ?? PageSizes.timeline;
  const kinds = new Set(opts.kinds ?? TIMELINE_KINDS);
  const items: VisibleEntry[] = [];
  let nextBefore: number | null = null;
  const hi = opts.before ?? Number.MAX_SAFE_INTEGER;
  // Percorre o índice de data em ordem decrescente e para ao encher a página (nunca tudo).
  await db.entries
    .where('[campaignId+at]')
    .between([campaignId, -1], [campaignId, hi], true, false)
    .reverse()
    .until(() => items.length >= limit)
    .each((row) => {
      if (!kinds.has(row.kind)) return;
      if (opts.minImportance && IMPORTANCE_RANK[row.importance] < IMPORTANCE_RANK[opts.minImportance]) return;
      const v = visibleView(stripIndex(row), viewer);
      if (v) {
        items.push(v);
        nextBefore = row.at;
      }
    });
  let groups: TimelineGroupView[];
  if (group === 'arc') {
    const arcs = await db.entries.where('[campaignId+kind]').equals([campaignId, 'arc']).toArray();
    const byChapter = new Map<string, { id: string; title: string }>();
    for (const a of arcs) if (a.data.kind === 'arc') for (const ch of a.data.chapterIds) byChapter.set(ch, { id: a.id, title: a.title });
    const map = new Map<string, TimelineGroupView>();
    for (const it of items) {
      const arc = it.entry.kind === 'chapter' ? byChapter.get(it.entry.id) : undefined;
      const key = arc?.id ?? 'sem-arco';
      const gview = map.get(key) ?? { key, label: arc?.title ?? 'Sem saga definida', items: [] };
      gview.items.push(it);
      map.set(key, gview);
    }
    groups = [...map.values()];
  } else {
    const map = new Map<string, TimelineGroupView>();
    for (const it of items) {
      const { key, label } = groupLabel(it.entry.at ?? 0, group);
      const gview = map.get(key) ?? { key, label, items: [] };
      gview.items.push(it);
      map.set(key, gview);
    }
    groups = [...map.values()];
  }
  return { groups, nextBefore: items.length >= limit ? nextBefore : null, count: items.length };
}

/* ---------------- Resumos (§76–§77) ---------------- */

const LOWER: Partial<Record<SummaryLevel, SummaryLevel>> = { week: 'day', month: 'week', year: 'month', 'school-year': 'month', decade: 'year', era: 'decade', life: 'decade' };

export async function summarizeAndStore(db: WwDatabase, campaignId: string, level: SummaryLevel, start: number, end: number, label: string, viewer: Viewer): Promise<MemoryEntry> {
  if (end <= start) throw new PersistenceError('invalid', 'O período precisa terminar depois de começar.');
  const state = await getState(db, campaignId);
  if (!state) throw new PersistenceError('not-found', 'Campanha não encontrada.');
  const entries = (await db.entries.where('[campaignId+at]').between([campaignId, start], [campaignId, end], true, false).toArray()).map(stripIndex);
  const lower = LOWER[level];
  const children = lower ? entries.filter((e) => e.data.kind === 'summary' && e.data.level === lower && e.data.end <= end) : [];
  // Atributos do início/fim do período, a partir da série consolidada do motor (sem recálculo).
  const series = state.state.time.series;
  const first = series.filter((p) => p.at >= start && p.at < end)[0] ?? null;
  const last = [...series].reverse().find((p) => p.at >= start && p.at < end) ?? null;
  const input = summarizePeriod({
    level,
    start,
    end,
    label,
    entries,
    children,
    attributes: first && last && first !== last ? { start: first.v, end: last.v } : null,
    attributeLabels: ATTRIBUTE_IDS.map((a) => ATTRIBUTE_INFO[a]?.label ?? a),
    viewer,
  });
  const [written] = await recordEntries(db, campaignId, [input]);
  if (children.length) {
    for (const ch of children) {
      if (ch.data.kind === 'summary' && ch.data.parentId !== written!.id) await updateEntry(db, campaignId, ch.id, (e) => (e.data.kind === 'summary' ? { ...e, data: { ...e.data, parentId: written!.id } } : e));
    }
  }
  return written!;
}

/* ---------------- Contexto (§83–§93) ---------------- */

const pad = (n: number) => String(n).padStart(2, '0');

export function contextStateOf(c: CampaignRecord): ContextState {
  const top = campaignTopBar(c);
  const ch = engineCharacterFromCampaign(c);
  const t = c.state.time;
  const dt = fromWorldMinute(t.clock.now);
  return {
    protagonist: { id: c.protagonistId, name: top.name, age: top.age, house: top.house, rank: top.rank ?? '—' },
    date: `${dt.day}/${dt.month}/${dt.year}`,
    time: `${pad(dt.hour)}:${pad(dt.minute)}`,
    location: top.location ?? '',
    vitals: top.resources.map((r) => `${r.label}: ${r.current}/${r.max}`),
    attributes: ATTRIBUTE_IDS.map((a) => ({ label: ATTRIBUTE_INFO[a]?.label ?? a, value: wholeValues(ch.mechanics)[a] })),
    routines: t.routines.map((r) => ({ id: r.id, title: r.name, status: r.status })),
    projects: t.projects.map((p) => ({ id: p.id, title: p.name, status: p.status })),
    pendingDecisions: t.decisions.filter((d) => d.status === 'open').map((d) => ({ id: d.id, prompt: d.prompt })),
    upcoming: t.appointments.filter((a) => a.start >= t.clock.now && (a.status === 'planned' || a.status === 'confirmed')).sort((a, b) => a.start - b.start).slice(0, 5).map((a) => {
      const d = fromWorldMinute(a.start);
      return { id: a.id, title: a.title, when: `${d.day}/${d.month}/${d.year} ${pad(d.hour)}:${pad(d.minute)}` };
    }),
    rulesVersion: c.rulesVersion,
  };
}

/** Recuperação seletiva: candidatos por índice (entidades, assunto, pendências) + recentes. */
export async function buildNarrativeContext(db: WwDatabase, req: ContextRequest): Promise<ContextBundle> {
  const state = await getState(db, req.campaignId);
  if (!state) throw new PersistenceError('not-found', 'Campanha não encontrada.');
  const p = `${req.campaignId}|`;
  const byKey = new Map<string, MemoryEntry>();
  const addRows = (rows: EntryRow[]) => rows.forEach((r) => r.campaignId === req.campaignId && byKey.set(r.id, stripIndex(r)));
  for (const ent of req.present.slice(0, 20)) addRows(await db.entries.where('_ents').equals(p + ent).limit(400).toArray());
  for (const tk of queryTokens(`${req.subject} ${req.objective}`).slice(0, 6)) addRows(await db.entries.where('_terms').startsWith(p + tk).limit(400).toArray());
  // Pendências sempre consultadas (podem ser obrigatórias, mesmo antigas).
  for (const kind of ['promise', 'objective', 'consequence', 'decision'] as const) {
    const rows = await db.entries.where('[campaignId+kind]').equals([req.campaignId, kind]).toArray();
    addRows(rows.filter((r) => ['active', 'pending'].includes(stateOf(r))));
  }
  const recentRows = await db.entries.where('[campaignId+at]').between([req.campaignId, -1], [req.campaignId, req.at], true, true).reverse().limit(40).toArray();
  const recent = recentRows.map(stripIndex).filter((e) => e.kind !== 'summary' && accessOf(e, req.viewer) !== 'none');
  return buildContext(req, contextStateOf(state), [...byKey.values()], recent);
}

/* ---------------- Contagens para painéis ---------------- */

export async function countByKind(db: WwDatabase, campaignId: string): Promise<Record<string, number>> {
  const out: Record<string, number> = {};
  await db.entries.where('campaignId').equals(campaignId).each((r) => {
    out[r.kind] = (out[r.kind] ?? 0) + 1;
  });
  return out;
}
