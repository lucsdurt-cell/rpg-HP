/**
 * Configuração ÚNICA e versionada de todas as fórmulas do motor de atributos (etapa 3).
 * Nenhuma constante de balanceamento deve aparecer fora deste arquivo (ver docs/BALANCING.md).
 * Ao alterar qualquer valor, incremente MECHANICS_RULES_VERSION: campanhas registram a versão
 * usada e ganhos históricos nunca são recalculados retroativamente.
 */
import type { AttributeId } from '@/types/creationEnums';

export const MECHANICS_RULES_VERSION = '1.0.0';

/** Ponto fixo: 1 ponto de atributo = 10 000 unidades internas (4 casas decimais exatas). */
export const FIXED_SCALE = 10_000;

export const AttributeRules = {
  /** Limite técnico seguro de um atributo (não é teto de game design). 1e5 × 1e4 = 1e9 unidades. */
  techMax: 100_000,
  /** Limite técnico da soma de atributos (12 × techMax). */
  totalTechMax: 1_200_000,
  /** Sorte não é treinada por atividades; só muda por eventos especiais limitados. */
  luck: {
    trainable: false,
    /** Teto de game design da sorte natural (pode ser maior se a criação definiu valor superior). */
    naturalCeiling: 100,
    /** Variação máxima por evento especial validado. */
    maxShiftPerEvent: 3,
    /** Deslocamento máximo de probabilidade (pontos percentuais / 100). */
    maxProbabilityShift: 0.04,
    /** Escala de saturação: shift = max × L / (L + scale). */
    probabilityScale: 60,
  },
} as const;

export const ProgressionRules = {
  /** D(A) = 1 + (A/K)^P — dificuldade de avançar no valor A. */
  curveK: 100,
  curveP: 1.35,
  /** Zona de desaceleração perto de um limite individual (fração do limite). */
  limitZoneFraction: 0.15,
  /** Velocidade de progressão da campanha (separada da dificuldade). */
  speed: { 'very-slow': 0.6, slow: 0.8, normal: 1, fast: 1.3, custom: 1 } as const,
  /** Teto natural padrão por categoria de potencial (pontos por atributo; null = sem teto). */
  potentialCeilings: { limited: 250, common: 500, elevated: 1000, exceptional: 2000, unlimited: null } as const,
  /** Velocidade de aprendizado individual: independente do potencial (permitido 0,5–1,5). */
  learningSpeed: { min: 0.5, max: 1.5, default: 1 },
} as const;

export const TrainingRules = {
  /** Esforço (unidades de dificuldade 1) por hora produtiva em condições neutras. Calibrado. */
  baseEffortPerHour: 0.62,
  maxSessionHours: 16,
  /** Horas além do limite produtivo da atividade rendem esta fração, até 2× o limite. */
  overtimeYield: 0.4,
  /** Horas além do limite produtivo cansam mais (multiplicador da fadiga dessas horas). */
  overtimeFatigue: 1.6,
  intensity: {
    light: { effort: 0.6, fatigue: 0.45 },
    moderate: { effort: 1, fatigue: 1 },
    intense: { effort: 1.3, fatigue: 1.6 },
    extreme: { effort: 1.4, fatigue: 2.7 },
  },
  quality: { poor: 0.7, adequate: 1, good: 1.15, excellent: 1.3 },
  guidance: { none: 1, peer: 1.05, teacher: 1.2, master: 1.35 },
  resources: { none: 0.8, basic: 1, good: 1.1, excellent: 1.2 },
  environment: { adverse: 0.85, normal: 1, favorable: 1.05 },
  /** Grupos limitados (produto dos fatores do grupo é recortado neste intervalo). */
  groups: {
    quality: [0.5, 1.6],
    predisposition: [0.7, 1.4],
    condition: [0.1, 1.05],
    /** Multiplicador combinado total (exceto horas e intensidade). */
    total: [0.02, 2.6],
  },
  /** Afinidades (-2..2): específica da área OU geral — nunca as duas. */
  affinity: { specificPerLevel: 0.08, generalPerLevel: 0.05 },
  /** Atributo Afinidade mágica em atividades mágicas: 1 + max × A/(A + scale). */
  magicalAffinityAttr: { max: 0.12, scale: 250 },
  /** Adequação da dificuldade: razão r = (desafio+10)/(nível+10); pontos (r, fator) interpolados. */
  adequacyCurve: [
    [0.25, 0.15],
    [0.6, 0.6],
    [0.85, 1],
    [1.3, 1],
    [2, 0.55],
    [3, 0.2],
    [4, 0.05],
  ] as ReadonlyArray<readonly [number, number]>,
  adequacySmoothing: 10,
  /** Falha por dificuldade excessiva: p = min(max, (r - start) × slope) × redução por orientação. */
  failure: { start: 1.4, slope: 0.5, max: 0.9, effortOnFailure: 0.35, fatigueOnFailure: 1.25 },
  guidanceFailureReduction: { none: 1, peer: 0.9, teacher: 0.7, master: 0.55 },
  /** Repetição: fator = max(piso, 1/sqrt(1 + carga/H0)). Carga decai com o tempo de jogo processado. */
  repetition: { h0: 200, floor: 0.4, deliberateFloor: 0.7, deliberateLoadFactor: 0.5, decayHours: 24 * 21, progressiveChange: 0.1 },
  /** Métodos: bônus por características reais (nunca pelo nome). */
  method: {
    stepBonus: { observation: 0.01, theory: 0.02, guidance: 0.02, execution: 0, analysis: 0.03, correction: 0.04, optimization: 0.02, consolidation: 0.02 },
    spacedReviewBonus: 0.03,
    max: 1.15,
    min: 0.9,
    /** Método sem execução prática não treina atributos práticos tão bem. */
    noExecutionPenalty: 0.95,
  },
  /**
   * Fundamentos (conhecimento prévio e experiência na área da atividade): iniciantes aprendem
   * com menos eficiência até formar a base. fator = piso + (1 − piso) × min(1, F/referência),
   * F = teoria + prática da área + experiência da categoria × peso. Nunca passa de 1.
   */
  foundation: { floor: 0.45, reference: 300, experienceWeight: 0.2 },
  /**
   * Excesso de treino: fadiga que ultrapassaria 100 vira sobrecarga — dano leve à saúde e
   * condição temporária que reduz o aprendizado (acumula até 3×, 72 h de jogo).
   */
  overtraining: { learningMultiplier: 0.8, hours: 72, maxStacks: 3, healthDamagePerExcess: 0.003 },
  /** Energia gasta em atividades mágicas: custo/h = taxa × intensidade × max(1, desafio). */
  energyRatePerHour: 0.11,
  /** Experiência obtida por hora de atividade que registra experiência. */
  experiencePerHour: 0.6,
  /** Recondicionamento: cada hora de treino reduz a perda de condicionamento nesta fração. */
  reconditionPerHour: 0.004,
} as const;

export const ConsolidationRules = {
  /** Eventos de consolidação: fração do esforço pendente convertida e eficiência. */
  events: {
    sleep: { fraction: 0.7, efficiency: 0.95 },
    review: { fraction: 0.5, efficiency: 0.9 },
    'spaced-repetition': { fraction: 0.6, efficiency: 1 },
    'practical-application': { fraction: 0.45, efficiency: 0.95 },
    'error-correction': { fraction: 0.4, efficiency: 1 },
    rest: { fraction: 0.25, efficiency: 0.9 },
  },
  quality: { poor: 0.75, adequate: 1, good: 1.05, excellent: 1.1 },
  /** Sono curto consolida menos: fração × min(1, horas / referência). */
  sleepReferenceHours: 7.5,
  /** Perda diária do esforço pendente não consolidado. */
  pendingDecayPerDay: 0.1,
  /** Fadiga mental alta reduz a consolidação: fator mínimo. */
  mentalFatigueFloor: 0.6,
} as const;

export const EnergyRules = {
  /** Energia máxima (PM) = Reserva mágica efetiva × fator. */
  conversionFactor: 1,
  minimumMax: 1,
  /** Estados por fração da energia disponível sobre a máxima. */
  states: { reduced: 0.6, low: 0.35, critical: 0.15 },
  /** Eficiência por controle: E(C) = Emax × C/(C + K), aplicada só ao desperdício evitável. */
  efficiencyMax: 0.8,
  efficiencyK: 250,
  wasteShare: 0.5,
  masteryWasteReduction: 0.5,
  adverseMultiplier: 1.25,
  minCost: 0.5,
  minCostFraction: 0.25,
  equipmentCostRange: [0.85, 1.1] as readonly [number, number],
  /** Energia baixa: penalidade de produtividade/controle em atividades mágicas. */
  lowEnergyFactor: { normal: 1, reduced: 0.97, low: 0.85, critical: 0.6, exhausted: 0 },
} as const;

export const VitalRules = {
  /** Saúde máxima = base + K × sqrt(Constituição efetiva). */
  healthBase: 50,
  healthK: 10,
  healthStates: { hurt: 0.75, badlyHurt: 0.4, critical: 0.15 },
  /** Ferimentos graves impedem a recuperação acima desta fração da saúde máxima. */
  severeInjuryRecoveryCap: 0.6,
} as const;

export const FatigueRules = {
  /** Acúmulo por hora com carga 1 e intensidade moderada (antes da resistência). */
  accrualPerHour: { physical: 6, mental: 5.5, magical: 5 },
  /** Resistência: 1 + a × log10(1 + X/b), X = atributo associado. */
  resistance: { a: 0.6, b: 20 },
  resistanceAttribute: { physical: 'constitution', mental: 'willpower', magical: 'magicalControl' } as const,
  /** Penalidade de produtividade: 1 até `free`; linear até `floor` em 100. */
  productivity: { free: 25, floor: 0.15 },
  /** Penalidade em valores efetivos: começa em `start`, chega a `max` em 100. */
  effective: { start: 40, max: 0.3 },
  /** Atributos afetados por cada fadiga (atributo com duas fadigas usa a maior penalidade). */
  affects: {
    physical: ['agility', 'constitution', 'perception'],
    mental: ['intelligence', 'wisdom', 'willpower', 'perception', 'charisma'],
    magical: ['magicalControl', 'magicalPower'],
  } as Record<'physical' | 'mental' | 'magical', AttributeId[]>,
  states: { productive: 15, tired: 40, overloaded: 65, exhausted: 85 },
  /** Treino recusado quando a fadiga relevante combinada atingir este valor. */
  refuseAt: 95,
  /** Recuperação por hora. */
  recovery: {
    sleep: { physical: 9, mental: 10, magical: 8 },
    rest: { physical: 2.5, mental: 1.5, magical: 3 },
    'active-recovery': { physical: 2.5, mental: 4, magical: 3 },
  },
} as const;

export const RecoveryRules = {
  /** Fração da energia máxima recuperada por hora. */
  energyPerHour: { sleep: 0.11, rest: 0.05, 'active-recovery': 0.03 },
  /** Fração da saúde máxima recuperada por hora (sem ferimentos graves). */
  healthPerHour: { sleep: 0.012, rest: 0.006, 'active-recovery': 0.003 },
  quality: { poor: 0.6, adequate: 1, good: 1.15, excellent: 1.3 },
  environment: { adverse: 0.8, normal: 1, favorable: 1.1 },
  /** Constituição melhora levemente a recuperação física: 1 + a × log10(1 + C/b). */
  constitutionBonus: { a: 0.1, b: 20 },
  maxRestHours: 24,
} as const;

/** Configurações de dificuldade (independentes da velocidade de progressão). */
export const DifficultyRules = {
  fatigueScale: { narrative: 0.7, easy: 0.85, normal: 1, hard: 1.15, hardcore: 1.3, custom: 1 },
  recoveryScale: { narrative: 1.25, easy: 1.1, normal: 1, hard: 0.92, hardcore: 0.85, custom: 1 },
  riskScale: { narrative: 0.5, easy: 0.75, normal: 1, hard: 1.2, hardcore: 1.4, custom: 1 },
  prerequisiteRigor: { narrative: 'lenient', easy: 'lenient', normal: 'normal', hard: 'strict', hardcore: 'strict', custom: 'normal' },
} as const;

export const ModifierRules = {
  /** Multiplicadores autorizados: produto recortado neste intervalo. */
  multiplierRange: [0.5, 2] as readonly [number, number],
  maxActive: 64,
  /** Ordem determinística de aplicação. */
  order: ['base', 'permanent', 'temporary-add', 'multiply', 'override', 'limits', 'normalize'] as const,
  /** Perda máxima de condicionamento por inatividade (fração do valor). */
  maxDeconditioning: 0.1,
  deconditioningPerYear: 0.08,
} as const;

export const EvaluationRules = {
  /** Média de potência p = 0,5: favorece equilíbrio e impede que um valor extremo domine. */
  powerMeanP: 0.5,
  /** Experiência → escala de atributo: K × sqrt(pontos). */
  experienceScale: 8,
  /** Conhecimento → escala: soma de teoria e prática dos registros relevantes (raiz da soma de quadrados). */
  knowledgeScale: 1,
} as const;

export const KnowledgeRules = {
  curveK: 60,
  curveP: 1.2,
  /** Inteligência acelera teoria: 1 + max × I/(I + scale). */
  intelligenceBonus: { max: 0.25, scale: 150 },
  /** Controle/agilidade aceleram prática: 1 + max × X/(X + scale). */
  practiceBonus: { max: 0.2, scale: 150 },
  /** Esforço de conhecimento por hora (proporção do esforço da atividade). */
  effortShare: 1,
  stages: {
    comprehension: { theory: 5, practice: 0 },
    practice: { theory: 5, practice: 5 },
    consolidated: { theory: 20, practice: 15 },
    consistent: { theory: 60, practice: 50 },
    mastery: { theory: 150, practice: 150 },
  },
} as const;

export const HistoryRules = {
  maxSnapshots: 120,
  maxEvents: 150,
  maxProcessedOperations: 200,
  maxFamiliarity: 64,
} as const;
