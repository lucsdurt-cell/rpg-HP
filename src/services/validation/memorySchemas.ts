/**
 * Contratos da memória persistente (etapa 5).
 *
 * Todos os registros da memória de uma campanha usam a mesma "casca" (`MemoryEntry`): identidade,
 * campanha, data do mundo, importância, visibilidade, entidades, etiquetas, referências e estado.
 * O conteúdo específico de cada tipo fica em `data`, validado por um esquema próprio (união
 * discriminada por `kind`). Assim um único índice atende pesquisa, filtros e recuperação de
 * contexto, sem um objeto gigante por campanha e sem tabelas vazias para sistemas futuros.
 *
 * Hierarquia de autoridade (§4): estado mecânico confirmado (campanha) > registro histórico >
 * memória narrativa > resumos. Nenhum registro daqui altera o estado mecânico.
 */
import { z } from 'zod';
import { worldMinuteSchema } from './timeSchemas';

export const MEMORY_SCHEMA_VERSION = 1;

/** Identificador estável de registro (nunca o nome; nunca a posição num array). */
export const recordIdSchema = z.string().min(1).max(96).regex(/^[a-z0-9][a-z0-9:_.-]*$/i, 'Identificador inválido');
export const campaignIdSchema = z.string().min(1).max(64).regex(/^[a-z0-9][a-z0-9-]*$/i, 'Identificador de campanha inválido');
const t = (max: number) => z.string().max(max);
const tl = (max: number) => z.string().min(1).max(max);
const ids = (max: number) => z.array(recordIdSchema).max(max);

export const IMPORTANCE_IDS = ['trivial', 'common', 'relevant', 'important', 'fundamental'] as const;
export type Importance = (typeof IMPORTANCE_IDS)[number];
export const IMPORTANCE_RANK: Record<Importance, number> = { trivial: 0, common: 1, relevant: 2, important: 3, fundamental: 4 };

/**
 * Visibilidade (§91): público; conhecido pelo protagonista; conhecido por personagens específicos
 * (`knownBy`); parcialmente conhecido (só `publicTitle` é visível a quem não está em `knownBy`);
 * privado (só o dono); secreto (ninguém além de `knownBy`; nunca aparece em pesquisa comum);
 * administrativo (somente o contexto administrativo).
 */
export const VISIBILITY_IDS = ['public', 'protagonist', 'specific', 'partial', 'private', 'secret', 'admin'] as const;
export type VisibilityLevel = (typeof VISIBILITY_IDS)[number];
export const visibilitySchema = z.object({
  level: z.enum(VISIBILITY_IDS),
  /** Personagens que conhecem o registro (ids). O protagonista usa o id do protagonista. */
  knownBy: ids(200),
  /** Título seguro para quem só conhece parcialmente. */
  publicTitle: t(160),
});
export type MemoryVisibility = z.infer<typeof visibilitySchema>;

export const SOURCE_KIND_IDS = ['engine', 'player', 'narrative', 'system', 'import', 'migration', 'demo'] as const;
export const sourceSchema = z.object({
  kind: z.enum(SOURCE_KIND_IDS),
  /** Operação, comando ou registro que originou (rastreabilidade). */
  ref: t(120),
});

export const ENTRY_KIND_IDS = [
  'memory', 'knowledge', 'fact', 'event', 'decision', 'consequence', 'promise', 'objective', 'journal',
  'chapter', 'arc', 'summary', 'person', 'item', 'achievement', 'relationship-event',
] as const;
export type EntryKind = (typeof ENTRY_KIND_IDS)[number];

export const refSchema = z.object({
  kind: z.enum([...ENTRY_KIND_IDS, 'project', 'routine', 'appointment', 'time-event', 'report', 'character', 'location', 'checkpoint'] as const),
  id: recordIdSchema,
  /** Natureza da relação (ex.: "causa", "origem", "resultado", "menciona"). */
  rel: z.enum(['cause', 'origin', 'result', 'mentions', 'part-of', 'supersedes', 'about', 'resolves']),
});
export type RecordRef = z.infer<typeof refSchema>;

/* ---------------- Conteúdos por tipo ---------------- */

export const TRUTH_IDS = ['confirmed', 'perception', 'opinion', 'suspicion', 'rumor', 'interpretation', 'false', 'unknown'] as const;
export const ACCESS_IDS = ['stored', 'accessible', 'weakened', 'forgotten', 'altered', 'recovered'] as const;
export const MEMORY_KIND_IDS = ['experience', 'conversation', 'help', 'offense', 'promise', 'conflict', 'secret', 'learned', 'witnessed', 'person', 'discovery', 'other'] as const;
export const RETENTION_IDS = ['permanent', 'relevant', 'aggregatable', 'cache'] as const;

const memoryData = z.object({
  kind: z.literal('memory'),
  /** Dono da lembrança: protagonista ou NPC. Cada NPC tem a sua memória (§46). */
  ownerId: recordIdSchema,
  memoryKind: z.enum(MEMORY_KIND_IDS),
  truth: z.enum(TRUTH_IDS),
  confidence: z.number().int().min(0).max(100),
  /** Intensidade emocional (etapa 9); null = não avaliada. */
  emotion: z.number().int().min(-100).max(100).nullable(),
  access: z.enum(ACCESS_IDS),
  retention: z.enum(RETENTION_IDS),
  lastRecalledAt: worldMinuteSchema.nullable(),
});

export const KNOWLEDGE_ORIGIN_IDS = ['witnessed', 'told', 'read', 'investigated', 'deduced', 'report', 'rumor'] as const;
const knowledgeData = z.object({
  kind: z.literal('knowledge'),
  holderId: recordIdSchema,
  /** Registro conhecido (ex.: um fato ou acontecimento). */
  subject: refSchema,
  how: z.enum(KNOWLEDGE_ORIGIN_IDS),
  fromId: recordIdSchema.nullable(),
  /** O que o personagem acredita (pode diferir do fato). */
  belief: z.enum(TRUTH_IDS),
});

export const FACT_STATE_IDS = ['current', 'historical', 'superseded', 'invalidated', 'unknown'] as const;
const factValue = z.union([z.string().max(200), z.number().finite(), z.boolean(), z.null()]);
const factData = z.object({
  kind: z.literal('fact'),
  entityId: recordIdSchema,
  property: tl(60),
  value: factValue,
  validFrom: worldMinuteSchema.nullable(),
  validTo: worldMinuteSchema.nullable(),
  state: z.enum(FACT_STATE_IDS),
  /** Propriedades de valor único (ex.: "vital", "status", "owner") geram contradição se duplicadas. */
  exclusive: z.boolean(),
});

export const EVENT_CATEGORY_IDS = [
  'development', 'study', 'training', 'projects', 'appointments', 'routine-change', 'rank', 'birthday', 'event', 'advance',
  'discovery', 'narrative', 'decision', 'promise', 'chapter', 'personal', 'historical', 'achievement', 'system', 'knowledge', 'relationship',
] as const;
const eventData = z.object({
  kind: z.literal('event'),
  category: z.enum(EVENT_CATEGORY_IDS),
  until: worldMinuteSchema.nullable(),
  count: z.number().int().min(1),
  milestone: z.boolean(),
  /** Versão das regras vigente quando o acontecimento foi processado (§65). */
  rulesVersion: t(20),
});

const decisionData = z.object({
  kind: z.literal('decision'),
  situation: t(1000),
  participants: ids(40),
  options: z.array(z.object({ id: recordIdSchema, label: tl(200), available: z.boolean() })).max(12),
  choiceId: recordIdSchema.nullable(),
  customAction: t(1000),
  result: t(1000),
  immediate: z.array(t(300)).max(20),
  pendingConsequences: ids(40),
  state: z.enum(['pending', 'resolved']),
});

export const CONSEQUENCE_KIND_IDS = ['immediate', 'future', 'conditional', 'indirect', 'hidden'] as const;
const consequenceData = z.object({
  kind: z.literal('consequence'),
  consequenceKind: z.enum(CONSEQUENCE_KIND_IDS),
  condition: t(300),
  dueAt: worldMinuteSchema.nullable(),
  state: z.enum(['pending', 'resolved', 'cancelled']),
  knownToProtagonist: z.boolean(),
});

export const PROMISE_STATE_IDS = ['active', 'fulfilled', 'broken', 'cancelled', 'expired', 'impossible'] as const;
export type PromiseState = (typeof PROMISE_STATE_IDS)[number];
const promiseData = z.object({
  kind: z.literal('promise'),
  authorId: recordIdSchema,
  recipientId: recordIdSchema,
  content: tl(600),
  context: t(600),
  conditions: t(300),
  deadline: worldMinuteSchema.nullable(),
  state: z.enum(PROMISE_STATE_IDS),
  witnesses: ids(40),
  resolution: z
    .object({ at: worldMinuteSchema, note: t(300), evidence: z.array(refSchema).max(10), correction: z.boolean() })
    .nullable(),
});

export const OBJECTIVE_HORIZON_IDS = ['immediate', 'short', 'long', 'life', 'undefined'] as const;
const objectiveData = z.object({
  kind: z.literal('objective'),
  ownerId: recordIdSchema,
  horizon: z.enum(OBJECTIVE_HORIZON_IDS),
  state: z.enum(['active', 'completed', 'abandoned']),
  /** Definido pelo jogador (nunca inventado pelo sistema). */
  definedBy: z.enum(['player', 'creation', 'engine']),
});

export const JOURNAL_KIND_IDS = ['auto', 'narrative', 'player-note', 'character-note', 'report'] as const;
const journalData = z.object({
  kind: z.literal('journal'),
  entryKind: z.enum(JOURNAL_KIND_IDS),
  body: t(20_000),
  state: z.enum(['active', 'archived']),
  /** Correções textuais (rastreabilidade §97). */
  edits: z.number().int().min(0),
});

export const CHAPTER_STATE_IDS = ['preparing', 'ongoing', 'done', 'interrupted', 'archived'] as const;
const chapterData = z.object({
  kind: z.literal('chapter'),
  number: z.number().int().min(1),
  arcId: recordIdSchema.nullable(),
  endAt: worldMinuteSchema.nullable(),
  locations: z.array(t(120)).max(30),
  characters: ids(80),
  summary: z.object({
    happened: z.array(t(300)).max(30),
    decisions: ids(30),
    consequences: ids(30),
    stateChanges: z.array(t(200)).max(30),
    discoveries: z.array(t(200)).max(30),
    promises: ids(30),
    objectives: ids(30),
    openQuestions: z.array(t(200)).max(20),
  }),
  state: z.enum(CHAPTER_STATE_IDS),
  /** Capítulo demonstrativo de teste: nunca é confundido com narrativa real. */
  demo: z.boolean(),
  bodyChars: z.number().int().min(0),
});

const arcData = z.object({
  kind: z.literal('arc'),
  endAt: worldMinuteSchema.nullable(),
  chapterIds: ids(2000),
  state: z.enum(['ongoing', 'done', 'archived']),
  summary: t(2000),
});

export const SUMMARY_LEVEL_IDS = ['day', 'week', 'month', 'year', 'school-year', 'decade', 'era', 'custom', 'life'] as const;
export type SummaryLevel = (typeof SUMMARY_LEVEL_IDS)[number];
const summaryData = z.object({
  kind: z.literal('summary'),
  level: z.enum(SUMMARY_LEVEL_IDS),
  end: worldMinuteSchema,
  parentId: recordIdSchema.nullable(),
  childIds: ids(400),
  /** Registros de origem (nunca substituídos pelo resumo). */
  sourceCount: z.number().int().min(0),
  attributes: z.object({ start: z.array(z.number().int().min(0)).max(12), end: z.array(z.number().int().min(0)).max(12) }).nullable(),
  rankChanges: z.array(t(80)).max(40),
  highlights: z.array(z.object({ id: recordIdSchema, text: t(240), importance: z.enum(IMPORTANCE_IDS) })).max(60),
  decisions: ids(60),
  promises: ids(60),
  projects: z.array(z.object({ id: recordIdSchema, title: t(120), state: t(20) })).max(60),
  discoveries: z.array(t(200)).max(40),
  pendingConsequences: ids(60),
  /** Atividades repetitivas agregadas (ex.: 1 000 dias de treino → uma linha). */
  aggregates: z.array(z.object({ label: t(120), count: z.number().int().min(0), minutes: z.number().int().min(0) })).max(40),
  rulesVersion: t(20),
  generator: z.literal('rules'),
});

const personData = z.object({
  kind: z.literal('person'),
  characterId: recordIdSchema,
  knownName: tl(120),
  aliases: z.array(t(80)).max(20),
  firstMetAt: worldMinuteSchema.nullable(),
  lastMetAt: worldMinuteSchema.nullable(),
  locations: z.array(t(120)).max(20),
  knownInfo: z.array(t(200)).max(40),
});

const itemData = z.object({
  kind: z.literal('item'),
  origin: t(300),
  ownerId: recordIdSchema.nullable(),
  transfers: z.array(z.object({ at: worldMinuteSchema, fromId: recordIdSchema.nullable(), toId: recordIdSchema.nullable(), note: t(200) })).max(100),
  destroyedAt: worldMinuteSchema.nullable(),
  location: t(120),
});

const achievementData = z.object({
  kind: z.literal('achievement'),
  /** Acontecimento confirmado que originou a conquista (obrigatório). */
  evidence: refSchema,
});

export const RELATIONSHIP_EVENT_IDS = ['first-meeting', 'friendship', 'trust-change', 'conflict', 'reconciliation', 'promise', 'collaboration', 'romance', 'marriage', 'separation'] as const;
const relationshipEventData = z.object({
  kind: z.literal('relationship-event'),
  aId: recordIdSchema,
  bId: recordIdSchema,
  eventKind: z.enum(RELATIONSHIP_EVENT_IDS),
  /** Só registros validados pelo motor/narrativa entram aqui (etapa 9 aplica efeitos). */
  validated: z.boolean(),
});

export const entryDataSchema = z.discriminatedUnion('kind', [
  memoryData, knowledgeData, factData, eventData, decisionData, consequenceData, promiseData, objectiveData,
  journalData, chapterData, arcData, summaryData, personData, itemData, achievementData, relationshipEventData,
]);
export type EntryData = z.infer<typeof entryDataSchema>;
export type EntryDataOf<K extends EntryKind> = Extract<EntryData, { kind: K }>;

/* ---------------- Casca comum ---------------- */

export const memoryEntrySchema = z.object({
  campaignId: campaignIdSchema,
  id: recordIdSchema,
  kind: z.enum(ENTRY_KIND_IDS),
  schemaVersion: z.literal(MEMORY_SCHEMA_VERSION),
  /** Data do mundo do acontecimento (minuto). null = desconhecida. */
  at: worldMinuteSchema.nullable(),
  /** Data técnica de criação/atualização (ISO). */
  createdAt: z.string().max(40),
  updatedAt: z.string().max(40),
  title: tl(200),
  text: t(4000),
  importance: z.enum(IMPORTANCE_IDS),
  pinned: z.boolean(),
  visibility: visibilitySchema,
  entities: ids(80),
  tags: z.array(z.string().min(1).max(40)).max(30),
  location: t(120),
  source: sourceSchema,
  refs: z.array(refSchema).max(60),
  /** Sequência monotônica da campanha (ordem de gravação). */
  seq: z.number().int().min(0),
  rev: z.number().int().min(1),
  data: entryDataSchema,
});
export type MemoryEntry = z.infer<typeof memoryEntrySchema>;
export type MemoryEntryOf<K extends EntryKind> = Omit<MemoryEntry, 'data' | 'kind'> & { kind: K; data: EntryDataOf<K> };

/** Texto longo de capítulos (carregado só ao abrir um capítulo). */
export const chapterBodySchema = z.object({
  campaignId: campaignIdSchema,
  id: recordIdSchema,
  text: t(200_000),
  dialogues: z.array(z.object({ speakerId: recordIdSchema.nullable(), speaker: t(120), line: t(2000) })).max(2000),
  actions: z.array(t(500)).max(500),
  mechanicalResults: z.array(t(300)).max(200),
});
export type ChapterBody = z.infer<typeof chapterBodySchema>;

/** Histórico de alterações de estado (§96): antes → depois, sem copiar estados completos. */
export const changeRecordSchema = z.object({
  campaignId: campaignIdSchema,
  id: recordIdSchema,
  target: refSchema.shape.kind,
  targetId: recordIdSchema,
  field: tl(60),
  before: z.string().max(400),
  after: z.string().max(400),
  at: worldMinuteSchema.nullable(),
  realAt: z.string().max(40),
  reason: t(300),
  origin: z.enum(['engine', 'player', 'correction', 'system', 'restore', 'import']),
  operationId: t(120),
  seq: z.number().int().min(0),
});
export type ChangeRecord = z.infer<typeof changeRecordSchema>;
