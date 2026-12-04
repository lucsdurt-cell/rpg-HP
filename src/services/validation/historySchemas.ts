/**
 * Camada da CAMPANHA da linha temporal (etapa 8): `campaign.state.history`, OPCIONAL e versionada à
 * parte (`HISTORY_SCHEMA_VERSION`). Campanhas anteriores continuam válidas sem migração: ausente =
 * a história é inicializada pela data de início da campanha na primeira sincronização, sem inventar
 * acontecimentos (só o estado de referência do cânone anterior ao início, marcado como tal).
 *
 * Prioridade das informações (§6): estado confirmado > acontecimentos resolvidos > consequências
 * registradas > regras > configuração > cânone > hipóteses. O cânone (`data/history`) nunca muda.
 */
import { z } from 'zod';
import { HISTORY_EVENT_STATUSES, SCALES } from '@/types/history';
import { worldMinuteSchema } from './timeSchemas';

export const HISTORY_SCHEMA_VERSION = 1;

const t = (max: number) => z.string().max(max);
const tl = (max: number) => z.string().min(1).max(max);
const factValue = z.union([z.string().max(120), z.number().finite(), z.boolean(), z.null()]);

export const HISTORY_MODE_IDS = ['strict', 'dynamic', 'alternate', 'sandbox', 'custom'] as const;
export type HistoryMode = (typeof HISTORY_MODE_IDS)[number];
export const PRIOR_KNOWLEDGE_IDS = ['none', 'suspicions', 'authorized'] as const;
export const BELIEF_IDS = ['false', 'rumor', 'contested', 'suspicion', 'testimony', 'evidence', 'confirmed'] as const;
export const GOAL_STATUS_IDS = ['active', 'dormant', 'achieved', 'abandoned', 'impossible'] as const;
export const ARTIFACT_STATE_IDS = ['intact', 'destroyed', 'lost', 'hidden'] as const;
export const DIVERGENCE_KIND_IDS = ['altered', 'prevented', 'replaced', 'postponed', 'survival', 'death', 'ownership', 'artifact', 'legal', 'original', 'initial', 'institution'] as const;
export const RECORD_KIND_IDS = ['event', 'consequence', 'intervention', 'knowledge', 'status', 'death', 'artifact', 'original', 'initial', 'correction', 'config'] as const;

export const historyConfigSchema = z.object({
  mode: z.enum(HISTORY_MODE_IDS),
  /** O protagonista não herda o que o JOGADOR sabe dos livros (§29), salvo autorização. */
  priorKnowledge: z.enum(PRIOR_KNOWLEDGE_IDS),
  /** Comparação com o cânone (§61): desligada por padrão, só mostra; nunca muda nada. */
  compareWithCanon: z.boolean(),
  /** Variação natural de acontecimentos incertos (padrão: só no modo dinâmico). */
  naturalVariance: z.boolean(),
  /** Acontecimentos originais recorrentes e novas tentativas de antagonistas. */
  originalEvents: z.boolean(),
});
export type HistoryConfig = z.infer<typeof historyConfigSchema>;

export const eventInstanceSchema = z.object({
  status: z.enum(HISTORY_EVENT_STATUSES),
  /** Desfecho: 'canon' ou id de uma alternativa; null enquanto não resolvido. */
  outcome: t(60).nullable(),
  /** Momento efetivo (minuto do mundo) em que foi resolvido. */
  at: worldMinuteSchema.nullable(),
  /** Próxima avaliação prevista (minuto). */
  nextAt: worldMinuteSchema.nullable(),
  /** Anterior ao início da campanha (estado de referência, não vivido). */
  preCampaign: z.boolean(),
  reason: t(400),
  reschedules: z.array(z.object({ from: worldMinuteSchema, to: worldMinuteSchema, reason: t(200), at: worldMinuteSchema })).max(20),
  occurrences: z.number().int().min(0).max(100000),
  recordId: t(80).nullable(),
});
export type EventInstance = z.infer<typeof eventInstanceSchema>;

export const personStateSchema = z.object({
  alive: z.boolean(),
  diedAt: worldMinuteSchema.nullable(),
  cause: t(200),
  legal: t(40),
  location: t(96),
});
export type PersonState = z.infer<typeof personStateSchema>;

export const artifactStateSchema = z.object({
  state: z.enum(ARTIFACT_STATE_IDS),
  owner: t(96),
  location: t(96),
  since: worldMinuteSchema,
  destroyedAt: worldMinuteSchema.nullable(),
  means: t(60),
});
export type ArtifactState = z.infer<typeof artifactStateSchema>;

export const knowledgeEntrySchema = z.object({
  holderId: tl(96),
  key: tl(96),
  belief: z.enum(BELIEF_IDS),
  at: worldMinuteSchema,
  via: t(60),
  recordId: t(80).nullable(),
});
export type KnowledgeEntry = z.infer<typeof knowledgeEntrySchema>;

export const historyRecordSchema = z.object({
  id: tl(80),
  at: worldMinuteSchema,
  kind: z.enum(RECORD_KIND_IDS),
  eventId: t(96).nullable(),
  title: tl(200),
  text: t(1200),
  scale: z.enum(SCALES),
  visibility: z.enum(['public', 'local', 'secret']),
  /** Registros que causaram este (memória causal, §84). */
  causes: z.array(tl(80)).max(12),
  /** Ids de pessoas/objetos envolvidos (índices). */
  subjects: z.array(tl(96)).max(16),
  /** O protagonista sabe disso (testemunhou, leu, ouviu). Nunca por padrão. */
  known: z.boolean(),
  origin: z.enum(['engine', 'player', 'narrative', 'ai', 'initial', 'correction', 'test']),
  /** Data com precisão de exibição (nunca dia exato inventado). */
  precision: z.enum(['day', 'month', 'year', 'approx-year', 'decade', 'century']),
  preCampaign: z.boolean(),
  operationId: t(120),
  /** Correção versionada (§85): id do registro corrigido. */
  corrects: t(80).nullable(),
});
export type HistoryRecord = z.infer<typeof historyRecordSchema>;

export const newsItemSchema = z.object({
  id: tl(80),
  recordId: tl(80),
  channel: z.enum(['prophet', 'school', 'letter', 'rumor', 'official']),
  deliverAt: worldMinuteSchema,
  delivered: z.boolean(),
  /** Já contada pelo narrador (cena de notícia). */
  narrated: z.boolean(),
  headline: tl(200),
  text: t(1200),
});
export type NewsItem = z.infer<typeof newsItemSchema>;

export const pendingConsequenceSchema = z.object({
  id: tl(80),
  eventId: tl(96),
  outcome: tl(60),
  consequenceId: tl(80),
  at: worldMinuteSchema,
  causeRecordId: tl(80),
});

export const divergenceSchema = z.object({
  id: tl(80),
  at: worldMinuteSchema,
  kind: z.enum(DIVERGENCE_KIND_IDS),
  subject: tl(96),
  canon: t(300),
  campaign: t(300),
  recordId: t(80).nullable(),
  visibility: z.enum(['public', 'local', 'secret']),
});
export type Divergence = z.infer<typeof divergenceSchema>;

export const historyStateSchema = z.object({
  schemaVersion: z.literal(HISTORY_SCHEMA_VERSION),
  /** Versão das definições usada (registrada; nunca reescrita em silêncio). */
  libraryVersion: tl(20),
  config: historyConfigSchema,
  initializedAt: worldMinuteSchema,
  /** Até onde a história foi avaliada (o relógio é o da etapa 4; não há segundo relógio). */
  evaluatedUntil: worldMinuteSchema,
  /** Sobrou trabalho da última sincronização (limite de passos atingido; nada descartado). */
  backlog: z.boolean(),
  events: z.record(z.string().max(96), eventInstanceSchema),
  people: z.record(z.string().max(96), personStateSchema),
  artifacts: z.record(z.string().max(96), artifactStateSchema),
  facts: z.record(z.string().max(96), factValue),
  goals: z.record(z.string().max(96), z.object({ status: z.enum(GOAL_STATUS_IDS), since: worldMinuteSchema, attempts: z.number().int().min(0).max(1000), reason: t(200) })),
  knowledge: z.array(knowledgeEntrySchema).max(8000),
  records: z.array(historyRecordSchema).max(8000),
  news: z.array(newsItemSchema).max(600),
  pending: z.array(pendingConsequenceSchema).max(2000),
  /** Fila de reavaliação (§69): acontecimentos afetados por mudanças recentes. */
  queue: z.array(tl(96)).max(2000),
  divergences: z.array(divergenceSchema).max(2000),
  /** Intervenções já tentadas: id → minuto da última tentativa. */
  interventions: z.record(z.string().max(96), worldMinuteSchema),
  initialAlterations: z.array(tl(60)).max(40),
  /** Memória causal (§84): chave de dependência → registro que a mudou por último. */
  lastChange: z.record(z.string().max(120), z.string().max(80)),
  processed: z.array(tl(120)).max(600),
  seq: z.number().int().min(0),
});
export type HistoryState = z.infer<typeof historyStateSchema>;

/* ---------------- Comandos ---------------- */

const common = { operationId: tl(120), at: worldMinuteSchema };

export const historyCommandSchema = z.discriminatedUnion('type', [
  z.object({ type: z.literal('intervene'), ...common, interventionId: tl(96), result: z.enum(['success', 'failure']).optional() }),
  /** Ação histórica autônoma de um NPC (etapa 9): só o motor social, com teste já resolvido. */
  z.object({ type: z.literal('npc-action'), ...common, actionId: tl(96), result: z.enum(['success', 'failure']) }),
  z.object({ type: z.literal('learn'), ...common, holderId: tl(96), key: tl(96), belief: z.enum(BELIEF_IDS), via: t(60) }),
  z.object({ type: z.literal('share'), ...common, fromId: tl(96), toIds: z.array(tl(96)).min(1).max(20), key: tl(96), via: t(60) }),
  z.object({ type: z.literal('person-death'), ...common, who: tl(96), cause: tl(200) }),
  z.object({ type: z.literal('artifact'), ...common, id: tl(96), change: z.enum(['destroy', 'transfer', 'hide', 'lose']), to: t(96).optional(), means: t(60).optional() }),
  z.object({ type: z.literal('set-config'), ...common, patch: historyConfigSchema.partial() }),
  z.object({ type: z.literal('initial-alterations'), ...common, ids: z.array(tl(60)).max(20) }),
  z.object({ type: z.literal('correction'), ...common, recordId: tl(80), reason: tl(300), text: tl(1200) }),
  z.object({
    type: z.literal('original-event'), ...common, title: tl(200), text: t(1200), scale: z.enum(SCALES), visibility: z.enum(['public', 'local', 'secret']),
    participants: z.array(tl(96)).max(12), causes: z.array(tl(80)).max(12), known: z.boolean(),
  }),
]);
export type HistoryCommand = z.infer<typeof historyCommandSchema>;
export type HistoryCommandSource = 'player' | 'narrative' | 'engine' | 'ai' | 'test';

/** A IA nunca altera relógio, ressuscita, recria objetos, muda o cânone nem aplica consequências sem validação (§90). */
export const AI_ALLOWED_HISTORY_COMMANDS = ['original-event'] as const;
