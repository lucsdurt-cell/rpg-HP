/**
 * Estado mecânico persistido de um personagem (etapa 3). Fonte única de verdade:
 *  - valores derivados (efetivo, total, rank, energia/saúde máximas, avaliações) NUNCA são salvos;
 *  - atributos em ponto fixo inteiro (1 ponto = 10 000 unidades);
 *  - energia, saúde e fadiga em centésimos inteiros;
 *  - "sem limite" é `null`, nunca Infinity.
 * Valores iniciais, talentos, afinidades e potencial continuam no registro de criação do
 * protagonista e são lidos dali (sem duplicação).
 */
import { z } from 'zod';
import { ATTRIBUTE_IDS } from '@/types/creationEnums';
import { AttributeRules, FIXED_SCALE } from '@/data/rules/mechanicsRules';
import { EXPERIENCE_CATEGORY_IDS, KNOWLEDGE_AREA_IDS } from '@/data/rules/knowledgeAreas';
import { EVIDENCE_KIND_IDS, EVIDENCE_LEVEL_IDS } from '@/data/rules/rankRules';
import { gameDateSchema } from './dateSchema';

export const MECHANICS_SCHEMA_VERSION = 1;

const id = z.string().min(1).max(96).regex(/^[a-z0-9][a-z0-9:._-]*$/i, 'Identificador inválido');
const label = z.string().max(160);
const finite = z.number().finite();
const centi = (max: number) => z.number().int().min(0).max(max);
const units = z.number().int().min(0).max(AttributeRules.techMax * FIXED_SCALE);

export const attributeIdSchema = z.enum(ATTRIBUTE_IDS);

export const attributeStateSchema = z.object({
  /** Valor base consolidado em unidades de ponto fixo. */
  units,
  /** Esforço pendente de consolidação (unidades de esforço × 10 000). */
  pending: z.number().int().min(0).max(1e12),
});

export const MODIFIER_KIND_IDS = [
  'permanent', 'temporary', 'conditional', 'equipment', 'potion', 'enchantment', 'injury', 'fatigue', 'environment', 'talent', 'training', 'deconditioning',
] as const;
export const MODIFIER_OPERATION_IDS = ['add', 'subtract', 'multiply', 'min', 'max', 'override'] as const;
export const STACKING_IDS = ['none', 'refresh', 'highest', 'limited', 'independent', 'replace'] as const;

export const modifierSchema = z.object({
  id,
  /** Origem obrigatória (impede modificador sem fonte e aplicação duplicada). */
  sourceId: id,
  kind: z.enum(MODIFIER_KIND_IDS),
  /** Atributo ou capacidade derivada ('energyMax', 'healthMax', 'learning'). */
  target: z.union([attributeIdSchema, z.enum(['energyMax', 'healthMax', 'learning'])]),
  operation: z.enum(MODIFIER_OPERATION_IDS),
  value: finite,
  /** Duração em horas de jogo (null = até remoção). */
  remainingHours: z.number().min(0).max(1e7).nullable(),
  condition: z.string().max(120).nullable(),
  stacking: z.enum(STACKING_IDS),
  stackLimit: z.number().int().min(1).max(10),
  stacks: z.number().int().min(1).max(10),
  priority: z.number().int().min(-100).max(100),
  status: z.enum(['active', 'suspended', 'expired']),
  /** Substituição só é aplicada quando explicitamente autorizada. */
  authorizedOverride: z.boolean(),
  label,
});
export type Modifier = z.infer<typeof modifierSchema>;

export const injurySchema = z.object({
  id,
  severity: z.enum(['minor', 'moderate', 'severe', 'critical']),
  description: label,
  sourceId: id,
});

export const vitalsSchema = z.object({
  energyCenti: centi(1e10),
  healthCenti: centi(1e10),
  fatigue: z.object({ physical: centi(10_000), mental: centi(10_000), magical: centi(10_000) }),
  sustained: z.array(z.object({ id, label, energyCenti: centi(1e10) })).max(16),
  injuries: z.array(injurySchema).max(32),
  conditions: z.array(z.object({ id, label, sourceId: id })).max(32),
});
export type VitalsState = z.infer<typeof vitalsSchema>;

export const knowledgeRecordSchema = z.object({
  id,
  area: z.enum(KNOWLEDGE_AREA_IDS),
  subject: z.string().min(1).max(64).regex(/^[a-z0-9][a-z0-9-]*$/),
  theoryUnits: z.number().int().min(0).max(1e10),
  practiceUnits: z.number().int().min(0).max(1e10),
  experienceHours: z.number().min(0).max(1e7),
  acquiredAt: gameDateSchema.nullable(),
  source: z.string().max(120),
  prerequisites: z.array(id).max(10),
});
export type KnowledgeRecord = z.infer<typeof knowledgeRecordSchema>;

export const PARTICIPATION_IDS = ['none', 'observer', 'minor', 'active', 'decisive'] as const;
export const OUTCOME_IDS = ['failure', 'partial', 'success', 'exceptional'] as const;

export const experienceRecordSchema = z.object({
  id,
  category: z.enum(EXPERIENCE_CATEGORY_IDS),
  situation: z.string().max(120),
  complexity: z.number().int().min(1).max(5),
  participation: z.enum(PARTICIPATION_IDS),
  outcome: z.enum(OUTCOME_IDS),
  learning: z.string().max(240),
  eventRef: z.string().max(120),
  /** Pontos em centésimos (registros agrupados de treino somam horas). */
  pointsCenti: z.number().int().min(0).max(1e12),
  date: gameDateSchema.nullable(),
});
export type ExperienceRecord = z.infer<typeof experienceRecordSchema>;

export const evidenceSchema = z.object({
  id,
  kind: z.enum(EVIDENCE_KIND_IDS),
  level: z.enum(EVIDENCE_LEVEL_IDS),
  area: z.enum(KNOWLEDGE_AREA_IDS).nullable(),
  description: label,
  /** Somente regras do motor podem verificar evidências (nunca a IA). */
  verifiedBy: z.literal('engine-rule'),
  sourceRef: z.string().min(1).max(120),
  date: gameDateSchema.nullable(),
});
export type RankEvidence = z.infer<typeof evidenceSchema>;

export const METHOD_STEP_IDS = ['observation', 'theory', 'guidance', 'execution', 'analysis', 'correction', 'optimization', 'consolidation'] as const;
export const trainingMethodSchema = z.object({
  id,
  name: z.string().min(1).max(80),
  objectives: z.array(z.string().max(120)).max(8),
  steps: z.array(z.enum(METHOD_STEP_IDS)).min(1).max(12),
  activityMix: z.record(z.string(), z.number().min(0).max(1)),
  intensity: z.enum(['light', 'moderate', 'intense', 'extreme']),
  requirements: z.array(z.string().max(80)).max(8),
  restStrategy: z.enum(['none', 'regular', 'planned']),
  reviewStrategy: z.enum(['none', 'regular', 'spaced']),
  evaluationStrategy: z.enum(['none', 'self', 'mentor', 'measured']),
  /** Eficiência observada (média de ganho por hora), calculada pelo motor. */
  observedEfficiency: z.number().min(0).max(1e6).nullable(),
  results: z.array(z.object({ operationId: id, gainPerHour: z.number().min(0).max(1e6) })).max(20),
});
export type TrainingMethod = z.infer<typeof trainingMethodSchema>;

export const EVENT_TYPE_IDS = [
  'attribute-developed', 'numeric-tier-reached', 'rank-consolidated', 'limit-reached', 'talent-manifested', 'energy-consumed',
  'energy-recovered', 'fatigue-accumulated', 'fatigue-reduced', 'modifier-applied', 'modifier-removed', 'modifier-expired',
  'knowledge-consolidated', 'experience-recorded', 'training-completed', 'training-failed', 'injury', 'action-performed',
  'rules-changed', 'period-summary', 'luck-shift', 'evidence-registered', 'progress-consolidated', 'deconditioning',
] as const;
export type ProgressionEventType = (typeof EVENT_TYPE_IDS)[number];

export const progressionEventSchema = z.object({
  id,
  characterId: id,
  type: z.enum(EVENT_TYPE_IDS),
  origin: z.string().max(80),
  worldDate: gameDateSchema.nullable(),
  before: z.record(z.string(), z.union([finite, z.string()])),
  after: z.record(z.string(), z.union([finite, z.string()])),
  reason: z.string().max(240),
  rulesVersion: z.string().max(20),
  operationId: z.string().max(96),
  /** Quantidade de ocorrências agrupadas (sumarização). */
  count: z.number().int().min(1),
});
export type ProgressionEvent = z.infer<typeof progressionEventSchema>;

export const rulesConfigSchema = z.object({
  progressionSpeed: z.number().min(0.1).max(3),
  fatigueScale: z.number().min(0.3).max(2),
  recoveryScale: z.number().min(0.3).max(2),
  riskScale: z.number().min(0).max(3),
  prerequisiteRigor: z.enum(['lenient', 'normal', 'strict']),
});
export type MechanicsRulesConfig = z.infer<typeof rulesConfigSchema>;

export const characterMechanicsSchema = z.object({
  schemaVersion: z.literal(MECHANICS_SCHEMA_VERSION),
  characterId: id,
  rulesVersion: z.string().max(20),
  rulesConfig: rulesConfigSchema,
  rulesHistory: z
    .array(z.object({ operationId: id, date: gameDateSchema.nullable(), before: rulesConfigSchema, after: rulesConfigSchema, reason: label }))
    .max(50),
  /** Limites individuais por atributo (substituem o teto do potencial). null = sem limite explícito. */
  ceilingOverrides: z.partialRecord(attributeIdSchema, z.number().int().min(1).max(AttributeRules.techMax).nullable()),
  learningSpeed: z.number().min(0.5).max(1.5),
  attributes: z.record(attributeIdSchema, attributeStateSchema),
  modifiers: z.array(modifierSchema).max(64),
  vitals: vitalsSchema,
  familiarity: z.record(z.string(), z.object({ load: z.number().min(0).max(1e6), lastDifficulty: z.number().min(0).max(AttributeRules.techMax) })),
  knowledge: z.array(knowledgeRecordSchema).max(500),
  experience: z.array(experienceRecordSchema).max(500),
  evidence: z.array(evidenceSchema).max(200),
  methods: z.array(trainingMethodSchema).max(20),
  history: z.object({
    snapshots: z.array(z.object({ seq: z.number().int().min(0), date: gameDateSchema.nullable(), values: z.record(attributeIdSchema, z.number().int().min(0)) })).max(200),
    rankChanges: z.array(z.object({ seq: z.number().int().min(0), date: gameDateSchema.nullable(), from: z.string(), to: z.string(), kind: z.enum(['numeric', 'consolidated']) })).max(50),
  }),
  events: z.array(progressionEventSchema).max(200),
  processedOperations: z.array(z.string().max(96)).max(250),
  /** Estado dos geradores determinísticos (mecânico e narrativo). Visual nunca é persistido. */
  rng: z.object({ mechanical: z.number().int().min(0).max(4294967295), narrative: z.number().int().min(0).max(4294967295) }),
  seq: z.number().int().min(0),
});
export type CharacterMechanics = z.infer<typeof characterMechanicsSchema>;
