/**
 * Pontuação de relevância explicável (§84) e diversidade de resultados (§85).
 * Importância ≠ relevância: a importância é uma parcela, ao lado de entidades, assunto, local,
 * objetivos, compromissos, promessas e causalidade. A recência tem peso pequeno e limitado —
 * uma promessa de cinquenta anos atrás pode superar acontecimentos recentes.
 */
import { DiversityRules, RelevanceWeights as W } from '@/data/rules/memoryRules';
import type { MemoryEntry } from '@/services/validation/memorySchemas';
import { normalizeText, tokenize } from './normalize';
import { searchableText } from './visibility';

export interface RelevanceQuery {
  at: number;
  present: readonly string[];
  subjectTokens: readonly string[];
  location: string;
  /** Ids de registros já selecionados como centrais (causalidade). */
  anchorIds?: ReadonlySet<string>;
}

export interface Scored {
  entry: MemoryEntry;
  score: number;
  reasons: string[];
  mandatory: boolean;
  mandatoryReason: string;
}

export function scoreEntry(e: MemoryEntry, q: RelevanceQuery): Scored {
  let score = 0;
  const reasons: string[] = [];
  const add = (v: number, why: string) => {
    if (v <= 0) return;
    score += v;
    reasons.push(`${why} (+${Math.round(v * 10) / 10})`);
  };
  const d = e.data;
  const ents = new Set(e.entities);
  if (d.kind === 'promise') [d.authorId, d.recipientId].forEach((x) => ents.add(x));
  if (d.kind === 'memory') ents.add(d.ownerId);
  if (d.kind === 'fact') ents.add(d.entityId);
  if (d.kind === 'person') ents.add(d.characterId);
  const entHits = q.present.filter((p) => ents.has(p)).length;
  if (entHits > 0) add(W.entity * Math.min(1, entHits / Math.max(1, Math.min(q.present.length, 2))), 'envolve personagens presentes');

  let subjectHit = 0;
  if (q.subjectTokens.length > 0) {
    const terms = tokenize(searchableText(e, 'full'));
    const hits = q.subjectTokens.filter((tk) => terms.some((t) => t.startsWith(tk))).length;
    subjectHit = hits / q.subjectTokens.length;
    add(W.subject * subjectHit, 'relacionado ao assunto');
  }
  if (q.location && e.location && normalizeText(e.location) === normalizeText(q.location)) add(W.location, 'mesmo local');
  add(W.importance[e.importance], `importância ${e.importance}`);
  if (e.pinned) add(W.pinned, 'fixado');
  if (e.at !== null && q.at >= e.at) {
    const days = (q.at - e.at) / 1440;
    add(W.recencyMax * Math.pow(0.5, days / W.recencyHalfLifeDays), 'recência');
  }
  if (q.anchorIds && e.refs.some((r) => q.anchorIds!.has(r.id))) add(W.causal, 'ligação causal com itens centrais');

  let mandatory = false;
  let mandatoryReason = '';
  const related = entHits > 0 || subjectHit >= 0.5;
  if (d.kind === 'promise' && d.state === 'active') {
    add(W.activePromise, 'promessa ativa');
    if (related) {
      mandatory = true;
      mandatoryReason = 'Promessa ativa diretamente relacionada';
    }
  }
  if (d.kind === 'objective' && d.state === 'active') {
    add(W.activeObjective, 'objetivo ativo');
    if (related) {
      mandatory = true;
      mandatoryReason = 'Objetivo ativo relacionado';
    }
  }
  if (d.kind === 'consequence' && d.state === 'pending') {
    add(W.pendingConsequence, 'consequência pendente');
    if (related) {
      mandatory = true;
      mandatoryReason = 'Consequência não resolvida relacionada';
    }
  }
  if (d.kind === 'decision' && d.state === 'pending') {
    mandatory = true;
    mandatoryReason = 'Decisão pendente';
    add(W.pendingCommitment, 'decisão pendente');
  }
  if (d.kind === 'fact' && (d.state === 'invalidated' || d.state === 'superseded') && subjectHit >= 0.5) {
    mandatory = true;
    mandatoryReason = 'Fato histórico que invalida uma versão anterior';
  }
  return { entry: e, score, reasons, mandatory, mandatoryReason };
}

/** Assunto repetitivo: tipo + categoria + duas primeiras palavras do título. */
export function topicKey(e: MemoryEntry): string {
  const cat = e.data.kind === 'event' ? e.data.category : e.data.kind === 'memory' ? e.data.memoryKind : '';
  return `${e.kind}|${cat}|${tokenize(e.title, 2).join(' ')}`;
}

export interface Selection {
  selected: Scored[];
  /** Grupos repetitivos condensados (não ocupam o orçamento inteiro). */
  aggregated: { topic: string; example: string; omitted: number }[];
}

/** Ordena por pontuação, garante os obrigatórios e limita repetições por assunto. */
export function selectDiverse(scored: readonly Scored[], limit: number, maxPerTopic = DiversityRules.maxPerTopic): Selection {
  const sorted = [...scored].sort((a, b) => Number(b.mandatory) - Number(a.mandatory) || b.score - a.score || (b.entry.at ?? 0) - (a.entry.at ?? 0));
  const perTopic = new Map<string, number>();
  const aggregated = new Map<string, { topic: string; example: string; omitted: number }>();
  const selected: Scored[] = [];
  for (const s of sorted) {
    const k = topicKey(s.entry);
    const n = perTopic.get(k) ?? 0;
    if (!s.mandatory && (n >= maxPerTopic || selected.length >= limit)) {
      if (n >= maxPerTopic) {
        const g = aggregated.get(k) ?? { topic: k, example: s.entry.title, omitted: 0 };
        g.omitted += 1;
        aggregated.set(k, g);
      }
      continue;
    }
    perTopic.set(k, n + 1);
    selected.push(s);
  }
  return { selected, aggregated: [...aggregated.values()] };
}
