/**
 * Resumos de períodos por regras locais (§75–§78). O resumo nunca substitui os registros: guarda
 * referências aos de origem, condensa o repetitivo e preserva o que é único (decisões, promessas,
 * descobertas, mudanças de rank, projetos abandonados, consequências pendentes). Nada é inventado:
 * cada linha vem de um registro existente e visível ao escopo pedido.
 */
import { MEMORY_RULES_VERSION } from '@/data/rules/memoryRules';
import { IMPORTANCE_RANK, type EntryDataOf, type MemoryEntry, type SummaryLevel } from '@/services/validation/memorySchemas';
import { accessOf, type Viewer } from './visibility';
import type { EntryInput } from './records';

export const SUMMARY_LEVEL_LABEL: Record<SummaryLevel, string> = {
  day: 'Dia', week: 'Semana', month: 'Mês', year: 'Ano', 'school-year': 'Ano letivo', decade: 'Década', era: 'Era', custom: 'Período', life: 'Vida',
};

export interface SummaryInput {
  level: SummaryLevel;
  start: number;
  end: number;
  label: string;
  /** Registros do período (já carregados por índice de data). */
  entries: readonly MemoryEntry[];
  /** Resumos de nível inferior contidos no período (hierarquia). */
  children: readonly MemoryEntry[];
  /** Atributos consolidados no início/fim (da série do motor), quando disponíveis. */
  attributes: { start: number[]; end: number[] } | null;
  attributeLabels: readonly string[];
  /** Escopo: só entra o que este observador pode ver (resumos não vazam segredos). */
  viewer: Viewer;
}

const fmtSigned = (n: number) => (n > 0 ? `+${n}` : String(n));

export function summarizePeriod(s: SummaryInput): EntryInput<EntryDataOf<'summary'>> {
  const visible = s.entries.filter((e) => e.kind !== 'summary' && e.at !== null && e.at >= s.start && e.at < s.end && accessOf(e, s.viewer) === 'full');
  const by = <K extends MemoryEntry['kind']>(k: K) => visible.filter((e) => e.kind === k);
  const events = by('event');
  const decisions = by('decision');
  const promises = by('promise');
  const consequences = by('consequence').filter((c) => c.data.kind === 'consequence' && c.data.state === 'pending');
  const facts = by('fact');

  const rankChanges = events.filter((e) => e.data.kind === 'event' && e.data.category === 'rank').map((e) => e.title);
  const discoveries = events.filter((e) => e.data.kind === 'event' && e.data.category === 'discovery').map((e) => e.title);

  // Agregação do repetitivo: eventos comuns/triviais por categoria (contagem real).
  const agg = new Map<string, { label: string; count: number; minutes: number }>();
  for (const e of events) {
    if (e.data.kind !== 'event' || IMPORTANCE_RANK[e.importance] >= IMPORTANCE_RANK.relevant || e.data.milestone) continue;
    const key = e.data.category;
    const g = agg.get(key) ?? { label: key, count: 0, minutes: 0 };
    g.count += e.data.count;
    if (e.data.until !== null && e.at !== null) g.minutes += Math.max(0, e.data.until - e.at);
    agg.set(key, g);
  }

  const highlights = visible
    .filter((e) => IMPORTANCE_RANK[e.importance] >= IMPORTANCE_RANK.relevant || e.pinned || (e.data.kind === 'event' && e.data.milestone))
    .sort((a, b) => IMPORTANCE_RANK[b.importance] - IMPORTANCE_RANK[a.importance] || (a.at ?? 0) - (b.at ?? 0))
    .slice(0, 60)
    .map((e) => ({ id: e.id, text: e.title.slice(0, 240), importance: e.importance }));

  // Projetos: último estado conhecido no período (fatos de status), inclusive abandonados.
  const projects = new Map<string, { id: string; title: string; state: string }>();
  for (const f of facts) {
    if (f.data.kind !== 'fact' || f.data.property !== 'status' || !f.tags.includes('projeto')) continue;
    projects.set(f.data.entityId, { id: f.data.entityId, title: f.title.replace(/^Projeto\s+/, '').slice(0, 120), state: String(f.data.value).slice(0, 20) });
  }

  const lines: string[] = [];
  if (s.attributes && s.attributes.start.length === s.attributes.end.length) {
    const deltas = s.attributes.end.map((v, i) => ({ label: s.attributeLabels[i] ?? `#${i}`, d: v - (s.attributes!.start[i] ?? v) })).filter((x) => x.d !== 0);
    if (deltas.length) lines.push(`Atributos: ${deltas.map((x) => `${x.label} ${fmtSigned(x.d)}`).join(', ')}.`);
  }
  if (rankChanges.length) lines.push(`Rank: ${rankChanges.join('; ')}.`);
  if (decisions.length) lines.push(`${decisions.length} decisão(ões): ${decisions.slice(0, 5).map((d) => d.title).join('; ')}.`);
  if (promises.length) lines.push(`${promises.length} promessa(s) registrada(s): ${promises.slice(0, 5).map((p) => p.title).join('; ')}.`);
  for (const p of projects.values()) lines.push(`Projeto ${p.title}: ${p.state}.`);
  if (discoveries.length) lines.push(`Descobertas: ${discoveries.slice(0, 5).join('; ')}.`);
  if (consequences.length) lines.push(`${consequences.length} consequência(s) ainda pendente(s).`);
  for (const g of agg.values()) lines.push(`${g.count} registro(s) de rotina (${g.label}).`);
  if (lines.length === 0) lines.push('Nenhum acontecimento registrado neste período.');

  return {
    id: `sum:${s.level}:${s.start}`,
    at: s.start,
    title: `${SUMMARY_LEVEL_LABEL[s.level]}: ${s.label}`,
    text: lines.join(' '),
    importance: highlights.some((h) => h.importance === 'fundamental') ? 'important' : 'common',
    visibility: { level: 'protagonist', knownBy: [s.viewer.protagonistId], publicTitle: '' },
    entities: [s.viewer.protagonistId],
    tags: ['resumo', s.level],
    source: { kind: 'engine', ref: `summary:${s.level}` },
    refs: [
      ...decisions.slice(0, 20).map((d) => ({ kind: 'decision' as const, id: d.id, rel: 'mentions' as const })),
      ...promises.slice(0, 20).map((p) => ({ kind: 'promise' as const, id: p.id, rel: 'mentions' as const })),
    ],
    data: {
      kind: 'summary',
      level: s.level,
      end: s.end,
      parentId: null,
      childIds: s.children.map((c) => c.id).slice(0, 400),
      sourceCount: visible.length,
      attributes: s.attributes,
      rankChanges: rankChanges.slice(0, 40),
      highlights,
      decisions: decisions.map((d) => d.id).slice(0, 60),
      promises: promises.map((p) => p.id).slice(0, 60),
      projects: [...projects.values()].slice(0, 60),
      discoveries: discoveries.slice(0, 40),
      pendingConsequences: consequences.map((c) => c.id).slice(0, 60),
      aggregates: [...agg.values()].slice(0, 40),
      rulesVersion: MEMORY_RULES_VERSION,
      generator: 'rules',
    },
  };
}
