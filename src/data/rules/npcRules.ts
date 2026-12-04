/**
 * Parâmetros da autonomia dos NPCs e da vida social (etapa 9). Mudanças devem ser versionadas e
 * documentadas em docs/BALANCING.md §16 e nos guias docs/NPC_*.md / docs/SOCIAL_GRAPH.md.
 *
 * Tudo é determinístico (sementes da campanha + hashRoll); nenhum relógio real.
 */
import type { DimensionId, EmotionId, NeedId, NpcLifeStage, TraitId } from '@/data/npc/vocabulary';

export const NPC_RULES_VERSION = '0.9.0-1';

/** Configuração inicial (§160). As chaves de narrativa/provedor já existem nas preferências e não são duplicadas. */
export const DEFAULT_SOCIAL_CONFIG = {
  npcAutonomyEnabled: true,
  npcDecisionMode: 'utility_based',
  npcIndependentProgression: true,
  npcIndependentRelationships: true,
  npcIndependentGoals: true,
  npcMemoryEnabled: true,
  npcIndividualKnowledge: true,
  npcEmotionsEnabled: true,
  npcRoutineSimulation: true,
  npcRumorPropagation: true,
  npcRelationshipAsymmetry: true,
  npcSimulationResolution: 'adaptive',
  npcDetailedSimulation: 'relevance_based',
  romanceEnabled: true,
  /** Sempre verdadeiro: não pode ser desligado (§62). */
  ageAppropriateRelationships: true,
  showHiddenRelationshipValues: false,
  showPrivateNpcKnowledge: false,
  socialReports: 'milestone_based',
} as const;

export const NpcRules = {
  /* ---------- Personalidade (§9, §21, §22) ---------- */
  /** Desvio máximo acumulado de um traço em relação ao perfil de referência (mudança gradual). */
  maxTraitDrift: 15,
  /** Desvio máximo por acontecimento significativo (uma conversa comum nunca muda personalidade). */
  maxDriftPerEvent: 2,
  /** Ajustes por fase da vida aplicados sobre o perfil (adaptação; nunca a personalidade adulta numa criança). */
  lifeStageShift: {
    childhood: { impulsivity: 10, 'self-control': -10, patience: -8, flexibility: 6, prudence: -8, humor: 4 },
    adolescence: { impulsivity: 6, 'self-control': -5, 'recognition-need': 6, sensitivity: 4, distrust: 3 },
    youth: { independence: 4, ambition: 3 },
    adulthood: {},
    maturity: { patience: 5, prudence: 4, impulsivity: -4 },
    'old-age': { patience: 6, flexibility: -4, impulsivity: -6 },
  } satisfies Record<NpcLifeStage, Partial<Record<TraitId, number>>>,
  lifeStageAges: { childhood: 0, adolescence: 13, youth: 18, adulthood: 26, maturity: 46, 'old-age': 70 } satisfies Record<NpcLifeStage, number>,

  /* ---------- Emoções (§23–§25) ---------- */
  /** Meia-vida (horas do mundo) de cada emoção sem fatores de manutenção. */
  emotionHalfLifeHours: {
    joy: 18, sadness: 96, irritation: 8, fear: 24, anxiety: 48, enthusiasm: 24, shame: 72, pride: 48, frustration: 24, relief: 12,
    curiosity: 36, longing: 240, gratitude: 168, disappointment: 120, hope: 96, loneliness: 168,
  } satisfies Record<EmotionId, number>,
  /** Emoções fortes (≥ este valor) duram ao menos `importantMinHours` antes de decair (§24). */
  importantIntensity: 70,
  importantMinHours: 72,
  /** Abaixo disto a emoção some do estado. */
  emotionFloor: 8,
  maxEmotions: 6,

  /* ---------- Necessidades (§26) ---------- */
  /** Crescimento por dia sem atender (0–100). */
  needGrowthPerDay: { rest: 0, food: 0, safety: 0, company: 8, knowledge: 6, achievement: 4, privacy: 3, recognition: 3, fun: 7, autonomy: 2 } satisfies Record<NeedId, number>,

  /* ---------- Decisão por utilidade (§31–§33) ---------- */
  /** Pesos documentados (soma 1). A maior pontuação NÃO é garantia: há sorteio entre as melhores. */
  utility: { goal: 0.28, personality: 0.22, needs: 0.2, relations: 0.1, opportunity: 0.08, urgency: 0.07, risk: 0.05 },
  /** Alternativas plausíveis consideradas no sorteio (as N melhores dentro da margem). */
  choiceTopK: 3,
  choiceMargin: 0.12,
  /** Humor ruim reduz a disposição social/estudo; nunca anula valores. */
  moodWeight: 0.15,

  /* ---------- Relações (§42–§60) ---------- */
  /** Efeito base de cada tipo de interação nas dimensões de quem PERCEBE (A→B). Ajustado por personalidade e contexto. */
  interaction: {
    chat: { familiarity: 2, comfort: 1, affinity: 1 },
    'study-together': { familiarity: 2, respect: 1, affinity: 1, comfort: 1 },
    play: { familiarity: 2, affinity: 2, comfort: 2 },
    joke: { familiarity: 1, affinity: 2, comfort: 1 },
    help: { familiarity: 2, gratitude: 5, trust: 3, affection: 2 },
    'deep-talk': { familiarity: 3, intimacy: 3, trust: 2, affection: 2 },
    compete: { familiarity: 2, rivalry: 3, respect: 1 },
    argue: { familiarity: 1, resentment: 3, comfort: -2, affinity: -1 },
    tease: { familiarity: 1, resentment: 2, rivalry: 1 },
    work: { familiarity: 2, respect: 1, trust: 1 },
    teach: { familiarity: 2, respect: 2, admiration: 1 },
  } satisfies Record<string, Partial<Record<DimensionId, number>>>,
  /** Rendimento decrescente: o mesmo tipo de interação com a mesma pessoa na semana rende 1/(1 + n·fator). */
  repeatDecay: 0.8,
  /** Teto de ganho positivo por par por semana (soma das dimensões), contra exploração (§95). */
  weeklyGainCap: 8,
  /** Familiaridade alta rende menos novidade em conversas triviais. */
  noveltyFamiliarityPivot: 70,
  /** Estabilidade consolidada (bond) cresce com afeto+confiança mantidos; protege contra afastamento (§56–§57). */
  bondGrowthPerWeek: 0.6,
  /** Dias sem contato antes de o afeto começar a esfriar. */
  driftAfterDays: 90,
  /** Queda mensal máxima de afeto/conforto sem contato (escalada por 1 − bond/100). */
  driftPerMonth: 2,
  /** O vínculo consolidado nunca cai abaixo desta fração do afeto que o formou. */
  bondFloorFraction: 0.6,
  /** Limiares das categorias derivadas. */
  categories: {
    acquaintance: { familiarity: 15 },
    friend: { affection: 40, trust: 30, familiarity: 35 },
    closeFriend: { affection: 62, trust: 55, familiarity: 55, intimacy: 30 },
    bestFriend: { affection: 80, trust: 72, intimacy: 55 },
    rival: { rivalry: 40 },
    adversary: { resentment: 45, rivalry: 30 },
    enemy: { resentment: 70, distrust: 55 },
    ally: { trust: 50, respect: 45 },
  },
  /** Ressentimento só nasce de acontecimentos significativos; discordância comum decai rápido. */
  resentmentDecayPerMonth: 3,

  /* ---------- Romance (§61–§69) ---------- */
  romance: {
    /** Idade mínima para paixões inocentes (sem conteúdo adulto). */
    minCrushAge: 13,
    /** Idade mínima para namoro entre adolescentes. */
    minDatingAge: 14,
    /** Diferença máxima de idade entre menores. */
    maxMinorAgeGap: 2,
    /** Maioridade bruxa. */
    adultAge: 17,
    /** Requisitos mínimos para nascer interesse (de quem sente). */
    interest: { affinity: 50, comfort: 40, familiarity: 40 },
    /** Para aceitar um pedido: interesse próprio + confiança. */
    accept: { romance: 45, trust: 40 },
  },

  /* ---------- Conhecimento, rumores e promessas (§81–§94) ---------- */
  rumor: {
    /** Chance diária base de repassar um rumor por relação, escalada pela sociabilidade. */
    spreadChance: 0.12,
    /** Chance de distorção a cada repasse. */
    distortionChance: 0.1,
    /** Credibilidade mínima (0–100) para o ouvinte passar a acreditar ("crença" em vez de "boato"). */
    believeAt: 65,
    maxRumors: 300,
    /** Rumores param de circular depois disto (dias). */
    lifetimeDays: 60,
  },
  promise: {
    /** Variação de confiança por promessa cumprida (por importância 1–3). */
    keptTrust: [3, 5, 8],
    /** Queda de confiança por promessa quebrada (por importância); justificativa reduz à metade. */
    brokenTrust: [5, 10, 18],
    brokenResentment: [3, 8, 15],
  },
  /** Repetições do mesmo pedido de desculpas na mesma semana não reparam nada (§95). */
  apologyRepeatDays: 7,

  /* ---------- Memória (§89–§92) ---------- */
  memory: {
    perNpc: 40,
    /** Detalhes triviais perdem nitidez por mês (importância baixa); nunca abaixo de 0; registro da campanha preservado. */
    detailLossPerMonth: 8,
    /** A partir desta importância a memória é preservada (promessas, conflitos, marcos). */
    keepImportance: 60,
  },

  /* ---------- Simulação adaptativa (§114–§126, §157) ---------- */
  sim: {
    maxDetailed: 40,
    maxIntermediate: 400,
    /** Pontuação de relevância (0–100) para cada nível. */
    detailedAt: 60,
    intermediateAt: 25,
    /** Abaixo deste intervalo (dias) a simulação é diária; acima, por semana representativa. */
    dailyUpToDays: 21,
    /** Dias processados por sincronização; o excedente fica pendente (nada é descartado). */
    maxDaysPerSync: 3660,
    /** Pares de interação por local e período (orçamento). */
    pairsPerPlace: 3,
    /** Decisões avaliadas por período (orçamento). */
    decisionsPerSlot: 60,
    maxEvents: 2000,
    maxEdges: 6000,
    maxProposals: 6,
    maxProcessed: 400,
    /** Recorde de relatórios de simulação guardados. */
    maxReports: 12,
  },
} as const;

/** Atributos estimados: valor aos 11 anos e ganho anual por perfil de desenvolvimento (estimativa do sistema). */
export const NPC_ATTRIBUTE_ESTIMATE = {
  baseAt11: { minimal: 2, casual: 3, common: 4, dedicated: 6, intense: 8, exceptional: 10 },
  perYear: { minimal: 1.2, casual: 2.2, common: 3.5, dedicated: 5.5, intense: 8, exceptional: 12 },
  /** Expoente de crescimento por idade (rendimento decrescente). */
  agePower: 0.85,
  /** Trouxas e não-mágicos: atributos mágicos ficam no mínimo. */
  nonMagicalMagic: 0,
} as const;
