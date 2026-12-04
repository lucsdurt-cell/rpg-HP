/**
 * Contratos do mestre narrativo (etapa 6).
 *
 * O estado narrativo vive em `campaign.state.narrative` (campo OPCIONAL, versionado à parte):
 * campanhas das etapas 2–5 continuam válidas sem migração e começam a narrativa quando o jogador
 * pedir. Tudo aqui é limitado em tamanho; o histórico longo vai para a memória (etapa 5):
 * capítulos concluídos viram registros `chapter` com texto integral em `bodies`.
 *
 * Hierarquia: o estado mecânico confirmado (atributos, tempo, agenda) é a autoridade. Nenhum campo
 * daqui altera valores mecânicos; resultados mecânicos chegam prontos do motor.
 */
import { z } from 'zod';
import { recordIdSchema } from './memorySchemas';
import { worldMinuteSchema } from './timeSchemas';

/** 1: etapa 6. 2: etapa 7.2 (capítulos com partes e sagas, preferências de leitura e de ritmo). */
export const NARRATIVE_SCHEMA_VERSION = 2;

const t = (max: number) => z.string().max(max);
const tl = (max: number) => z.string().min(1).max(max);
const nid = recordIdSchema;

/* ---------------- Enumerações estáveis (nunca renomear sem migração) ---------------- */

export const SCENE_KIND_IDS = [
  'conversation', 'class', 'study', 'training', 'exploration', 'investigation', 'rest', 'meal', 'travel', 'shopping',
  'social', 'meeting', 'research', 'discovery', 'conflict', 'emergency', 'comedy', 'mystery', 'drama', 'everyday',
  'important-decision', 'time-transition',
] as const;
export type SceneKind = (typeof SCENE_KIND_IDS)[number];

/** Abordagens de uma escolha/ação (§20). A diversidade é medida por abordagem, não por texto. */
export const APPROACH_IDS = [
  'direct', 'investigate', 'talk', 'negotiate', 'observe', 'help', 'deceive', 'provoke', 'avoid', 'flee', 'joke',
  'experiment', 'challenge', 'wait', 'ignore', 'change-subject', 'impulsive', 'nothing', 'study', 'rest', 'leave', 'absurd',
] as const;
export type Approach = (typeof APPROACH_IDS)[number];

/** Etiquetas de intenção (§31): classificação interna, ocultável, nunca "estúpida". */
export const INTENT_TAG_IDS = [
  'rational', 'diplomatic', 'investigative', 'humorous', 'provocative', 'risky', 'passive', 'aggressive', 'creative',
  'kind', 'selfish', 'deceptive', 'cautious', 'impulsive', 'unusual',
] as const;
export type IntentTag = (typeof INTENT_TAG_IDS)[number];

export const RISK_IDS = ['unknown', 'none', 'low', 'moderate', 'high', 'extreme'] as const;

/** Resultados graduais (§50) + situações sem teste. */
export const OUTCOME_GRADE_IDS = [
  'exceptional', 'complete', 'success', 'partial', 'success-at-cost', 'inconclusive', 'failure', 'failure-with-consequence', 'severe-failure',
  'automatic', 'impossible', 'blocked', 'unsupported', 'clarification', 'meta',
] as const;
export type OutcomeGrade = (typeof OUTCOME_GRADE_IDS)[number];

/** Viabilidade (§41): diferencia impossível, difícil, imprudente, proibido, não implementado, ambíguo. */
export const FEASIBILITY_IDS = ['possible', 'difficult', 'reckless', 'forbidden-in-world', 'impossible', 'not-implemented', 'needs-clarification'] as const;
export type Feasibility = (typeof FEASIBILITY_IDS)[number];

export const INPUT_MODE_IDS = ['auto', 'action', 'dialogue', 'master'] as const;
export type InputMode = (typeof INPUT_MODE_IDS)[number];

/** Tipos de ponto de decisão (7.2 §8). */
/** `historical` (etapa 8): oportunidade de agir na linha temporal (agir × deixar passar). */
export const DECISION_KIND_IDS = ['meaningful', 'sorting', 'historical', 'social'] as const;
export type DecisionKind = (typeof DECISION_KIND_IDS)[number];

/** Blocos do texto corrido do capítulo (leitura como livro, 7.2 §33). */
export const READING_KIND_IDS = ['heading', 'narration', 'dialogue', 'player', 'thought', 'transition', 'milestone'] as const;

export const SPEAKER_KIND_IDS = ['narrator', 'protagonist', 'npc', 'thought', 'mechanic'] as const;

export const TEMPERAMENT_IDS = ['warm', 'serious', 'strict', 'playful', 'shy', 'irritable', 'sarcastic', 'aloof', 'curious', 'anxious'] as const;
export type Temperament = (typeof TEMPERAMENT_IDS)[number];

export const INTERACTION_STATUS_IDS = [
  'awaiting-player', 'interpreting', 'awaiting-clarification', 'validating', 'resolving', 'confirmed', 'narrating', 'narrated',
  'recoverable-failure', 'cancelled', 'interrupted',
] as const;
export type InteractionStatus = (typeof INTERACTION_STATUS_IDS)[number];

/* ---------------- Preferências narrativas em jogo (§65–§69, §132–§136) ---------------- */

/** Extensão das narrações (7.2 §6): objetivos flexíveis em palavras, nunca limites rígidos. */
export const LENGTH_IDS = ['brief', 'normal', 'immersive', 'literary', 'epic', 'adaptive'] as const;
/** Valores da etapa 6 (só para a migração 1 → 2). */
export const LEGACY_LENGTH_MAP: Record<string, (typeof LENGTH_IDS)[number]> = { 'very-brief': 'brief', brief: 'brief', moderate: 'normal', detailed: 'immersive', extensive: 'literary', adaptive: 'adaptive' };
export const STYLE_IDS = ['cinematic', 'literary', 'objective', 'immersive', 'detailed', 'descriptive', 'dynamic', 'balanced', 'custom'] as const;
export const DIALOGUE_AMOUNT_IDS = ['few', 'balanced', 'many', 'predominant', 'adaptive'] as const;
export const NARRATIVE_PERSPECTIVE_IDS = ['second', 'third', 'first'] as const;
export const PACE_IDS = ['contemplative', 'slow', 'balanced', 'fast', 'adaptive'] as const;
export const CHOICE_MODE_IDS = ['compact', 'balanced', 'wide', 'extended', 'custom'] as const;
export const NARRATIVE_MODE_IDS = ['chapters', 'turns'] as const;
export const REPORT_MODE_IDS = ['milestones', 'every-turn', 'on-request'] as const;
/** Máximo configurável de escolhas (7.2 §11). */
export const MAX_CHOICES = 20;
export const HUMOR_IDS = ['rare', 'occasional', 'balanced', 'frequent', 'adaptive'] as const;
export const VARIETY_IDS = ['conventional', 'balanced', 'creative', 'very-wide', 'custom'] as const;
export const ORDERING_IDS = ['natural', 'by-approach', 'varied'] as const;
export const RISK_DISPLAY_IDS = ['immersive', 'general', 'detailed'] as const;
export const ECONOMY_IDS = ['economic', 'balanced', 'detailed', 'custom'] as const;

export const narrativePrefsSchema = z.object({
  length: z.enum(LENGTH_IDS),
  style: z.enum(STYLE_IDS),
  customStyle: t(120),
  dialogues: z.enum(DIALOGUE_AMOUNT_IDS),
  perspective: z.enum(NARRATIVE_PERSPECTIVE_IDS),
  pace: z.enum(PACE_IDS),
  choiceMode: z.enum(CHOICE_MODE_IDS),
  /** Usado só com `choiceMode = custom` (3–20). */
  choiceCount: z.number().int().min(3).max(MAX_CHOICES),
  humor: z.enum(HUMOR_IDS),
  variety: z.enum(VARIETY_IDS),
  ordering: z.enum(ORDERING_IDS),
  showTags: z.boolean(),
  showCategories: z.boolean(),
  riskDisplay: z.enum(RISK_DISPLAY_IDS),
  /** Relatório mecânico recolhido por padrão (§82). */
  collapseReports: z.boolean(),
  immersive: z.boolean(),
  economy: z.enum(ECONOMY_IDS),
  /* ---- Etapa 7.2 ---- */
  /** `chapters`: passagens encadeadas até o próximo ponto de decisão; `turns`: uma ação por vez (etapa 6). */
  mode: z.enum(NARRATIVE_MODE_IDS),
  /** Informações mecânicas nas escolhas (desligadas por padrão; 7.2 §13, §34). */
  showDuration: z.boolean(),
  showRewards: z.boolean(),
  showChance: z.boolean(),
  /** Ações menores implícitas narradas sem pedir escolha (nunca decisões importantes; §4, §20). */
  autoMinorActions: z.boolean(),
  /** A passagem continua sozinha até o próximo ponto relevante (§9, §37). */
  autoContinue: z.boolean(),
  /** Parar em decisões significativas e acontecimentos críticos (decisões irreversíveis param sempre). */
  stopOnDecision: z.boolean(),
  stopOnCritical: z.boolean(),
  /** Relatórios mecânicos: em marcos (padrão), a cada ação ou só quando pedidos (§27). */
  reports: z.enum(REPORT_MODE_IDS),
  /** Texto aparece aos poucos durante a geração por IA (§38). */
  streaming: z.boolean(),
});
export type NarrativePrefs = z.infer<typeof narrativePrefsSchema>;

/* ---------------- Blocos de diálogo e narrativa (§122) ---------------- */

export const dialogueBlockSchema = z.object({
  id: tl(64),
  speakerKind: z.enum(SPEAKER_KIND_IDS),
  /** Id do personagem que fala (protagonista ou NPC); null para narrador/mecânica. */
  speakerId: nid.nullable(),
  /** Nome exibido (nunca só cor para identificar quem fala). */
  speaker: t(120),
  text: tl(4000),
});
export type DialogueBlock = z.infer<typeof dialogueBlockSchema>;

/* ---------------- Personagens presentes ---------------- */

export const scenePersonSchema = z.object({
  id: nid,
  name: tl(120),
  /** Papel na cena ("mãe", "professora da aula", "colega"). */
  role: t(80),
  temperament: z.enum(TEMPERAMENT_IDS),
  /** Origem do personagem: família da criação, NPC original genérico (não canônico) ou memória. */
  source: z.enum(['family', 'generic', 'memory']),
  /** Disponível para interagir agora (desconhecido = null; nunca inventado). */
  available: z.boolean().nullable(),
});
export type ScenePerson = z.infer<typeof scenePersonSchema>;

/* ---------------- Escolhas (§19–§32, §123) ---------------- */

export const choiceSchema = z.object({
  id: nid,
  text: tl(240),
  approach: z.enum(APPROACH_IDS),
  tags: z.array(z.enum(INTENT_TAG_IDS)).max(4),
  /** Ação do catálogo e parâmetros já estruturados (a escolha não é texto livre reinterpretado). */
  actionId: tl(64),
  targetIds: z.array(nid).max(6),
  quote: t(400),
  knownRisk: z.enum(RISK_IDS),
  /** Texto do risco razoavelmente conhecido (§32), vazio quando não há. */
  riskNote: t(200),
  /** Limitação conhecida (§42): parte que depende de etapa futura. Vazio quando não há. */
  limitation: t(200),
  estimatedMinutes: z.number().int().min(0).max(1440).nullable(),
  available: z.boolean(),
  unavailableReason: t(200),
});
export type SceneChoice = z.infer<typeof choiceSchema>;

/* ---------------- Interpretação e resolução ---------------- */

export const intentStepSchema = z.object({
  actionId: tl(64),
  approach: z.enum(APPROACH_IDS),
  /** Trecho do texto original que originou o passo (fidelidade §34). */
  text: t(1000),
  targetIds: z.array(nid).max(6),
  /** Fala entre aspas preservada literalmente (§35). */
  quote: t(1000),
  minutes: z.number().int().min(0).max(1440).nullable(),
  tags: z.array(z.enum(INTENT_TAG_IDS)).max(6),
  /** Condição (§38) — avaliada pelo motor; `null` = incondicional. */
  condition: z
    .object({ kind: z.enum(['person-available', 'person-present']), personId: nid.nullable(), personName: t(120), negate: z.boolean() })
    .nullable(),
  /** Passo alternativo ("caso contrário"). */
  otherwise: z.boolean(),
});
export type IntentStep = z.infer<typeof intentStepSchema>;

export const parsedIntentSchema = z.object({
  mode: z.enum(['action', 'dialogue', 'master']),
  steps: z.array(intentStepSchema).max(6),
  /** Resultado declarado pelo jogador ("e o derroto facilmente") convertido em objetivo pretendido (§40). */
  declaredOutcome: t(400),
  /** Instrução ao mestre (§92), quando `mode = master`. */
  masterRequest: z
    .object({ kind: z.enum(['prefs', 'show-attributes', 'summarize-chapter', 'explain-last', 'other-options', 'correction', 'unknown']), patch: z.record(z.string(), z.unknown()), text: t(400) })
    .nullable(),
  clarification: t(400),
  confidence: z.number().min(0).max(1),
  interpreter: z.enum(['local', 'ai', 'choice']),
});
export type ParsedIntent = z.infer<typeof parsedIntentSchema>;

export const checkSchema = z.object({
  label: t(120),
  /** Atributos usados (ids) e pesos — documentados em BALANCING §12. */
  attributes: z.array(z.object({ id: tl(40), weight: z.number().finite().min(0).max(1) })).max(4),
  difficulty: z.number().int().min(0).max(1000),
  /** Probabilidade calculada (0–1) — só exibida no modo mecânico detalhado. */
  chance: z.number().finite().min(0).max(1),
  roll: z.number().finite().min(0).max(1),
  margin: z.number().finite().min(-1).max(1),
  modifiers: z.array(z.object({ label: t(80), value: z.number().finite() })).max(10),
});
export type CheckRecord = z.infer<typeof checkSchema>;

export const stepOutcomeSchema = z.object({
  actionId: tl(64),
  approach: z.enum(APPROACH_IDS),
  grade: z.enum(OUTCOME_GRADE_IDS),
  feasibility: z.enum(FEASIBILITY_IDS),
  /** Resumo factual do motor (fonte da narração; nunca contradito). */
  summary: t(400),
  reason: t(300),
  check: checkSchema.nullable(),
  minutes: z.number().int().min(0).max(1440),
  /** Linhas do relatório mecânico (dados reais, diferenças do estado). */
  report: z.array(t(200)).max(20),
  reactions: z
    .array(z.object({ personId: nid, reaction: z.enum(['laughs', 'amused', 'ignores', 'confused', 'annoyed', 'offended', 'pleased', 'refuses', 'agrees', 'hesitant', 'warns', 'curious', 'worried']), line: t(400) }))
    .max(8),
  consequences: z.array(z.object({ kind: z.enum(['none', 'mood', 'warning', 'opportunity', 'embarrassment', 'information', 'conflict', 'invitation', 'refusal', 'curiosity', 'interruption']), text: t(300), future: z.boolean() })).max(6),
  skipped: z.boolean(),
});
export type StepOutcome = z.infer<typeof stepOutcomeSchema>;

export const narrationSchema = z.object({
  blocks: z.array(dialogueBlockSchema).max(60),
  source: z.enum(['local', 'ai', 'safe-local']),
  provider: t(60),
  /** Texto marcado como incompleto (streaming interrompido, falha). */
  incomplete: z.boolean(),
  regenerations: z.number().int().min(0).max(1000),
  issues: z.array(t(200)).max(10),
});
export type Narration = z.infer<typeof narrationSchema>;

export const interactionSchema = z.object({
  /** Id único da ação (= operationId base). Reenvios com o mesmo id não duplicam nada (§111). */
  id: nid,
  at: worldMinuteSchema,
  endAt: worldMinuteSchema,
  mode: z.enum(INPUT_MODE_IDS),
  /** Texto exato do jogador (§35); vazio quando veio de uma escolha. */
  originalText: t(1000),
  choiceId: nid.nullable(),
  choiceText: t(240),
  intent: parsedIntentSchema,
  status: z.enum(INTERACTION_STATUS_IDS),
  outcomes: z.array(stepOutcomeSchema).max(6),
  narration: narrationSchema.nullable(),
  memoryIds: z.array(nid).max(20),
  stateRevision: z.number().int().min(0),
});
export type Interaction = z.infer<typeof interactionSchema>;

/* ---------------- Cenas, capítulos e arcos (§12–§16) ---------------- */

export const sceneSchema = z.object({
  id: nid,
  chapterId: nid,
  number: z.number().int().min(1),
  kind: z.enum(SCENE_KIND_IDS),
  title: t(160),
  startAt: worldMinuteSchema,
  location: t(120),
  /** Modelo de lugar do narrador local (sementes de escolhas e detalhes observáveis). */
  placeId: t(64),
  /** Cena de abertura do cenário da criação (sementes próprias). */
  scenarioOpening: z.boolean(),
  /** Acontecimento de história que abriu a cena (7.2; vazio = cena livre da etapa 6). */
  beatId: t(64),
  context: t(1200),
  present: z.array(scenePersonSchema).max(12),
  /** Abertura da cena (narrador + falas). */
  opening: z.array(dialogueBlockSchema).max(30),
  situation: t(600),
  objectives: z.array(t(200)).max(8),
  constraints: z.array(t(200)).max(8),
  choices: z.array(choiceSchema).max(MAX_CHOICES),
  /** Lote de sugestões ("mostrar outras opções" incrementa; nunca altera o estado do mundo). */
  choiceBatch: z.number().int().min(0).max(10_000),
  interactions: z.array(interactionSchema).max(60),
  /** Interações mais antigas resumidas (a cena pode ser longa; §128 carregamento progressivo). */
  olderInteractions: z.number().int().min(0),
  /**
   * Ponto de decisão (7.2 §8): a passagem parou aqui e só continua quando o jogador decidir.
   * `sorting` = Seleção das casas (resolvida pelo motor, nunca pelo texto); `meaningful` = decisão comum.
   */
  pendingDecision: z
    .object({ prompt: tl(300), critical: z.boolean(), choiceIds: z.array(nid).max(MAX_CHOICES), kind: z.enum(DECISION_KIND_IDS), beatId: t(64) })
    .nullable(),
  status: z.enum(['active', 'done']),
  /** Referências ao estado no momento da cena. */
  refs: z.object({ stateRevision: z.number().int().min(0), clockAt: worldMinuteSchema }),
});
export type NarrativeScene = z.infer<typeof sceneSchema>;

export const chapterHeaderSchema = z.object({
  id: nid,
  number: z.number().int().min(1),
  title: tl(160),
  arcId: nid.nullable(),
  startAt: worldMinuteSchema,
  endAt: worldMinuteSchema.nullable(),
  sceneCount: z.number().int().min(0),
  characters: z.array(nid).max(80),
  decisions: z.array(nid).max(60),
  events: z.array(nid).max(60),
  status: z.enum(['ongoing', 'done']),
  summary: t(2000),
  /** Linhas do capítulo atual guardadas até a conclusão (vão para `bodies`). */
  bodyLines: z.array(t(2000)).max(1500),
  /* ---- Etapa 7.2 ---- */
  /** Parte do capítulo (capítulos longos continuam em várias partes; 1 = primeira). */
  part: z.number().int().min(1).max(999),
  sagaId: nid.nullable(),
  locations: z.array(t(120)).max(40),
  /** Registros de memória ligados ao capítulo (decisões ficam em `decisions`). */
  memoryRefs: z.array(nid).max(120),
});
export type NarrativeChapter = z.infer<typeof chapterHeaderSchema>;

export const ARC_STATE_IDS = ['active', 'paused', 'abandoned', 'done', 'replaced'] as const;
export const arcSchema = z.object({
  id: nid,
  title: tl(160),
  kind: z.enum(['discovery', 'school-year', 'friendship', 'investigation', 'project', 'rivalry', 'adventure', 'career', 'family', 'everyday', 'custom']),
  state: z.enum(ARC_STATE_IDS),
  startedAt: worldMinuteSchema,
  endedAt: worldMinuteSchema.nullable(),
  chapterIds: z.array(nid).max(400),
  note: t(300),
});
export type NarrativeArc = z.infer<typeof arcSchema>;

export const sagaSchema = z.object({
  id: nid,
  title: tl(160),
  state: z.enum(['active', 'done']),
  startedAt: worldMinuteSchema,
  endedAt: worldMinuteSchema.nullable(),
  arcIds: z.array(nid).max(200),
});
export type NarrativeSaga = z.infer<typeof sagaSchema>;

/** Um bloco do capítulo em andamento: o que a página de leitura mostra, em ordem. */
export const readingBlockSchema = z.object({
  id: tl(140),
  kind: z.enum(READING_KIND_IDS),
  speakerId: nid.nullable(),
  /** Nome de quem fala (falas) ou vazio (narração). */
  speaker: t(120),
  text: tl(4000),
  at: worldMinuteSchema,
  sceneId: t(64),
  /** Texto reescrito pela IA (7.2 §38); ausente = narrador local. O original fica na cena. */
  source: z.enum(['local', 'ai']).optional(),
});
export type ReadingBlock = z.infer<typeof readingBlockSchema>;

export const sceneSummarySchema = z.object({
  id: nid,
  chapterId: nid,
  number: z.number().int().min(1),
  kind: z.enum(SCENE_KIND_IDS),
  title: t(160),
  startAt: worldMinuteSchema,
  endAt: worldMinuteSchema,
  location: t(120),
  interactions: z.number().int().min(0),
  summary: t(600),
});

export const usageSchema = z.object({
  calls: z.number().int().min(0),
  failures: z.number().int().min(0),
  inputTokens: z.number().int().min(0),
  outputTokens: z.number().int().min(0),
  /** Tokens informados pelo provedor (reais) × estimados (4 caracteres/token). */
  estimatedCalls: z.number().int().min(0),
  localTurns: z.number().int().min(0),
});

export const narrativeStateSchema = z.object({
  schemaVersion: z.literal(NARRATIVE_SCHEMA_VERSION),
  rulesVersion: t(20),
  status: z.enum(['active', 'paused']),
  startedAt: worldMinuteSchema,
  counters: z.object({ chapter: z.number().int().min(0), scene: z.number().int().min(0), interaction: z.number().int().min(0), arc: z.number().int().min(0) }),
  chapter: chapterHeaderSchema.nullable(),
  /** Capítulos concluídos recentes (os anteriores ficam só na memória). */
  pastChapters: z.array(chapterHeaderSchema.omit({ bodyLines: true })).max(20),
  scene: sceneSchema.nullable(),
  pastScenes: z.array(sceneSummarySchema).max(30),
  arcs: z.array(arcSchema).max(40),
  /** Grandes sagas (etapa 7.2): agrupam arcos, por exemplo "Primeiro ano em Hogwarts". */
  sagas: z.array(sagaSchema).max(40),
  /** Marcos da história já vividos (ex.: `sorted`, `beat:hog-feast`). Só o motor narrativo grava. */
  flags: z.array(tl(64)).max(400),
  /** Acontecimentos cotidianos recentes (para não repetir o mesmo no mesmo dia). */
  recentBeats: z.array(z.object({ beatId: tl(64), day: z.number().int() })).max(60),
  /** Texto corrido do capítulo atual (janela; o integral vai para `bodies` ao concluir). */
  reading: z.array(readingBlockSchema).max(800),
  prefs: narrativePrefsSchema,
  /** Último resultado confirmado (para "explique por que falhou"). */
  lastOutcome: z.object({ interactionId: nid, grade: z.enum(OUTCOME_GRADE_IDS), summary: t(400) }).nullable(),
  /** Ações já processadas (idempotência; janela). */
  processed: z.array(t(120)).max(300),
  usage: usageSchema,
});
export type NarrativeState = z.infer<typeof narrativeStateSchema>;
