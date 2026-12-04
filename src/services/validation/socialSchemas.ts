/**
 * Camada SOCIAL da campanha (etapa 9): `campaign.state.social`, OPCIONAL e versionada à parte
 * (`SOCIAL_SCHEMA_VERSION`). Campanhas anteriores continuam válidas sem migração: ausente = o estado
 * é criado na primeira sincronização a partir da data atual (relações pré-existentes do cânone e
 * NPCs vivos), sem inventar acontecimentos passados.
 *
 * Tudo é compacto e limitado (NPCs não relevantes existem só como coortes agregadas). Valores
 * numéricos são inteiros 0–100 (exceto horas). Definições estáticas ficam em `data/npc/*`.
 */
import { z } from 'zod';
import { ATTRIBUTE_IDS } from '@/types/creationEnums';
import { KNOWLEDGE_AREA_IDS } from '@/data/rules/knowledgeAreas';
import {
  BELIEF_IDS, BOND_TAG_IDS, DIMENSION_IDS, EMOTION_IDS, GOAL_STATUS_IDS, NEED_IDS, PROMISE_STATE_IDS, REPUTATION_CONTEXT_IDS, SIM_LEVEL_IDS, TRAIT_IDS,
} from '@/data/npc/vocabulary';
import { worldMinuteSchema } from './timeSchemas';

export const SOCIAL_SCHEMA_VERSION = 1;

const t = (max: number) => z.string().max(max);
const tl = (max: number) => z.string().min(1).max(max);
const pct = z.number().int().min(0).max(100);
const signed = z.number().int().min(-100).max(100);

export const INTERACTION_KIND_IDS = ['chat', 'study-together', 'play', 'joke', 'help', 'deep-talk', 'compete', 'argue', 'tease', 'work', 'teach', 'apologize'] as const;
export type InteractionKind = (typeof INTERACTION_KIND_IDS)[number];

export const SOCIAL_EVENT_KIND_IDS = [
  'interaction', 'friendship', 'rivalry', 'conflict', 'reconciliation', 'romance', 'breakup', 'goal', 'progress', 'group', 'rumor', 'promise', 'secret',
  'history', 'mentorship', 'milestone', 'emotion',
] as const;
export const MEMORY_KIND_IDS = ['interaction', 'conflict', 'promise', 'secret', 'event', 'milestone', 'rumor', 'help', 'romance', 'group'] as const;
export const NPC_ROLE_IDS = ['student', 'teacher', 'headmaster', 'staff', 'parent', 'worker', 'shopkeeper', 'official', 'researcher', 'retired'] as const;
export const SCHEDULE_IDS = ['student', 'teacher', 'headmaster', 'school-staff', 'worker', 'shopkeeper', 'home-parent', 'child-home', 'retired'] as const;
export const PROPOSAL_KIND_IDS = ['invite', 'ask-help', 'confide', 'conflict', 'romance', 'group-invite'] as const;

export const socialConfigSchema = z.object({
  npcAutonomyEnabled: z.boolean(),
  npcDecisionMode: z.literal('utility_based'),
  npcIndependentProgression: z.boolean(),
  npcIndependentRelationships: z.boolean(),
  npcIndependentGoals: z.boolean(),
  npcMemoryEnabled: z.boolean(),
  npcIndividualKnowledge: z.boolean(),
  npcEmotionsEnabled: z.boolean(),
  npcRoutineSimulation: z.boolean(),
  npcRumorPropagation: z.boolean(),
  npcRelationshipAsymmetry: z.boolean(),
  npcSimulationResolution: z.enum(['adaptive', 'detailed', 'light']),
  npcDetailedSimulation: z.enum(['relevance_based', 'canon_only', 'minimal']),
  romanceEnabled: z.boolean(),
  /** Nunca pode ser desligado (§62). */
  ageAppropriateRelationships: z.literal(true),
  showHiddenRelationshipValues: z.boolean(),
  showPrivateNpcKnowledge: z.boolean(),
  socialReports: z.enum(['milestone_based', 'all', 'none']),
});
export type SocialConfig = z.infer<typeof socialConfigSchema>;

export const npcEmotionSchema = z.object({ id: z.enum(EMOTION_IDS), intensity: pct, at: worldMinuteSchema, cause: t(120) });
export type NpcEmotion = z.infer<typeof npcEmotionSchema>;

export const npcGoalSchema = z.object({
  id: tl(64),
  status: z.enum(GOAL_STATUS_IDS),
  priority: pct,
  /** Horas de atividade investidas (progresso real, não por decreto). */
  progress: z.number().finite().min(0).max(100_000),
  since: worldMinuteSchema,
  reason: t(160),
  partners: z.array(tl(96)).max(6),
});
export type NpcGoal = z.infer<typeof npcGoalSchema>;

export const npcMemorySchema = z.object({
  id: tl(80),
  at: worldMinuteSchema,
  kind: z.enum(MEMORY_KIND_IDS),
  about: z.array(tl(96)).max(4),
  text: t(240),
  importance: pct,
  /** Nitidez: detalhes triviais se apagam; o essencial permanece (§90). */
  clarity: pct,
  valence: signed,
});
export type NpcMemory = z.infer<typeof npcMemorySchema>;

export const npcBeliefSchema = z.object({ key: tl(96), level: z.enum(BELIEF_IDS), at: worldMinuteSchema, via: t(60), source: t(96).nullable() });
export type NpcBelief = z.infer<typeof npcBeliefSchema>;

export const npcKnowledgeSchema = z.object({
  area: z.enum(KNOWLEDGE_AREA_IDS),
  subject: z.string().min(1).max(64).regex(/^[a-z0-9][a-z0-9-]*$/),
  theory: z.number().int().min(0).max(1e10),
  practice: z.number().int().min(0).max(1e10),
});

export const generatedNpcSchema = z.object({
  name: tl(80),
  gender: z.enum(['m', 'f', 'x']),
  house: z.enum(['gryffindor', 'hufflepuff', 'ravenclaw', 'slytherin']).nullable(),
  birthYear: z.number().int().min(1000).max(3000),
  entryYear: z.number().int().min(1000).max(3000).nullable(),
  role: z.enum(NPC_ROLE_IDS),
  schedule: z.enum(SCHEDULE_IDS),
  interests: z.array(t(24)).max(4),
  traits: z.partialRecord(z.enum(TRAIT_IDS), pct),
});
export type GeneratedNpc = z.infer<typeof generatedNpcSchema>;

export const npcInstanceSchema = z.object({
  id: tl(96),
  /** Pessoa da população procedural (null = personagem da biblioteca de lore). */
  generated: generatedNpcSchema.nullable(),
  level: z.enum(SIM_LEVEL_IDS),
  relevance: pct,
  /** Mudança gradual de personalidade acumulada (limitada por `maxTraitDrift`). */
  drift: z.partialRecord(z.enum(TRAIT_IDS), z.number().int().min(-30).max(30)),
  emotions: z.array(npcEmotionSchema).max(8),
  needs: z.partialRecord(z.enum(NEED_IDS), pct),
  goals: z.array(npcGoalSchema).max(8),
  /** Atributos em unidades de ponto fixo (×10 000), como os do protagonista. */
  attrs: z.partialRecord(z.enum(ATTRIBUTE_IDS), z.number().int().min(0).max(1e9)),
  knowledge: z.array(npcKnowledgeSchema).max(40),
  memories: z.array(npcMemorySchema).max(40),
  beliefs: z.array(npcBeliefSchema).max(40),
  secretsKnown: z.array(tl(64)).max(20),
  reputation: z.partialRecord(z.enum(REPUTATION_CONTEXT_IDS), signed),
  last: z.object({ activity: tl(64), place: tl(32), at: worldMinuteSchema, with: z.array(tl(96)).max(4), why: t(240).optional() }).nullable(),
  /** Horas acumuladas por atividade (estatística, para a ficha e os objetivos). */
  hours: z.record(z.string().max(64), z.number().finite().min(0).max(1e7)),
  /** Treino livre ainda não aplicado pelo motor de progressão (aplicado em blocos semanais). */
  pending: z.array(z.object({ activity: tl(64), subject: t(64).nullable(), hours: z.number().finite().min(0).max(400) })).max(24),
  progressedUntil: worldMinuteSchema,
  /** Operações de progressão já aplicadas (idempotência). */
  lastProgressOp: t(120),
});
export type NpcInstance = z.infer<typeof npcInstanceSchema>;

export const socialEdgeSchema = z.object({
  from: tl(96),
  to: tl(96),
  /** Dimensões 0–100 com uma casa decimal (mudanças pequenas acumulam em vez de sumir no arredondamento). */
  dims: z.partialRecord(z.enum(DIMENSION_IDS), z.number().finite().min(0).max(100)),
  tags: z.array(z.enum(BOND_TAG_IDS)).max(8),
  /** Estabilidade consolidada (§56): protege contra afastamento. */
  bond: z.number().finite().min(0).max(100),
  since: worldMinuteSchema,
  lastContact: worldMinuteSchema,
  /** Semana (índice) do contador de ganhos (rendimento decrescente, teto semanal). */
  week: z.number().int().min(0),
  weekGain: z.number().finite().min(0).max(1000),
  weekCounts: z.record(z.string().max(24), z.number().int().min(0).max(1000)),
});
export type SocialEdge = z.infer<typeof socialEdgeSchema>;

export const socialEventSchema = z.object({
  id: tl(80),
  at: worldMinuteSchema,
  kind: z.enum(SOCIAL_EVENT_KIND_IDS),
  actors: z.array(tl(96)).max(6),
  text: t(400),
  visibility: z.enum(['public', 'private', 'secret']),
  importance: pct,
  /** O protagonista viu, ouviu ou participou (só então aparece no diário dele). */
  knownBySelf: z.boolean(),
});
export type SocialEvent = z.infer<typeof socialEventSchema>;

export const rumorSchema = z.object({
  id: tl(80),
  key: tl(96),
  text: t(240),
  origin: tl(96),
  /** Verdade (motor); quem ouve nunca sabe disso, só da credibilidade. */
  truth: z.boolean(),
  credibility: pct,
  about: z.array(tl(96)).max(4),
  holders: z.array(z.object({ id: tl(96), at: worldMinuteSchema, level: z.enum(BELIEF_IDS) })).max(400),
  startedAt: worldMinuteSchema,
  distortions: z.number().int().min(0).max(20),
  active: z.boolean(),
});
export type Rumor = z.infer<typeof rumorSchema>;

export const socialPromiseSchema = z.object({
  id: tl(80),
  from: tl(96),
  to: tl(96),
  text: tl(240),
  importance: z.union([z.literal(1), z.literal(2), z.literal(3)]),
  state: z.enum(PROMISE_STATE_IDS),
  madeAt: worldMinuteSchema,
  due: worldMinuteSchema.nullable(),
  resolvedAt: worldMinuteSchema.nullable(),
  justification: t(200),
});
export type SocialPromise = z.infer<typeof socialPromiseSchema>;

export const socialGroupSchema = z.object({
  id: tl(80),
  name: tl(80),
  purpose: t(200),
  kind: z.enum(['friends', 'study', 'club', 'team', 'research', 'organization', 'family', 'alliance', 'project']),
  members: z.array(z.object({ id: tl(96), role: t(40), since: worldMinuteSchema })).max(60),
  cohesion: pct,
  status: z.enum(['active', 'dissolved']),
  goal: t(64).nullable(),
  progress: z.number().finite().min(0).max(1e6),
  formedAt: worldMinuteSchema,
  dissolvedAt: worldMinuteSchema.nullable(),
  origin: z.enum(['canon', 'campaign']),
  visibility: z.enum(['public', 'secret']),
});
export type SocialGroup = z.infer<typeof socialGroupSchema>;

export const cohortSchema = z.object({ count: z.number().int().min(0).max(10_000), mood: signed, cohesion: pct });

export const socialProposalSchema = z.object({
  id: tl(80),
  at: worldMinuteSchema,
  kind: z.enum(PROPOSAL_KIND_IDS),
  npcId: tl(96),
  text: tl(400),
  expiresAt: worldMinuteSchema,
  resolved: z.boolean(),
});
export type SocialProposal = z.infer<typeof socialProposalSchema>;

export const socialReportSchema = z.object({
  from: worldMinuteSchema,
  to: worldMinuteSchema,
  days: z.number().int().min(0),
  mode: z.enum(['daily', 'weekly']),
  detailed: z.number().int().min(0),
  intermediate: z.number().int().min(0),
  aggregate: z.number().int().min(0),
  events: z.number().int().min(0),
  decisions: z.number().int().min(0),
  notes: z.array(t(200)).max(10),
});
export type SocialReport = z.infer<typeof socialReportSchema>;

export const socialStateSchema = z.object({
  schemaVersion: z.literal(SOCIAL_SCHEMA_VERSION),
  rulesVersion: tl(20),
  config: socialConfigSchema,
  /** Id do protagonista nas relações (nós do grafo). */
  selfId: tl(96),
  initializedAt: worldMinuteSchema,
  /** Até onde a vida social foi simulada (o relógio é o da etapa 4). */
  evaluatedUntil: worldMinuteSchema,
  backlog: z.boolean(),
  npcs: z.record(z.string().max(96), npcInstanceSchema),
  edges: z.array(socialEdgeSchema).max(6000),
  events: z.array(socialEventSchema).max(2000),
  rumors: z.array(rumorSchema).max(300),
  promises: z.array(socialPromiseSchema).max(400),
  groups: z.record(z.string().max(80), socialGroupSchema),
  /** População agregada: `casa:anoDeIngresso` → coorte (§117). */
  cohorts: z.record(z.string().max(40), cohortSchema),
  proposals: z.array(socialProposalSchema).max(6),
  reports: z.array(socialReportSchema).max(12),
  /** Ações históricas autônomas já tentadas: id → minuto. */
  historyActions: z.record(z.string().max(96), worldMinuteSchema),
  processed: z.array(tl(120)).max(400),
  seq: z.number().int().min(0),
});
export type SocialState = z.infer<typeof socialStateSchema>;

/* ---------------- Comandos ---------------- */

const common = { operationId: tl(120), at: worldMinuteSchema };

export const socialCommandSchema = z.discriminatedUnion('type', [
  /** Interação do protagonista com um NPC (efeito proporcional, com teto e rendimento decrescente). */
  z.object({ type: z.literal('interact'), ...common, npcId: tl(96), kind: z.enum(INTERACTION_KIND_IDS), note: t(200).optional() }),
  /** Contar algo que o protagonista SABE (linha temporal) a um NPC. */
  z.object({ type: z.literal('tell'), ...common, npcId: tl(96), key: tl(96) }),
  z.object({ type: z.literal('promise'), ...common, npcId: tl(96), text: tl(240), importance: z.union([z.literal(1), z.literal(2), z.literal(3)]), dueDays: z.number().int().min(1).max(3650).nullable() }),
  z.object({ type: z.literal('resolve-promise'), ...common, promiseId: tl(80), outcome: z.enum(['kept', 'broken', 'renegotiated', 'unfeasible']), justification: t(200) }),
  z.object({ type: z.literal('ask-out'), ...common, npcId: tl(96) }),
  z.object({ type: z.literal('respond-proposal'), ...common, proposalId: tl(80), accept: z.boolean() }),
  z.object({ type: z.literal('form-group'), ...common, name: tl(80), purpose: t(200), members: z.array(tl(96)).min(1).max(12) }),
  z.object({ type: z.literal('leave-group'), ...common, groupId: tl(80) }),
  z.object({ type: z.literal('set-config'), ...common, patch: socialConfigSchema.partial() }),
  z.object({ type: z.literal('query'), topic: z.enum(['npc', 'relations', 'groups', 'promises']), npcId: t(96).optional() }),
]);
export type SocialCommand = z.infer<typeof socialCommandSchema>;
export type SocialCommandSource = 'player' | 'narrative' | 'engine' | 'ai' | 'test';

/** A IA nunca altera relações, emoções, objetivos ou conhecimento: só consulta (§139). */
export const AI_ALLOWED_SOCIAL_COMMANDS = ['query'] as const;
