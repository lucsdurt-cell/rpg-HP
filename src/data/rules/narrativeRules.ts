/**
 * Parâmetros do mestre narrativo (etapa 6). Mudanças devem ser versionadas e documentadas em
 * docs/BALANCING.md §12 e docs/ACTION_RESOLUTION.md.
 */
import type { AttributeId } from '@/types/creationEnums';
import type { NarrativePrefs, OutcomeGrade } from '@/services/validation/narrativeSchemas';

/** 0.6.0: etapa 6. 0.7.2-1: capítulos, passagens, escolhas sem duração (etapa 7.2). */
export const NARRATIVE_RULES_VERSION = '0.7.2-1';

/**
 * Testes de capacidade (§47–§51). Chance = 0,5 + amplitude × tanh(inclinação × ln((A + k)/(D + k)))
 * + modificadores, limitada a [mínimo, máximo]; a Sorte só desloca a chance (etapa 3, ≤ 4 p.p.) e
 * nunca transforma impossível em possível. A = média ponderada dos atributos EFETIVOS (com fadiga
 * e condições), D = dificuldade contextual. k suaviza valores baixos (crianças não falham sempre).
 */
export const CheckRules = {
  k: 10,
  amplitude: 0.42,
  slope: 1.1,
  minChance: 0.03,
  maxChance: 0.97,
  /** Dificuldades nomeadas (escala dos atributos efetivos: criança ≈ 3, adulto comum ≈ 5–20). */
  difficulty: { trivial: 1, easy: 3, moderate: 6, hard: 12, 'very-hard': 25, extreme: 60, legendary: 150 },
  /** Modificadores de preparação e circunstância (somados à chance; documentados). */
  modifiers: {
    knowledgeConsolidated: 0.08,
    knowledgeTheoretical: 0.04,
    preparation: 0.05,
    fatigued: -0.06,
    exhausted: -0.15,
    favorableEnvironment: 0.04,
    adverseEnvironment: -0.06,
    reckless: -0.08,
  },
  /**
   * Faixas de resultado pelo sorteio r ∈ [0,1) e chance p (§50): r < 0,15p excepcional; r < 0,5p
   * completo; r < p sucesso; r < p + 0,10 parcial; r < p + 0,16 sucesso com custo; r < p + 0,24
   * inconclusivo; r ≥ 0,985 falha grave (só em ações imprudentes/arriscadas); r ≥ 0,9 falha com
   * consequência; senão falha.
   */
  bands: { exceptional: 0.15, complete: 0.5, partial: 0.1, atCost: 0.16, inconclusive: 0.24, consequence: 0.9, severe: 0.985 },
} as const;

/** Atributos por tipo de teste (pesos somam 1). */
export const CHECK_PROFILES: Record<string, { label: string; attributes: { id: AttributeId; weight: number }[] }> = {
  social: { label: 'Persuasão e trato social', attributes: [{ id: 'charisma', weight: 0.6 }, { id: 'wisdom', weight: 0.25 }, { id: 'perception', weight: 0.15 }] },
  deception: { label: 'Enganar', attributes: [{ id: 'charisma', weight: 0.5 }, { id: 'intelligence', weight: 0.3 }, { id: 'willpower', weight: 0.2 }] },
  humor: { label: 'Timing cômico', attributes: [{ id: 'charisma', weight: 0.6 }, { id: 'perception', weight: 0.4 }] },
  perception: { label: 'Percepção', attributes: [{ id: 'perception', weight: 0.7 }, { id: 'wisdom', weight: 0.3 }] },
  investigation: { label: 'Investigação', attributes: [{ id: 'intelligence', weight: 0.5 }, { id: 'perception', weight: 0.5 }] },
  knowledge: { label: 'Conhecimento aplicado', attributes: [{ id: 'intelligence', weight: 0.6 }, { id: 'wisdom', weight: 0.4 }] },
  physical: { label: 'Esforço físico', attributes: [{ id: 'agility', weight: 0.5 }, { id: 'constitution', weight: 0.5 }] },
  stealth: { label: 'Discrição', attributes: [{ id: 'agility', weight: 0.6 }, { id: 'perception', weight: 0.4 }] },
  willpower: { label: 'Autocontrole', attributes: [{ id: 'willpower', weight: 0.7 }, { id: 'wisdom', weight: 0.3 }] },
  performance: { label: 'Atuação', attributes: [{ id: 'charisma', weight: 0.5 }, { id: 'agility', weight: 0.2 }, { id: 'willpower', weight: 0.3 }] },
};

/** Quantidade de escolhas por modo (§19). Nunca preenche com redundâncias para atingir o número. */
export const ChoiceCountRules: Record<Exclude<NarrativePrefs['choiceMode'], 'custom'>, number> = { compact: 6, balanced: 10, wide: 12, extended: 15 };

/**
 * Extensão das narrações em palavras (7.2 §6): objetivos flexíveis, nunca limites rígidos. Cenas
 * simples não são esticadas e nada é repetido para atingir a meta.
 */
export const LengthTargets: Record<Exclude<NarrativePrefs['length'], 'adaptive'>, { min: number; max: number; label: string }> = {
  brief: { min: 150, max: 350, label: 'Breve' },
  normal: { min: 400, max: 800, label: 'Normal' },
  immersive: { min: 800, max: 1500, label: 'Imersivo' },
  literary: { min: 1500, max: 2500, label: 'Literário' },
  epic: { min: 2500, max: 4000, label: 'Épico' },
};

/** Minutos padrão de ações curtas (o motor temporal arredonda para no mínimo 5). */
export const ActionTiming = { minimumMinutes: 5, speech: 5, conversation: 15, observe: 10, wait: 15, defaultStudy: 120, defaultRest: 60, maxCustomMinutes: 16 * 60 } as const;

/** Janelas do estado narrativo (o restante vai para a memória). */
export const NarrativeWindows = { interactionsPerScene: 40, pastScenes: 30, pastChapters: 20, processed: 300, bodyLines: 1500, maxRegenerations: 20, reading: 800, flags: 400, recentBeats: 60 } as const;

/**
 * Passagens (7.2 §7–§9): quantos acontecimentos uma continuação encadeia antes de devolver a palavra,
 * conforme o ritmo; e quando um capítulo longo vira o próximo (nunca com decisão pendente).
 */
export const PassageRules = {
  beatsByPace: { contemplative: 2, slow: 3, balanced: 4, fast: 6, adaptive: 4 },
  /** Espera máxima (min) até o próximo acontecimento numa única continuação (o resto é avanço de tempo). */
  maxWaitMinutes: 18 * 60,
  /** Linhas do corpo a partir das quais o capítulo termina no próximo ponto natural. */
  chapterBreakLines: 700,
  /** Cada semana do cotidiano vira um capítulo (começa na segunda-feira). */
  weeklyChapters: true,
  /** Intervalo de sono considerado na espera entre acontecimentos (minutos do dia). */
  nightStart: 22 * 60,
  nightEnd: 6 * 60 + 30,
} as const;

/** Limites de respostas de IA (§106). */
export const AiResponseLimits = { maxChars: 24_000, maxDepth: 6, maxBlocks: 40, maxChoices: 20, maxRepairAttempts: 1 } as const;

/** Graus que contam como sucesso para fins de narração e memória. */
export const SUCCESS_GRADES: readonly OutcomeGrade[] = ['exceptional', 'complete', 'success', 'partial', 'success-at-cost'];

/** Preferências iniciais derivadas das preferências da criação (etapa 2). */
export const DEFAULT_PREFS: NarrativePrefs = {
  length: 'literary',
  style: 'balanced',
  customStyle: '',
  dialogues: 'many',
  perspective: 'second',
  pace: 'adaptive',
  choiceMode: 'wide',
  choiceCount: 12,
  humor: 'occasional',
  variety: 'very-wide',
  ordering: 'varied',
  showTags: false,
  showCategories: false,
  riskDisplay: 'general',
  collapseReports: true,
  immersive: false,
  economy: 'balanced',
  mode: 'chapters',
  showDuration: false,
  showRewards: false,
  showChance: false,
  autoMinorActions: true,
  autoContinue: true,
  stopOnDecision: true,
  stopOnCritical: true,
  reports: 'milestones',
  streaming: true,
};
