/**
 * Contratos da biblioteca do universo (etapa 7).
 *
 * Duas metades separadas por construção:
 * 1. **Biblioteca** (`data/lore/*`): referência imutável por versão (`LORE_LIBRARY_VERSION`). Cada
 *    registro tem id estável independente do nome, proveniência (origem, fontes, continuidade,
 *    confiança, verificação), validade temporal e visibilidade. Nunca recebe consequências de
 *    campanha.
 * 2. **Camada da campanha** (`campaign.state.lore`, OPCIONAL e versionada à parte): configuração de
 *    continuidade, divergências da realidade da campanha, descobertas do protagonista e entidades
 *    originais. Campanhas anteriores continuam válidas sem migração (ausente = configuração
 *    derivada das regras da campanha, nenhuma descoberta).
 *
 * Hierarquia de contradições (§55): estado confirmado da campanha > histórico ocorrido > regras do
 * motor > configuração de continuidade > biblioteca canônica > interpretações e estimativas.
 */
import { z } from 'zod';
import { worldMinuteSchema } from './timeSchemas';

export const LORE_STATE_SCHEMA_VERSION = 1;

const t = (max: number) => z.string().max(max);
const tl = (max: number) => z.string().min(1).max(max);

/** Id de entidade da biblioteca: `tipo.nome-estavel` (ex.: `char.hermione-granger`). Nunca o nome exibido. */
export const loreIdSchema = z.string().min(3).max(96).regex(/^[a-z]+\.[a-z0-9][a-z0-9.-]*$/, 'Identificador de lore inválido');
export type LoreId = z.infer<typeof loreIdSchema>;

/* ---------------- Enumerações estáveis (nunca renomear sem migração) ---------------- */

/** Classificação de origem (§5). */
export const ORIGIN_IDS = [
  'canon-literary', // sete livros principais
  'official-supplement', // material oficial complementar compatível
  'film-continuity',
  'game-continuity',
  'alternate-continuity', // ex.: A Criança Amaldiçoada, Animais Fantásticos quando divergem
  'inferred', // dedução coerente a partir das fontes
  'rpg-estimate', // estimativa numérica/temporal do RPG
  'original', // conteúdo original do RPG
  'campaign-created', // criado durante uma campanha (só na camada da campanha)
  'player-custom', // personalizado pelo jogador (só na camada da campanha)
  'unknown',
  'disputed',
] as const;
export type OriginId = (typeof ORIGIN_IDS)[number];

/** Continuidades selecionáveis por campanha (§6). Nenhuma é misturada automaticamente. */
export const CONTINUITY_IDS = ['books', 'supplement', 'fantastic-beasts', 'cursed-child', 'films', 'hogwarts-legacy', 'rpg-original'] as const;
export type ContinuityId = (typeof CONTINUITY_IDS)[number];

export const CONFIDENCE_IDS = ['confirmed', 'probable', 'uncertain', 'disputed', 'unknown'] as const;
export type Confidence = (typeof CONFIDENCE_IDS)[number];

export const VERIFICATION_IDS = ['checked', 'unverified', 'needs-review'] as const;

/** Precisão temporal (§7): datas aproximadas nunca viram exatas. */
export const DATE_PRECISION_IDS = ['day', 'month', 'year', 'approx-year', 'decade', 'century', 'unknown'] as const;
export type DatePrecision = (typeof DATE_PRECISION_IDS)[number];

/**
 * Visibilidade do conhecimento (§16, §54): público, especializado, pessoal, secreto e oculto
 * (somente o motor/narrador; nunca exibido ao jogador nem em pesquisa).
 */
export const LORE_VISIBILITY_IDS = ['public', 'specialist', 'personal', 'secret', 'hidden'] as const;
export type LoreVisibility = (typeof LORE_VISIBILITY_IDS)[number];

/** Estado de implementação de entidades mecânicas (§65). */
export const IMPLEMENTATION_IDS = ['reference', 'structure', 'partial', 'functional', 'experimental', 'unavailable', 'future-stage'] as const;
export type ImplementationStatus = (typeof IMPLEMENTATION_IDS)[number];

export const LORE_KIND_IDS = [
  'character', 'family', 'location', 'institution', 'organization', 'event', 'era', 'spell', 'potion', 'ingredient', 'plant',
  'creature', 'creature-individual', 'artifact', 'wand-wood', 'wand-core', 'wand', 'broom', 'profession', 'discipline',
  'knowledge', 'law', 'culture', 'tradition', 'language', 'sport', 'transport', 'concept',
] as const;
export type LoreKind = (typeof LORE_KIND_IDS)[number];

/* ---------------- Proveniência e tempo ---------------- */

export const loreDateSchema = z.object({
  year: z.number().int().min(-5000).max(9999).nullable(),
  month: z.number().int().min(1).max(12).nullable(),
  day: z.number().int().min(1).max(31).nullable(),
  precision: z.enum(DATE_PRECISION_IDS),
  /** Intervalo plausível em anos quando a precisão não é exata (ex.: "c. 993" → 980–1000). */
  earliestYear: z.number().int().min(-5000).max(9999).nullable(),
  latestYear: z.number().int().min(-5000).max(9999).nullable(),
  origin: z.enum(ORIGIN_IDS),
  note: t(200),
});
export type LoreDate = z.infer<typeof loreDateSchema>;

export const sourceRefSchema = z.object({
  /** Obra do registro `data/lore/sources.ts`. Nunca capítulos, páginas, citações ou links inventados. */
  sourceId: tl(40),
  note: t(200),
});
export type SourceRef = z.infer<typeof sourceRefSchema>;

export const provenanceSchema = z.object({
  origin: z.enum(ORIGIN_IDS),
  sources: z.array(sourceRefSchema).max(12),
  continuity: z.array(z.enum(CONTINUITY_IDS)).min(1).max(7),
  confidence: z.enum(CONFIDENCE_IDS),
  verification: z.enum(VERIFICATION_IDS),
  notes: t(400),
  /** Contradições conhecidas entre fontes/continuidades (registradas, nunca resolvidas em silêncio). */
  contradictions: z.array(z.object({ continuity: z.enum(CONTINUITY_IDS), note: tl(300) })).max(8),
  /** Versão da biblioteca em que o registro entrou/mudou. */
  since: tl(20),
});
export type Provenance = z.infer<typeof provenanceSchema>;

/** Validade temporal (anos do mundo; null = aberto/desconhecido). */
export const validitySchema = z.object({ from: loreDateSchema.nullable(), to: loreDateSchema.nullable() });
export type TemporalValidity = z.infer<typeof validitySchema>;

/**
 * Afirmação (§7): um fato sobre a entidade com visibilidade própria. Segredos têm `public` a partir
 * de quando viram conhecimento público (`publicFrom`) — antes disso nunca aparecem ao jogador.
 */
export const assertionSchema = z.object({
  id: tl(96),
  text: tl(500),
  visibility: z.enum(LORE_VISIBILITY_IDS),
  /** Domínio de quem conhece quando `specialist` (ex.: "potions", "ministry", "hogwarts-staff"). */
  domain: t(40),
  /** Personagens que conhecem quando `personal`/`secret`. */
  knownBy: z.array(loreIdSchema).max(40),
  valid: validitySchema,
  /** A partir de quando vira conhecimento público na referência canônica (null = nunca). */
  publicFrom: loreDateSchema.nullable(),
  provenance: provenanceSchema.partial({ sources: true, contradictions: true, notes: true, verification: true, since: true }).optional(),
});
export type CanonAssertion = z.infer<typeof assertionSchema>;

export const namesSchema = z.object({
  /** Nome localizado (pt-BR) exibido. */
  display: tl(120),
  /** Nome original (inglês) quando diferente. */
  original: t(120),
  aliases: z.array(t(80)).max(16),
  /** Termos extras de pesquisa (sem acentos não é preciso: a pesquisa normaliza). */
  search: z.array(t(60)).max(16),
});

/** Casca comum de toda entidade da biblioteca. */
export const loreEntityBaseSchema = z.object({
  id: loreIdSchema,
  kind: z.enum(LORE_KIND_IDS),
  names: namesSchema,
  /** Descrição ORIGINAL e resumida (nunca trechos de obras protegidas). */
  summary: t(600),
  existence: validitySchema,
  visibility: z.enum(LORE_VISIBILITY_IDS),
  /**
   * Notoriedade pública (§58): 'always' = conhecimento comum da sociedade bruxa enquanto existir;
   * 'none' = só se conhece por descoberta (encontro, aula, leitura); data = público a partir dela.
   */
  fame: z.union([z.literal('always'), z.literal('none'), z.object({ from: loreDateSchema })]),
  provenance: provenanceSchema,
  facts: z.array(assertionSchema).max(40),
  tags: z.array(t(40)).max(24),
  implementation: z.enum(IMPLEMENTATION_IDS),
  /** Etapa futura que dará função mecânica (quando `future-stage`). */
  stage: z.number().int().min(1).max(21).nullable(),
});
export type LoreEntityBase = z.infer<typeof loreEntityBaseSchema>;

/* ---------------- Relações (grafo) ---------------- */

export const RELATION_TYPE_IDS = [
  'parent-of', 'sibling-of', 'spouse-of', 'friend-of', 'rival-of', 'enemy-of', 'colleague-of', 'classmate-of', 'mentor-of',
  'member-of', 'authority-over', 'works-at', 'studied-at', 'head-of', 'founded', 'owns', 'located-in', 'administers',
  'part-of', 'uses-ingredient', 'belongs-to-discipline', 'inhabits', 'involves', 'created', 'guardian-of', 'serves',
] as const;
export type RelationType = (typeof RELATION_TYPE_IDS)[number];

export const loreRelationSchema = z.object({
  id: tl(120),
  type: z.enum(RELATION_TYPE_IDS),
  from: loreIdSchema,
  to: loreIdSchema,
  valid: validitySchema,
  visibility: z.enum(LORE_VISIBILITY_IDS),
  /** Rótulo curto opcional (ex.: "melhores amigos", "padrinho"). */
  label: t(80),
  origin: z.enum(ORIGIN_IDS),
  continuity: z.array(z.enum(CONTINUITY_IDS)).min(1).max(7),
});
export type LoreRelation = z.infer<typeof loreRelationSchema>;

/* ---------------- Camada da campanha (persistida) ---------------- */

export const FIDELITY_MODE_IDS = ['literary', 'expanded', 'alternate', 'sandbox', 'custom'] as const;
export type FidelityMode = (typeof FIDELITY_MODE_IDS)[number];

export const continuityConfigSchema = z.object({
  mode: z.enum(FIDELITY_MODE_IDS),
  /** Continuidades ativas, em ordem de prioridade (a primeira vence em conflito). */
  priority: z.array(z.enum(CONTINUITY_IDS)).min(1).max(7),
  /** Preencher lacunas com estimativas identificadas do RPG. */
  allowEstimates: z.boolean(),
  /** Permitir conteúdo original identificado (do RPG e da campanha). */
  allowOriginal: z.boolean(),
});
export type ContinuityConfig = z.infer<typeof continuityConfigSchema>;

/** Divergência da realidade da campanha sobre uma entidade (§55, §79). Nunca toca a biblioteca. */
export const DIVERGENCE_FIELD_IDS = ['life-status', 'death', 'location', 'residence', 'profession', 'affiliation', 'relation-ended', 'relation-never', 'event-cancelled', 'event-occurred', 'artifact-state', 'owner', 'institution', 'note'] as const;
export const divergenceSchema = z.object({
  id: tl(96),
  entityId: loreIdSchema,
  field: z.enum(DIVERGENCE_FIELD_IDS),
  /** Valor da campanha (texto curto ou id). */
  value: t(200),
  /** Relação afetada (quando `relation-*`). */
  relationId: t(120),
  at: worldMinuteSchema,
  reason: t(300),
  /** Origem do registro: motor, jogador ou narrativa (a IA só por comando validado). */
  source: z.enum(['engine', 'player', 'narrative', 'ai', 'system']),
  operationId: tl(120),
});
export type Divergence = z.infer<typeof divergenceSchema>;

export const DISCOVERY_HOW_IDS = ['witnessed', 'told', 'read', 'investigated', 'deduced', 'rumor', 'met', 'class'] as const;
export const DISCOVERY_BELIEF_IDS = ['confirmed', 'belief', 'rumor', 'suspicion', 'false'] as const;
/** Descoberta (§62): o protagonista passou a conhecer uma entidade ou afirmação. Rumor não vira verdade. */
export const discoverySchema = z.object({
  id: tl(96),
  entityId: loreIdSchema,
  /** Afirmação específica (null = a entidade em si, no nível público). */
  assertionId: t(96).nullable(),
  /** Texto quando a "descoberta" é uma crença/rumor próprio da campanha. */
  text: t(300),
  at: worldMinuteSchema,
  how: z.enum(DISCOVERY_HOW_IDS),
  belief: z.enum(DISCOVERY_BELIEF_IDS),
  confidence: z.number().int().min(0).max(100),
  /** Quem descobriu (id do protagonista ou de entidade). */
  holderId: tl(96),
  context: t(300),
  operationId: tl(120),
});
export type LoreDiscovery = z.infer<typeof discoverySchema>;

/** Entidade original criada na campanha (§48): ids `orig.*`, origem explícita, nunca substitui cânone. */
export const originalEntitySchema = z.object({
  id: z.string().regex(/^orig\.[a-z0-9][a-z0-9.-]*$/).max(96),
  kind: z.enum(LORE_KIND_IDS),
  name: tl(120),
  summary: t(600),
  origin: z.enum(['campaign-created', 'player-custom']),
  proposedBy: z.enum(['player', 'narrative', 'ai']),
  status: z.enum(['accepted', 'proposed', 'rejected']),
  createdAt: worldMinuteSchema,
  visibility: z.enum(LORE_VISIBILITY_IDS),
  operationId: tl(120),
});
export type OriginalEntity = z.infer<typeof originalEntitySchema>;

export const loreStateSchema = z.object({
  schemaVersion: z.literal(LORE_STATE_SCHEMA_VERSION),
  /** Versão da biblioteca usada pela campanha (registrada no início; nunca reescrita em silêncio). */
  libraryVersion: tl(20),
  continuity: continuityConfigSchema,
  /** Preferência de spoilers da Enciclopédia (§59). */
  spoilers: z.enum(['none', 'before-now', 'discovered', 'public', 'full-confirmed']),
  divergences: z.array(divergenceSchema).max(2000),
  discoveries: z.array(discoverySchema).max(5000),
  originals: z.array(originalEntitySchema).max(1000),
  /** Ids da biblioteca já referenciados pela campanha (para migrações/aliases). */
  referenced: z.array(loreIdSchema).max(5000),
  /** Operações já aplicadas (idempotência; janela limitada). */
  processed: z.array(tl(120)).max(400),
});
export type LoreState = z.infer<typeof loreStateSchema>;
