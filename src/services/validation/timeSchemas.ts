/**
 * Contratos persistidos do motor temporal (etapa 4). Fonte única de verdade do tempo do mundo:
 * `TimeState.clock.now` (minutos absolutos, calendário gregoriano proléptico). Nada aqui usa o
 * relógio real; `createdAt` técnicos ficam fora deste estado.
 *
 * Princípios: identificadores estáveis (nunca nomes como chave), definições separadas das
 * ocorrências (rotinas não pré-geram ocorrências), textos personalizados são dados puros,
 * números sempre finitos e limitados.
 */
import { z } from 'zod';
import { ATTRIBUTE_IDS } from '@/types/creationEnums';
import { KNOWLEDGE_AREA_IDS } from '@/data/rules/knowledgeAreas';
import { RELEVANCE_IDS, SchedulingRules, AggregationRules, ProjectRules, RoutineRules } from '@/data/rules/timeRules';
import { isWorldMinute } from '@/engine/time/calendar';

export const TIME_SCHEMA_VERSION = 1;

export const timeId = z.string().min(1).max(96).regex(/^[a-z0-9][a-z0-9:._-]*$/i, 'Identificador inválido');
const text = (max: number) => z.string().max(max);
export const worldMinuteSchema = z.number().int().refine(isWorldMinute, { message: 'Instante fora do calendário suportado' });
const dayMinute = z.number().int().min(0).max(1439);

export const relevanceSchema = z.enum(RELEVANCE_IDS);
export const PRIORITY_IDS = ['mandatory', 'very-high', 'high', 'normal', 'low', 'optional'] as const;
export const prioritySchema = z.enum(PRIORITY_IDS);
export type Priority = z.infer<typeof prioritySchema>;
export const PRIORITY_WEIGHT: Record<Priority, number> = { mandatory: 6, 'very-high': 5, high: 4, normal: 3, low: 2, optional: 1 };

export const INTENSITY_IDS = RoutineRules.intensities;
const intensity = z.enum(INTENSITY_IDS);
const quality = z.enum(['poor', 'adequate', 'good', 'excellent']);
const guidance = z.enum(['none', 'peer', 'teacher', 'master']);
const resourcesLevel = z.enum(['none', 'basic', 'good', 'excellent']);
const environment = z.enum(['adverse', 'normal', 'favorable']);

/* ---------- Recorrência ---------- */
export const recurrencePatternSchema = z.discriminatedUnion('kind', [
  z.object({ kind: z.literal('daily') }),
  /** Dias da semana específicos (0 = domingo). Dias úteis = [1..5]; fins de semana = [0, 6]. */
  z.object({ kind: z.literal('weekdays'), days: z.array(z.number().int().min(0).max(6)).min(1).max(7) }),
  /** Semanal (1) ou quinzenal (2) a partir da semana de início. */
  z.object({ kind: z.literal('weekly'), interval: z.number().int().min(1).max(52), weekday: z.number().int().min(0).max(6) }),
  /** Mensal: dia do mês (ajustado ao último dia válido). */
  z.object({ kind: z.literal('monthly'), dayOfMonth: z.number().int().min(1).max(31) }),
  z.object({ kind: z.literal('yearly'), month: z.number().int().min(1).max(12), day: z.number().int().min(1).max(31) }),
  z.object({ kind: z.literal('interval'), everyDays: z.number().int().min(1).max(3650) }),
  /**
   * Ciclo de N dias contado a partir do início da rotina: ocorre nos dias escolhidos do ciclo
   * (0 = primeiro dia). Usado pelas sequências de método (§32) para distribuir as fases.
   */
  z.object({ kind: z.literal('cycle'), length: z.number().int().min(2).max(RoutineRules.maxCycleDays), days: z.array(z.number().int().min(0).max(RoutineRules.maxCycleDays - 1)).min(1).max(RoutineRules.maxCycleDays) }),
  /** Quando houver tempo livre: atividade flexível que só ocupa sobras do dia. */
  z.object({ kind: z.literal('when-free') }),
]);
export type RecurrencePattern = z.infer<typeof recurrencePatternSchema>;

export const recurrenceRuleSchema = z.object({
  pattern: recurrencePatternSchema,
  /** Filtro acadêmico: qualquer época, só período letivo, só férias. */
  academic: z.enum(['any', 'term', 'holiday']),
  /** Estações permitidas (vazio = todas). */
  seasons: z.array(z.enum(['spring', 'summer', 'autumn', 'winter'])).max(4),
});
export type RecurrenceRule = z.infer<typeof recurrenceRuleSchema>;

export const timingSchema = z.discriminatedUnion('kind', [
  z.object({ kind: z.literal('fixed'), start: dayMinute }),
  z.object({
    kind: z.literal('flexible'),
    preferredStart: dayMinute,
    windowStart: dayMinute,
    windowEnd: z.number().int().min(1).max(1440),
    /** Duração mínima útil: abaixo disso a ocorrência não acontece. */
    minUsefulMinutes: z.number().int().min(5).max(1440),
    /** Pode ser dividida em partes (só quando autorizado). */
    divisible: z.boolean(),
  }),
]);
export type Timing = z.infer<typeof timingSchema>;

/* ---------- Condições, objetivos e políticas ---------- */
export const conditionSchema = z.discriminatedUnion('kind', [
  z.object({ kind: z.literal('min-energy-pct'), value: z.number().min(0).max(100) }),
  z.object({ kind: z.literal('max-fatigue'), value: z.number().min(0).max(100) }),
  z.object({ kind: z.literal('no-severe-injury') }),
  z.object({ kind: z.literal('location'), locationIds: z.array(timeId).min(1).max(20) }),
  z.object({ kind: z.literal('resource'), resource: timeId }),
  z.object({ kind: z.literal('knowledge'), area: z.enum(KNOWLEDGE_AREA_IDS), minLevel: z.number().min(0).max(100_000) }),
  z.object({ kind: z.literal('mentor'), mentorId: timeId }),
  z.object({ kind: z.literal('academic'), phase: z.enum(['term', 'holiday']) }),
]);
export type RoutineCondition = z.infer<typeof conditionSchema>;

export const objectiveSchema = z.object({
  id: timeId,
  label: text(120),
  kind: z.enum(['attribute', 'hours', 'knowledge', 'project-stage']),
  /** Atributo, área de conhecimento ou projeto (conforme o tipo). */
  target: text(64),
  value: z.number().finite().min(0).max(1e9),
  reached: z.boolean(),
  reachedAt: worldMinuteSchema.nullable(),
  onReached: z.enum(['continue', 'reduce', 'end', 'ask']),
});
export type RoutineObjective = z.infer<typeof objectiveSchema>;

export const routinePoliciesSchema = z.object({
  /** Adaptação local transparente (sem IA). */
  adaptation: z.object({
    reduceIntensityOnFatigue: z.boolean(),
    restWhenExhausted: z.boolean(),
    /** Atividade substituta quando faltarem equipamentos/recursos (ex.: revisão teórica). */
    substituteActivityId: timeId.nullable(),
  }),
  conflict: z.enum(['reschedule', 'shorten', 'skip', 'ask']),
  onConditionFail: z.enum(['postpone', 'reduce', 'substitute', 'block', 'suspend', 'ask']),
  /** Suspende automaticamente com ferimentos graves e retoma quando sararem. */
  suspendOnSevereInjury: z.boolean(),
});
export type RoutinePolicies = z.infer<typeof routinePoliciesSchema>;

export const VARIANT_CONTEXT_IDS = ['term', 'holiday', 'weekend', 'work', 'travel', 'recovery', 'custom'] as const;
export const routineVariantSchema = z.object({
  id: timeId,
  context: z.enum(VARIANT_CONTEXT_IDS),
  label: text(60),
  enabled: z.boolean(),
  /** Substituições (null = usa o valor da rotina). */
  durationMinutes: z.number().int().min(5).max(16 * 60).nullable(),
  start: dayMinute.nullable(),
  intensity: intensity.nullable(),
  /** false = a rotina não ocorre neste contexto (ex.: aulas nas férias). */
  occurs: z.boolean(),
});
export type RoutineVariant = z.infer<typeof routineVariantSchema>;

export const ROUTINE_STATUS_IDS = ['active', 'paused', 'blocked', 'suspended', 'completed', 'abandoned'] as const;
export type RoutineStatus = (typeof ROUTINE_STATUS_IDS)[number];

export const routineStatsSchema = z.object({
  planned: z.number().int().min(0),
  done: z.number().int().min(0),
  missed: z.number().int().min(0),
  rescheduled: z.number().int().min(0),
  blocked: z.number().int().min(0),
  minutes: z.number().int().min(0),
  lastResult: text(160),
  lastAt: worldMinuteSchema.nullable(),
});
export type RoutineStats = z.infer<typeof routineStatsSchema>;

export const METHOD_PHASE_STEP_IDS = ['observation', 'theory', 'guidance', 'execution', 'analysis', 'correction', 'optimization', 'consolidation'] as const;
export const PHASE_REPETITION_IDS = ['every-cycle', 'first-cycle'] as const;

/** Metadados de uma fase de método (o que a fase É; quando ocorre fica na recorrência da rotina). */
export const routineSequenceSchema = z.object({
  /** Identificador da sequência (todas as fases compartilham). */
  id: timeId,
  /** Método de treino da etapa 3 (state.mechanics.methods). */
  methodId: timeId,
  methodName: z.string().min(1).max(80),
  step: z.enum(METHOD_PHASE_STEP_IDS),
  /** Posição da fase (1 = primeira) e total de fases. */
  phase: z.number().int().min(1).max(12),
  phases: z.number().int().min(1).max(12),
  /** Sessões da fase por ciclo (dias consecutivos de prática). */
  sessions: z.number().int().min(1).max(14),
  objective: text(200),
  prerequisites: text(200),
  expectedResult: text(200),
  /** every-cycle: repete a cada ciclo; first-cycle: só no primeiro ciclo. */
  repetition: z.enum(PHASE_REPETITION_IDS),
  /** true = o ciclo recomeça após a última fase; false = uma passagem só. */
  recurring: z.boolean(),
});
export type RoutineSequence = z.infer<typeof routineSequenceSchema>;

export const routineSchema = z.object({
  id: timeId,
  characterId: timeId,
  name: z.string().min(1).max(80),
  description: text(400),
  category: z.enum(['study', 'training', 'physical', 'magic', 'mental', 'research', 'review', 'rest', 'sleep', 'meal', 'hygiene', 'social', 'leisure', 'class', 'work', 'family', 'project', 'other']),
  /** Rotina básica automática (sono, refeições, higiene): editável, não removível sem substituta. */
  basic: z.boolean(),
  createdAt: worldMinuteSchema,
  startAt: worldMinuteSchema,
  endAt: worldMinuteSchema.nullable(),
  recurrence: recurrenceRuleSchema,
  timing: timingSchema,
  durationMinutes: z.number().int().min(5).max(16 * 60),
  /** Atividade do catálogo temporal (define o que o motor executa). */
  activityId: timeId,
  intensity,
  priority: prioritySchema,
  training: z.object({ quality, guidance, resources: resourcesLevel, environment, methodId: timeId.nullable(), subject: z.string().regex(/^[a-z0-9][a-z0-9-]{0,63}$/).nullable() }),
  objectives: z.array(objectiveSchema).max(8),
  /** Projetos que recebem o esforço desta rotina (dividido, nunca duplicado). */
  projectIds: z.array(timeId).max(20),
  requirements: z.array(timeId).max(12),
  locationIds: z.array(timeId).max(20),
  conditions: z.array(conditionSchema).max(12),
  variants: z.array(routineVariantSchema).max(8),
  policies: routinePoliciesSchema,
  status: z.enum(ROUTINE_STATUS_IDS),
  statusReason: text(200),
  statusSince: worldMinuteSchema,
  /**
   * Quem definiu o estado atual: 'engine' (bloqueio/suspensão por condição — retomada automática
   * quando a causa desaparece) ou 'player' (pausa/suspensão manual — só o jogador retoma).
   */
  statusBy: z.enum(['player', 'engine']).default('player'),
  /** Rotina anterior (reativação explícita de uma rotina abandonada cria uma nova vinculada). */
  linkedFrom: timeId.nullable(),
  /** Fase de uma sequência de método de treino (§32); null nas rotinas comuns. */
  sequence: routineSequenceSchema.nullable().default(null),
  /** Ocorrências adiadas a recuperar (minutos), nunca mais que uma ocorrência. */
  backlogMinutes: z.number().int().min(0).max(16 * 60),
  stats: routineStatsSchema,
  /** Histórico resumido da rotina (estados, objetivos, edições); só as linhas mais recentes. */
  notes: z.array(z.object({ at: worldMinuteSchema, text: text(200) })).max(RoutineRules.maxNotes),
  version: z.number().int().min(1),
});
export type RoutineDefinition = z.infer<typeof routineSchema>;

/* ---------- Agenda ---------- */
export const APPOINTMENT_STATUS_IDS = ['planned', 'confirmed', 'in-progress', 'done', 'cancelled', 'postponed', 'missed', 'blocked'] as const;
export type AppointmentStatus = (typeof APPOINTMENT_STATUS_IDS)[number];

export const appointmentSchema = z.object({
  id: timeId,
  characterId: timeId,
  title: z.string().min(1).max(100),
  category: z.enum(['class', 'exam', 'meeting', 'competition', 'appointment', 'event', 'study', 'training', 'social', 'travel', 'personal', 'other']),
  activityId: timeId,
  start: worldMinuteSchema,
  durationMinutes: z.number().int().min(5).max(24 * 60),
  locationId: timeId.nullable(),
  priority: prioritySchema,
  participants: z.array(timeId).max(20),
  requirements: z.array(timeId).max(12),
  status: z.enum(APPOINTMENT_STATUS_IDS),
  statusReason: text(200),
  origin: z.enum(['player', 'engine', 'academic', 'demo', 'ai']),
  /** Atividade fixa (horário determinado) ou flexível (pode ser reagendada pela política). */
  fixed: z.boolean(),
  /** Multitarefa: atividade secundária compatível (produtividade reduzida, sem tempo extra). */
  secondary: z.boolean(),
  execution: z.enum(['auto', 'ask']),
  interruption: relevanceSchema,
  intensity,
  notes: text(400),
  version: z.number().int().min(1),
});
export type Appointment = z.infer<typeof appointmentSchema>;

/* ---------- Projetos ---------- */
export const PROJECT_STATUS_IDS = ['planned', 'active', 'paused', 'blocked', 'completed', 'failed', 'abandoned'] as const;
export type ProjectStatus = (typeof PROJECT_STATUS_IDS)[number];
export const PROJECT_CATEGORY_IDS = [
  'magical-research', 'spell-creation', 'alchemy', 'invention', 'broom-development', 'academic-study', 'training', 'business', 'construction', 'expedition', 'other',
] as const;

export const projectSchema = z.object({
  id: timeId,
  characterId: timeId,
  name: z.string().min(1).max(80),
  description: text(400),
  category: z.enum(PROJECT_CATEGORY_IDS),
  objective: text(200),
  createdAt: worldMinuteSchema,
  startAt: worldMinuteSchema,
  status: z.enum(PROJECT_STATUS_IDS),
  statusReason: text(200),
  priority: prioritySchema,
  stages: z
    .array(z.object({ id: timeId, label: z.string().min(1).max(80), requiredMinutes: z.number().int().min(0).max(1e9).nullable(), investedMinutes: z.number().int().min(0), done: z.boolean() }))
    .max(ProjectRules.maxStages),
  dependencies: z.array(timeId).max(20),
  resources: z.array(timeId).max(12),
  requiredKnowledge: z.array(z.object({ area: z.enum(KNOWLEDGE_AREA_IDS), minLevel: z.number().min(0).max(100_000) })).max(8),
  relatedActivities: z.array(timeId).max(12),
  responsible: z.array(timeId).max(12),
  blockers: z.array(z.object({ id: timeId, reason: text(200), since: worldMinuteSchema })).max(12),
  investedMinutes: z.number().int().min(0),
  history: z.array(z.object({ at: worldMinuteSchema, text: text(200) })).max(30),
  version: z.number().int().min(1),
});
export type ProjectDefinition = z.infer<typeof projectSchema>;

/* ---------- Acontecimentos ---------- */
export const EVENT_VISIBILITY_IDS = ['public', 'known', 'partial', 'hidden', 'admin'] as const;
export type EventVisibility = (typeof EVENT_VISIBILITY_IDS)[number];
export const EVENT_KIND_IDS = ['birthday', 'term-start', 'exam', 'meeting', 'deadline', 'project-end', 'effect-expiration', 'personal', 'historical', 'test'] as const;

export const eventPrerequisiteSchema = z.discriminatedUnion('kind', [
  z.object({ kind: z.literal('character-alive'), characterId: timeId }),
  z.object({ kind: z.literal('event-occurred'), eventId: timeId }),
  z.object({ kind: z.literal('event-not-occurred'), eventId: timeId }),
  z.object({ kind: z.literal('flag'), flag: timeId, value: z.boolean() }),
  z.object({ kind: z.literal('knowledge'), characterId: timeId, area: z.enum(KNOWLEDGE_AREA_IDS), minLevel: z.number().min(0) }),
]);
export type EventPrerequisite = z.infer<typeof eventPrerequisiteSchema>;

export const decisionOptionSchema = z.object({
  id: timeId,
  label: z.string().min(1).max(120),
  irreversible: z.boolean(),
  /** Efeitos estruturados (nunca código): bandeiras do mundo e notas no histórico. */
  setFlags: z.record(timeId, z.boolean()).default({}),
  note: text(200).default(''),
});

export const eventEffectSchema = z.discriminatedUnion('kind', [
  z.object({ kind: z.literal('none') }),
  z.object({ kind: z.literal('decision'), prompt: z.string().min(1).max(300), options: z.array(decisionOptionSchema).min(1).max(6), required: z.boolean() }),
  z.object({ kind: z.literal('set-flags'), flags: z.record(timeId, z.boolean()) }),
]);

export const scheduledEventSchema = z.object({
  id: timeId,
  kind: z.enum(EVENT_KIND_IDS),
  title: z.string().min(1).max(120),
  /** Título mostrado quando a visibilidade é parcial. */
  publicTitle: text(120),
  at: worldMinuteSchema,
  locationId: timeId.nullable(),
  participants: z.array(timeId).max(20),
  /** Desempate de eventos simultâneos (maior primeiro). */
  priority: z.number().int().min(-100).max(100),
  relevance: relevanceSchema,
  prerequisites: z.array(eventPrerequisiteSchema).max(10),
  dependencies: z.array(timeId).max(10),
  status: z.enum(['scheduled', 'occurred', 'cancelled', 'expired', 'awaiting-decision']),
  statusReason: text(200),
  visibility: z.enum(EVENT_VISIBILITY_IDS),
  interruption: z.enum(['never', 'policy', 'always']),
  /** Expiração: minutos após `at` em que, se não processado (ex.: decisão), o evento expira. */
  expiresAfterMinutes: z.number().int().min(0).max(1e8).nullable(),
  origin: z.enum(['player', 'engine', 'academic', 'test', 'historical', 'ai']),
  effect: eventEffectSchema,
});
export type ScheduledEvent = z.infer<typeof scheduledEventSchema>;

export const pendingDecisionSchema = z.object({
  id: timeId,
  eventId: timeId,
  prompt: z.string().min(1).max(300),
  options: z.array(decisionOptionSchema).min(1).max(6),
  required: z.boolean(),
  createdAt: worldMinuteSchema,
  status: z.enum(['open', 'resolved']),
  choiceId: timeId.nullable(),
  resolvedAt: worldMinuteSchema.nullable(),
});
export type PendingDecision = z.infer<typeof pendingDecisionSchema>;

/* ---------- Avanços ---------- */
export const ADVANCE_POLICY_IDS = ['detailed', 'balanced', 'accelerated', 'custom'] as const;
export const STOP_CATEGORY_IDS = ['events', 'risk', 'projects', 'rank', 'birthdays', 'appointments', 'goals'] as const;
/** Detalhe do relatório de um avanço (só apresentação). */
export const REPORT_DETAIL_IDS = ['summary', 'detailed'] as const;
export type ReportDetail = (typeof REPORT_DETAIL_IDS)[number];
export type StopCategory = (typeof STOP_CATEGORY_IDS)[number];

export const advanceTargetSchema = z.discriminatedUnion('kind', [
  z.object({ kind: z.literal('duration'), amount: z.number().int().min(1).max(1_000_000), unit: z.enum(['minute', 'hour', 'day', 'week', 'month', 'year', 'decade', 'century']) }),
  z.object({ kind: z.literal('until'), at: worldMinuteSchema }),
  z.object({ kind: z.literal('next-period') }),
  z.object({ kind: z.literal('tomorrow') }),
  z.object({ kind: z.literal('next-event') }),
  z.object({ kind: z.literal('next-activity') }),
  z.object({ kind: z.literal('next-appointment') }),
  z.object({ kind: z.literal('next-goal'), maxYears: z.number().int().min(1).max(100) }),
  z.object({ kind: z.literal('next-important') }),
]);
export type AdvanceTarget = z.infer<typeof advanceTargetSchema>;

export const advanceRequestSchema = z.object({
  operationId: timeId,
  target: advanceTargetSchema,
  policy: z.enum(ADVANCE_POLICY_IDS),
  /** Categorias que interrompem no modo personalizado. Críticos sempre interrompem. */
  stopOn: z.array(z.enum(STOP_CATEGORY_IDS)).max(STOP_CATEGORY_IDS.length),
  /** false = só o tempo e as necessidades básicas (rotinas não básicas ficam fora deste avanço). */
  keepRoutines: z.boolean(),
  report: z.enum(REPORT_DETAIL_IDS),
});
export type TimeAdvanceRequest = z.infer<typeof advanceRequestSchema>;

export const interruptionSchema = z.object({
  at: worldMinuteSchema,
  category: z.enum([...STOP_CATEGORY_IDS, 'critical', 'cancelled', 'browser-closed', 'error']),
  reason: z.string().min(1).max(240),
  eventId: timeId.nullable(),
  decisionId: timeId.nullable(),
  relevance: relevanceSchema,
  canContinue: z.boolean(),
});
export type TimeAdvanceInterruption = z.infer<typeof interruptionSchema>;

export const advanceOperationSchema = z.object({
  id: timeId,
  request: advanceRequestSchema,
  startedAt: worldMinuteSchema,
  target: worldMinuteSchema,
  /** Último instante consistente confirmado (o relógio nunca passa disto sem processamento). */
  processedUntil: worldMinuteSchema,
  status: z.enum(['running', 'interrupted', 'completed', 'cancelled']),
  interruption: interruptionSchema.nullable(),
  blocksConfirmed: z.number().int().min(0),
  /** Relatório parcial acumulado (id). */
  reportId: timeId,
});
export type AdvanceOperation = z.infer<typeof advanceOperationSchema>;

/* ---------- Segmentos iniciados e não concluídos ---------- */
/** Origem de um segmento do plano. `automation` = criado pela Automação da campanha (ex.: revisão automática). */
export const SEGMENT_SOURCE_KINDS = ['routine', 'appointment', 'need', 'travel', 'free', 'automation'] as const;

export const segmentSchema = z.object({
  key: z.string().min(1).max(160),
  sourceKind: z.enum(SEGMENT_SOURCE_KINDS),
  sourceId: z.string().max(96),
  activityId: timeId,
  start: worldMinuteSchema,
  end: worldMinuteSchema,
  intensity,
  /** Fração de produtividade (multitarefa secundária < 1). */
  productivity: z.number().min(0).max(1),
  locationId: timeId.nullable(),
  /** Parâmetros de treino herdados da rotina/compromisso (null = padrão do catálogo). */
  training: z
    .object({ quality, guidance, resources: resourcesLevel, environment, methodId: timeId.nullable(), subject: z.string().regex(/^[a-z0-9][a-z0-9-]{0,63}$/).nullable() })
    .nullable(),
  projectIds: z.array(timeId).max(20),
  /** Segmento secundário (multitarefa): não ocupa tempo próprio. */
  secondary: z.boolean(),
  /** Texto de adaptação aplicada pelo planejador (vazio = nenhuma). */
  adaptation: text(160),
});
export type PlannedSegment = z.infer<typeof segmentSchema>;

/** Ocorrência não posicionada no dia (perdida, bloqueada, aguardando o jogador). */
export const unplacedSchema = z.object({
  key: z.string().min(1).max(160),
  sourceKind: z.enum(SEGMENT_SOURCE_KINDS),
  sourceId: z.string().max(96),
  reason: text(160),
  outcome: z.enum(['missed', 'blocked', 'rescheduled', 'ask', 'not-today']),
});
export type UnplacedItem = z.infer<typeof unplacedSchema>;

/** Plano do dia em cache: reaproveitado enquanto nada mudar (garante equivalência entre avanços). */
export const dayPlanSchema = z.object({
  day: z.number().int().min(0),
  planVersion: z.number().int().min(0),
  /** Opção "manter rotinas" com que o plano foi montado (um avanço com a opção oposta replaneja o dia). */
  keepRoutines: z.boolean(),
  segments: z.array(segmentSchema).max(200),
  unplaced: z.array(unplacedSchema).max(200),
  locationId: timeId,
});
export type DayPlan = z.infer<typeof dayPlanSchema>;

/** Registro do dia corrente (zerado à meia-noite, após o fechamento do dia). */
export const dayLogSchema = z.object({
  day: z.number().int().min(0),
  /** Primeiro minuto processado neste dia (dias parciais esperam menos refeições). */
  coveredFrom: worldMinuteSchema,
  executed: z.array(z.string().max(160)).max(300),
  sleepMinutes: z.number().int().min(0).max(1440 * 2),
  meals: z.number().int().min(0).max(20),
  minutesByBucket: z.partialRecord(z.enum(['study', 'training', 'research', 'rest', 'sleep', 'meals', 'social', 'class', 'travel', 'hygiene', 'work', 'free', 'other']), z.number().int().min(0)),
  gainsUnits: z.partialRecord(z.enum(ATTRIBUTE_IDS), z.number().int()),
  events: z.number().int().min(0),
});
export type DayLog = z.infer<typeof dayLogSchema>;

/* ---------- Histórico agregado e relatórios ---------- */
export const BUCKET_IDS = ['study', 'training', 'research', 'rest', 'sleep', 'meals', 'social', 'class', 'travel', 'hygiene', 'work', 'free', 'other'] as const;
export type Bucket = (typeof BUCKET_IDS)[number];
const bucketRecord = z.partialRecord(z.enum(BUCKET_IDS), z.number().int().min(0));

export const periodSummarySchema = z.object({
  id: timeId,
  /** day | month | year: resumos são compactados (dias → meses → anos). */
  scale: z.enum(['day', 'month', 'year']),
  start: worldMinuteSchema,
  end: worldMinuteSchema,
  minutesByBucket: bucketRecord,
  /** Ganhos (pontos ×10 000) por atributo no período. */
  gainsUnits: z.partialRecord(z.enum(ATTRIBUTE_IDS), z.number().int()),
  routines: z.record(timeId, z.object({ done: z.number().int().min(0), missed: z.number().int().min(0), rescheduled: z.number().int().min(0), minutes: z.number().int().min(0) })),
  events: z.number().int().min(0),
  exceptions: z.array(text(160)).max(10),
});
export type PeriodSummary = z.infer<typeof periodSummarySchema>;

export const timelineEntrySchema = z.object({
  id: timeId,
  at: worldMinuteSchema,
  /** Fim do intervalo quando a entrada resume ocorrências repetidas. */
  until: worldMinuteSchema.nullable(),
  category: z.enum(['development', 'study', 'training', 'projects', 'appointments', 'routine-change', 'rank', 'birthday', 'event', 'advance', 'discovery', 'narrative']),
  text: z.string().min(1).max(240),
  count: z.number().int().min(1),
  milestone: z.boolean(),
});
export type TimelineEntry = z.infer<typeof timelineEntrySchema>;

export const seriesPointSchema = z.object({
  at: worldMinuteSchema,
  /** Valores consolidados (inteiros) na ordem de ATTRIBUTE_IDS. */
  v: z.array(z.number().int().min(0)).length(ATTRIBUTE_IDS.length),
});
export type SeriesPoint = z.infer<typeof seriesPointSchema>;

export const reportSchema = z.object({
  id: timeId,
  advanceId: timeId.nullable(),
  start: worldMinuteSchema,
  end: worldMinuteSchema,
  requestedEnd: worldMinuteSchema,
  status: z.enum(['partial', 'complete']),
  attrStart: z.array(z.number().int().min(0)).length(ATTRIBUTE_IDS.length),
  attrEnd: z.array(z.number().int().min(0)).length(ATTRIBUTE_IDS.length),
  /** Ganhos por atributo por atividade (pontos ×10 000) realmente produzidos pelo motor. */
  contributions: z.partialRecord(z.enum(ATTRIBUTE_IDS), z.record(timeId, z.number().int())),
  minutesByBucket: bucketRecord,
  routines: z.record(timeId, z.object({ planned: z.number().int().min(0), done: z.number().int().min(0), missed: z.number().int().min(0), rescheduled: z.number().int().min(0), blocked: z.number().int().min(0), minutes: z.number().int().min(0) })),
  projects: z.record(timeId, z.object({ minutes: z.number().int().min(0), statusBefore: z.string().max(20), statusAfter: z.string().max(20) })),
  rankBefore: text(40),
  rankAfter: text(40),
  vitalsStart: z.object({ energy: z.number().min(0), fatigue: z.number().min(0) }),
  vitalsEnd: z.object({ energy: z.number().min(0), fatigue: z.number().min(0) }),
  knowledgeConsolidated: z.number().int().min(0),
  events: z.array(z.object({ at: worldMinuteSchema, text: text(200), relevance: relevanceSchema })).max(80),
  missed: z.array(z.object({ at: worldMinuteSchema, text: text(160) })).max(60),
  rescheduled: z.array(z.object({ at: worldMinuteSchema, text: text(160) })).max(60),
  adaptations: z.array(z.object({ at: worldMinuteSchema, text: text(160) })).max(60),
  pendingDecisions: z.array(timeId).max(10),
  blocks: z.number().int().min(0),
  batchedWeeks: z.number().int().min(0),
  /** Apresentação escolhida no avanço (não muda nenhum resultado): política → granularidade padrão; detalhe padrão. */
  policy: z.enum(ADVANCE_POLICY_IDS),
  detail: z.enum(REPORT_DETAIL_IDS),
});
export type PeriodReport = z.infer<typeof reportSchema>;

/* ---------- Calendário acadêmico ajustado pela campanha ---------- */
const simpleDate = z.object({ year: z.number().int().min(1).max(9999), month: z.number().int().min(1).max(12), day: z.number().int().min(1).max(31) });
export const academicCalendarSchema = z.object({
  id: timeId,
  schoolId: timeId,
  label: text(120),
  startYear: z.number().int().min(1).max(9998),
  periods: z
    .array(z.object({
      id: timeId, kind: z.enum(['term', 'holiday', 'exams', 'event']), label: text(120), start: simpleDate, end: simpleDate,
      certainty: z.enum(['canon', 'estimated', 'design']), schoolYears: z.array(z.number().int().min(1).max(7)).max(7), note: text(200),
    }))
    .max(40),
});

/* ---------- Perfil temporal por personagem ---------- */
export const characterTimeProfileSchema = z.object({
  characterId: timeId,
  /** Nível de simulação (o protagonista é sempre detalhado). */
  simulationLevel: z.enum(['detailed', 'intermediate', 'aggregate']),
  baseLocationId: timeId,
  /** Local durante o período letivo (estudantes); null = não muda. */
  termLocationId: timeId.nullable(),
  schoolId: timeId.nullable(),
  /** Necessidade de sono configurada (null = pela idade). */
  sleepNeedHours: z.number().min(4).max(14).nullable(),
  sleepDebtMinutes: z.number().int().min(0).max(72 * 60),
  /** Fim do último sono principal (a dívida é avaliada a cada despertar). */
  lastSleepEndAt: worldMinuteSchema,
  nutrition: z.enum(['fed', 'underfed', 'starving']),
  missedMeals: z.number().int().min(0).max(1000),
  /** Recursos/equipamentos disponíveis ao personagem (além dos do local). */
  resources: z.array(timeId).max(40),
  /** Meios de transporte que o personagem sabe e pode usar. */
  transports: z.array(timeId).max(12),
  longevity: z.object({ biologicalOffsetYears: z.number().min(-200).max(200), conditions: z.array(timeId).max(12) }),
});
export type CharacterTimeProfile = z.infer<typeof characterTimeProfileSchema>;

export const automationSchema = z.object({
  runRoutines: z.boolean(),
  rescheduleFlexible: z.boolean(),
  prioritizeRest: z.boolean(),
  adjustIntensity: z.boolean(),
  consolidate: z.boolean(),
  attendClassesAutomatically: z.boolean(),
  /** Paradas padrão dos avanços (o jogador pode mudar por avanço). */
  stopOn: z.array(z.enum(STOP_CATEGORY_IDS)).max(STOP_CATEGORY_IDS.length),
  defaultPolicy: z.enum(ADVANCE_POLICY_IDS),
});
export type AutomationSettings = z.infer<typeof automationSchema>;

export const timeStateSchema = z.object({
  schemaVersion: z.literal(TIME_SCHEMA_VERSION),
  rulesVersion: z.string().max(20),
  clock: z.object({ now: worldMinuteSchema, origin: worldMinuteSchema }),
  regionId: timeId,
  automation: automationSchema,
  profiles: z.array(characterTimeProfileSchema).min(1).max(50),
  routines: z.array(routineSchema).max(SchedulingRules.maxRoutines),
  appointments: z.array(appointmentSchema).max(SchedulingRules.maxAppointments),
  projects: z.array(projectSchema).max(SchedulingRules.maxProjects),
  events: z.array(scheduledEventSchema).max(SchedulingRules.maxEvents),
  /** Bandeiras do mundo definidas por decisões/eventos (pré-requisitos de eventos). */
  flags: z.record(timeId, z.boolean()),
  decisions: z.array(pendingDecisionSchema).max(50),
  advance: advanceOperationSchema.nullable(),
  /** Segmentos iniciados antes do relógio parar e ainda não concluídos (aplicados ao término). */
  pendingSegments: z.array(segmentSchema).max(40),
  timeline: z.array(timelineEntrySchema).max(AggregationRules.maxTimelineEntries),
  summaries: z.array(periodSummarySchema).max(AggregationRules.maxPeriodSummaries + 120),
  series: z.array(seriesPointSchema).max(AggregationRules.maxSeriesPoints),
  reports: z.array(reportSchema).max(AggregationRules.maxReports),
  /** Idempotência dos blocos e comandos temporais. */
  processed: z.array(z.string().max(120)).max(300),
  academicOverrides: z.array(academicCalendarSchema).max(20),
  /** Incrementado a cada mudança de agenda/rotinas/perfil (invalida o plano do dia em cache). */
  planVersion: z.number().int().min(0),
  dayPlan: dayPlanSchema.nullable(),
  dayLog: dayLogSchema,
  seq: z.number().int().min(0),
});
export type TimeState = z.infer<typeof timeStateSchema>;
