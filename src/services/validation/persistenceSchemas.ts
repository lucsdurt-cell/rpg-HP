/**
 * Contratos da persistência (etapa 5): metadados de campanha, revisões do estado, checkpoints,
 * diário técnico de operações, registros de migração e formato de exportação.
 */
import { z } from 'zod';
import { gameDateSchema } from './dateSchema';
import { campaignIdSchema, recordIdSchema } from './memorySchemas';

/** Versão da estrutura do banco (tabelas/índices). */
export const DB_SCHEMA_VERSION = 1;
/** Versão do formato do arquivo exportado. */
export const EXPORT_FORMAT = 'wwrpg-campaign';
export const EXPORT_FORMAT_VERSION = 1;
/** Versão dos dados canônicos somente leitura (lore chega na etapa 7). */
export const CANON_DATA_VERSION = '0';

export const versionsSchema = z.object({
  app: z.string().max(20),
  /** Esquema da campanha (estado confirmado). */
  schema: z.number().int().min(1),
  /** Regras de progressão/tempo usadas pelo estado atual. */
  rules: z.string().max(20),
  /** Estrutura da memória persistente. */
  memory: z.number().int().min(1),
  canon: z.string().max(20),
});
export type SaveVersions = z.infer<typeof versionsSchema>;

export const INTEGRITY_STATUS_IDS = ['ok', 'warning', 'damaged', 'unknown'] as const;
export type IntegrityStatus = (typeof INTEGRITY_STATUS_IDS)[number];
export const PROBLEM_KIND_IDS = [
  'schema', 'incomplete-migration', 'missing-reference', 'corrupt-record', 'storage', 'interrupted-operation', 'version',
  'checksum', 'duplicate-id', 'chronology', 'contradiction', 'limits',
] as const;
export type ProblemKind = (typeof PROBLEM_KIND_IDS)[number];

export const integrityProblemSchema = z.object({
  kind: z.enum(PROBLEM_KIND_IDS),
  severity: z.enum(['info', 'warning', 'error']),
  message: z.string().max(400),
  ref: z.string().max(140),
});
export type IntegrityProblem = z.infer<typeof integrityProblemSchema>;

export const integrityReportSchema = z.object({
  status: z.enum(INTEGRITY_STATUS_IDS),
  checkedAt: z.string().max(40),
  problems: z.array(integrityProblemSchema).max(200),
  counts: z.record(z.string(), z.number().int().min(0)),
});
export type IntegrityReport = z.infer<typeof integrityReportSchema>;

/** Política de salvamento (§18), derivada de `settings.rules.saving` e ajustável no modo personalizado. */
export const SAVE_MODE_IDS = ['free', 'restricted', 'hardcore', 'custom'] as const;
export type SaveMode = (typeof SAVE_MODE_IDS)[number];
export const savePolicySchema = z.object({
  mode: z.enum(SAVE_MODE_IDS),
  manualSaves: z.boolean(),
  /** Restaurações voluntárias permitidas (null = ilimitadas). */
  restoreLimit: z.number().int().min(0).max(1000).nullable(),
  restoresUsed: z.number().int().min(0),
  branches: z.boolean(),
  retention: z.object({
    autoCheckpoints: z.number().int().min(1).max(50),
    backups: z.number().int().min(1).max(50),
    /** Orçamento aproximado (bytes) para checkpoints não fixados. */
    budgetBytes: z.number().int().min(1_000_000).max(2_000_000_000),
  }),
});
export type SavePolicy = z.infer<typeof savePolicySchema>;

export const CAMPAIGN_LIFECYCLE_IDS = ['active', 'archived', 'damaged'] as const;
/** Metadados resumidos (cartões; nunca exigem carregar a campanha inteira). */
export const campaignMetaSchema = z.object({
  id: campaignIdSchema,
  name: z.string().min(1).max(120),
  lifecycle: z.enum(CAMPAIGN_LIFECYCLE_IDS),
  /** Encerramento narrativo futuro (morte natural, conclusão) — etapa 19. */
  ended: z.enum(['no', 'death', 'concluded']),
  protagonistId: recordIdSchema,
  protagonistName: z.string().max(160),
  portrait: z.object({ kind: z.string().max(20), presetId: z.string().max(80), uploadKey: z.string().max(80) }),
  house: z.string().max(20).nullable(),
  eraLabel: z.string().max(120),
  startDate: gameDateSchema,
  currentDate: gameDateSchema,
  age: z.number().int().min(0).max(2000).nullable(),
  rank: z.string().max(40),
  attributeTotal: z.number().int().min(0),
  createdAt: z.string().max(40),
  updatedAt: z.string().max(40),
  lastSavedAt: z.string().max(40),
  /** Tempo de jogo em ms com a aba visível (aproximação local). */
  playTimeMs: z.number().int().min(0),
  chapters: z.number().int().min(0),
  versions: versionsSchema,
  integrity: z.object({ status: z.enum(INTEGRITY_STATUS_IDS), checkedAt: z.string().max(40), summary: z.string().max(300) }),
  /** Revisão atual do estado (controle de concorrência). */
  revision: z.number().int().min(0),
  /** Próximo número de sequência da memória. */
  memorySeq: z.number().int().min(0),
  policy: savePolicySchema,
  branch: z.object({ fromCampaignId: campaignIdSchema, fromCheckpointId: recordIdSchema, fromName: z.string().max(160), at: z.string().max(40) }).nullable(),
  sizeBytes: z.number().int().min(0),
});
export type CampaignMeta = z.infer<typeof campaignMetaSchema>;

export const CHECKPOINT_KIND_IDS = ['manual', 'auto', 'creation', 'pre-advance', 'post-advance', 'period', 'pre-restore', 'pre-migration', 'pre-import', 'pre-delete'] as const;
export type CheckpointKind = (typeof CHECKPOINT_KIND_IDS)[number];
/** Tipos considerados backups técnicos (existem mesmo em hardcore). */
export const BACKUP_KINDS: readonly CheckpointKind[] = ['pre-restore', 'pre-migration', 'pre-import', 'pre-delete'];

/** Cabeçalho do checkpoint (lista leve). O conteúdo fica em `checkpointBlobs`. */
export const checkpointSchema = z.object({
  campaignId: campaignIdSchema,
  id: recordIdSchema,
  kind: z.enum(CHECKPOINT_KIND_IDS),
  name: z.string().min(1).max(120),
  description: z.string().max(600),
  pinned: z.boolean(),
  createdAt: z.string().max(40),
  worldDate: gameDateSchema,
  worldMinute: z.number().int(),
  chapter: z.number().int().min(0),
  protagonistName: z.string().max(160),
  rank: z.string().max(40),
  location: z.string().max(160),
  versions: versionsSchema,
  revision: z.number().int().min(0),
  memorySeq: z.number().int().min(0),
  /** Integridade do conteúdo (detecção de corrupção acidental, não de adulteração). */
  checksum: z.string().max(40),
  encoding: z.enum(['json', 'gzip']),
  sizeBytes: z.number().int().min(0),
  counts: z.record(z.string(), z.number().int().min(0)),
});
export type Checkpoint = z.infer<typeof checkpointSchema>;

export const OPERATION_STATE_IDS = ['prepared', 'processing', 'committed', 'cancelled', 'rejected', 'interrupted'] as const;
export type OperationState = (typeof OPERATION_STATE_IDS)[number];
/** Diário técnico (§20) — consistência, diagnóstico e recuperação; não é o diário narrativo. */
export const operationRecordSchema = z.object({
  campaignId: campaignIdSchema,
  id: z.string().min(1).max(140),
  type: z.string().min(1).max(60),
  state: z.enum(OPERATION_STATE_IDS),
  worldMinute: z.number().int().nullable(),
  realAt: z.string().max(40),
  updatedAt: z.string().max(40),
  versions: versionsSchema,
  revisionBefore: z.number().int().min(0),
  revisionAfter: z.number().int().min(0).nullable(),
  refs: z.array(z.string().max(140)).max(40),
  result: z.string().max(400),
  /** Chave de idempotência (a mesma operação nunca é confirmada duas vezes). */
  idempotencyKey: z.string().max(140),
});
export type OperationRecord = z.infer<typeof operationRecordSchema>;

export const migrationRecordSchema = z.object({
  id: z.string().min(1).max(140),
  campaignId: campaignIdSchema,
  kind: z.enum(['campaign-schema', 'storage-move', 'memory-schema']),
  from: z.string().max(40),
  to: z.string().max(40),
  at: z.string().max(40),
  status: z.enum(['done', 'failed']),
  backupId: z.string().max(140).nullable(),
  message: z.string().max(400),
});
export type MigrationRecord = z.infer<typeof migrationRecordSchema>;
