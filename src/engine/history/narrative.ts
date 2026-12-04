/**
 * Linha temporal ↔ mestre narrativo (etapa 8 §55–§60). Puro.
 *
 * - Notícias entregues viram CENAS de notícia (o mundo continua sem o protagonista; ele sabe pelo
 *   canal, com atraso, como foi publicado — nunca o que é segredo).
 * - Oportunidades históricas viram um PONTO DE DECISÃO (`historical`) com escolhas neutras: agir ou
 *   deixar passar. Nenhuma diz se preserva ou altera o cânone; o teste é do motor.
 * - O narrador recebe só o que o protagonista sabe (contexto seletivo, §57).
 */
import { CHECK_PROFILES } from '@/data/rules/narrativeRules';
import { INTERVENTIONS } from '@/data/history/interventions';
import type { BeatDef } from '@/data/narrative/storyBeats';
import type { EntryInput } from '@/engine/memory/records';
import { executeMemoryCommand } from '@/engine/memory/commands';
import { executeCommand } from '@/engine/mechanics/commands';
import { campaignContext, engineCharacterFromCampaign } from '@/engine/mechanics/factory';
import type { CampaignRecord } from '@/services/validation/creationSchemas';
import type { HistoryState, NewsItem } from '@/services/validation/historySchemas';
import type { InterventionDef } from '@/types/history';
import { executeHistoryCommand, interventionAvailable } from './commands';
import { ensureSynced, historyCtx } from './context';

/** Prefixo do id de cena/beat de notícias e de oportunidades históricas. */
export const NEWS_BEAT_PREFIX = 'news:';
export const HIST_BEAT_PREFIX = 'hist:';
/** Uma oportunidade recusada volta a ser oferecida depois disto (dias), se ainda valer. */
const DECLINE_DAYS = 30;

const CHANNEL_LINE: Record<NewsItem['channel'], string> = {
  prophet: 'O Profeta Diário chega com o correio-coruja da manhã.',
  school: 'A notícia corre pelos corredores e pelas mesas do Salão Principal.',
  letter: 'Uma carta chega com novidades de fora.',
  rumor: 'Um boato passa de boca em boca, sem que ninguém saiba de onde veio.',
  official: 'Um comunicado oficial é lido e afixado.',
};

/** Sincroniza a história da campanha até o relógio atual (inicializa na primeira vez). */
export function syncCampaignHistory(c: CampaignRecord): { campaign: CampaignRecord; delivered: NewsItem[] } {
  const r = ensureSynced(c);
  if (!r.initialized && r.history === c.state.history) return { campaign: c, delivered: [] };
  return { campaign: { ...c, state: { ...c.state, history: r.history } }, delivered: r.report?.delivered ?? [] };
}

/** Próxima notícia entregue e ainda não contada. */
export function nextNews(h: HistoryState | undefined): NewsItem | null {
  if (!h) return null;
  return h.news.filter((n) => n.delivered && !n.narrated).sort((a, b) => a.deliverAt - b.deliverAt)[0] ?? null;
}

export function markNarrated(c: CampaignRecord, newsId: string): CampaignRecord {
  const h = c.state.history;
  if (!h) return c;
  return { ...c, state: { ...c.state, history: { ...h, news: h.news.map((n) => (n.id === newsId ? { ...n, narrated: true } : n)) } } };
}

/** Cena de notícia como acontecimento narrativo sintético (sem decisão; nada muda no mundo). */
export function newsBeat(n: NewsItem, placeId: string, context: 'school' | 'home'): BeatDef {
  return {
    id: `${NEWS_BEAT_PREFIX}${n.id}`, kind: 'story', order: 0, title: n.headline, sceneKind: 'discovery', placeId, context,
    window: [0, 1439], minutes: 10, activity: { id: 'free-time', category: 'personal' }, roles: [],
    variants: [[CHANNEL_LINE[n.channel], `${n.headline}. ${n.text}`]],
  };
}

/** Memória da notícia (categoria histórica), para o diário e o contexto do narrador. */
export function newsEntry(c: CampaignRecord, n: NewsItem, at: number): EntryInput[] {
  const r = executeMemoryCommand(
    { type: 'record-event', operationId: `hist-news:${n.id}`, at, title: n.headline.slice(0, 200), text: n.text.slice(0, 4000), category: 'historical', milestone: false },
    { campaignId: c.id, protagonistId: c.protagonistId, now: at, existing: null },
    'engine',
  );
  return r.ok ? r.create : [];
}

/** Oportunidade histórica disponível agora para o protagonista (a primeira, pela ordem da biblioteca). */
export function opportunityFor(c: CampaignRecord): InterventionDef | null {
  const h = c.state.history;
  if (!h || h.config.mode === 'strict') return null;
  const now = c.state.time.clock.now;
  const self = historyCtx(c).self;
  for (const def of INTERVENTIONS) {
    const declined = h.interventions[`declined:${def.id}`];
    if (declined !== undefined && now < declined + DECLINE_DAYS * 1440) continue;
    if (interventionAvailable(h, def.id, now, self).ok) return def;
  }
  return null;
}

export function historicalBeat(def: InterventionDef, placeId: string, context: 'school' | 'home'): BeatDef {
  return {
    id: `${HIST_BEAT_PREFIX}${def.id}`, kind: 'story', order: 0, title: 'Um detalhe que não sai da cabeça', sceneKind: 'important-decision', placeId, context,
    window: [0, 1439], minutes: 5, activity: { id: 'free-time', category: 'personal' }, roles: [],
    variants: [[def.prompt]],
    decision: {
      kind: 'historical', critical: false, prompt: def.prompt,
      options: [
        { id: 'act', text: def.label, approach: def.approach === 'observe' ? 'observe' : def.approach === 'investigate' ? 'investigate' : def.approach === 'report' || def.approach === 'warn' ? 'talk' : 'help', tags: [], actionId: 'observe', risk: 'low' },
        { id: 'pass', text: 'Deixar isso para lá, por enquanto', approach: 'wait', tags: [], actionId: 'wait', risk: 'none' },
      ],
    },
  };
}

export interface HistoricalChoiceResult {
  campaign: CampaignRecord;
  acted: boolean;
  success: boolean | null;
  text: string;
  check: { label: string; difficulty: number; chance: number; roll: number } | null;
}

/**
 * Resolve um ponto de decisão histórico. `act` = intervenção pelo comando da linha temporal (teste
 * pelo motor, origem `narrative`); `pass`/ação livre = oportunidade recusada (volta mais tarde, se valer).
 */
export function resolveHistoricalChoice(c: CampaignRecord, beatId: string, act: boolean, opId: string): HistoricalChoiceResult | { error: string } {
  const interventionId = beatId.slice(HIST_BEAT_PREFIX.length);
  const synced = syncCampaignHistory(c).campaign;
  const h = synced.state.history;
  if (!h) return { error: 'A linha temporal ainda não existe nesta campanha.' };
  const now = synced.state.time.clock.now;
  if (!act) {
    const next = { ...h, interventions: { ...h.interventions, [`declined:${interventionId}`]: now } };
    return { campaign: { ...synced, state: { ...synced.state, history: next } }, acted: false, success: null, text: '', check: null };
  }
  const def = INTERVENTIONS.find((d) => d.id === interventionId);
  if (!def) return { error: 'Oportunidade desconhecida.' };
  let cur = synced;
  let result: 'success' | 'failure' | undefined;
  let check: HistoricalChoiceResult['check'] = null;
  if (def.check) {
    const profile = CHECK_PROFILES[def.check.profile];
    const r = executeCommand(engineCharacterFromCampaign(cur), { type: 'narrative-resolve', operationId: `${opId}:hist`, check: { profile: def.check.profile, label: profile?.label ?? def.check.profile, difficulty: def.check.difficulty, modifiers: [], risky: false }, rolls: 0 }, campaignContext(cur), 'engine');
    if (!r.ok) return { error: r.message };
    cur = { ...cur, state: { ...cur.state, mechanics: r.mechanics } };
    const out = r.result as { check: { label: string; difficulty: number; chance: number; roll: number } | null; grade: string | null };
    check = out.check ? { label: out.check.label, difficulty: out.check.difficulty, chance: out.check.chance, roll: out.check.roll } : null;
    result = out.grade && SUCCESS_GRADES.has(out.grade) ? 'success' : 'failure';
  }
  const ctx = historyCtx(cur);
  const r = executeHistoryCommand(h, { type: 'intervene', operationId: opId, at: now, interventionId, ...(result ? { result } : {}) }, ctx, 'narrative');
  if (!r.ok) return { error: r.message };
  const branch = result === 'failure' ? def.failure : def.success;
  return { campaign: { ...cur, state: { ...cur.state, history: r.state } }, acted: true, success: result !== 'failure', text: branch.text, check };
}

const SUCCESS_GRADES = new Set(['exceptional', 'complete', 'success', 'partial', 'success-at-cost']);

/** Contexto histórico do narrador (§57): só o que o protagonista sabe, sem segredos nem futuro. */
export function historyNarratorContext(c: CampaignRecord, max = 6): string[] {
  const h = c.state.history;
  if (!h) return [];
  const now = c.state.time.clock.now;
  return h.records
    .filter((r) => r.known && r.at <= now && r.visibility !== 'secret')
    .slice(-max)
    .map((r) => `${r.title}: ${r.text}`.slice(0, 300));
}

