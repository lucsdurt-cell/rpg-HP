/**
 * Regras temporais centralizadas e versionadas (etapa 4). Mudanças de parâmetros exigem nova
 * versão e registro em docs/BALANCING.md e docs/TIME_SYSTEM.md. Resultados históricos já
 * confirmados nunca são recalculados quando uma regra muda (a campanha guarda a versão usada).
 */
export const TIME_RULES_VERSION = '0.4.0';

/** Minutos de jogo por unidade fixa. Meses, anos, décadas e séculos usam o calendário real. */
export const MINUTES = { minute: 1, hour: 60, day: 1440, week: 10_080 } as const;

/*
 * Convenções fixas do calendário (implementadas e testadas em engine/time/calendar.ts, não são
 * parâmetros ajustáveis): gregoriano proléptico para todas as datas; somar meses a 31/jan ajusta
 * para o último dia válido do mês de destino.
 */
export const CalendarRules = {
  /** Limites técnicos seguros (minutos absolutos cabem com folga em inteiros exatos do JS). */
  minYear: 1,
  maxYear: 9999,
  /** Aniversário de 29/fev em ano não bissexto é comemorado em 28/fev (convenção do jogo). */
  leapBirthdayPolicy: 'feb-28' as const,
  /** Hora inicial quando uma data antiga (só dia) é convertida em instante. */
  defaultStartMinuteOfDay: 8 * 60,
};

export const SchedulingRules = {
  /** Máximo de ocorrências futuras calculadas sob demanda numa única consulta (nada é pré-gerado). */
  maxOccurrencesPerQuery: 2_000,
  /** Limite de definições por personagem (proteção contra estados corrompidos, não regra de jogo). */
  maxRoutines: 120,
  maxAppointments: 400,
  maxProjects: 200,
  maxEvents: 600,
  /*
   * As durações das necessidades básicas (higiene 30 + 15 min; refeições 30 + 45 + 45 min) são
   * definidas nas próprias rotinas básicas (engine/time/routines.ts → basicRoutineSpecs), que o
   * jogador pode editar. Não há parâmetro global paralelo (evita duas fontes de verdade).
   */
  /** Fração de produtividade de uma atividade secundária em multitarefa compatível. */
  secondaryProductivity: 0.4,
  /**
   * Rotina de horário FIXO com política "encurtar": duração mínima útil = esta fração da
   * duração (nunca menos que `minShortenedMinutes`). Flexíveis usam a mínima configurada.
   */
  minShortenedFraction: 0.25,
  minShortenedMinutes: 15,
  /** Aviso de sobrecarga: horas de atividades exigentes por dia acima deste valor. */
  overloadDemandingHours: 12,
};

/** Sono e alimentação (estados abstratos; nada de calorias). */
export const NeedsRules = {
  /** Necessidade de sono por faixa etária (horas). Configurável por personagem; etapa 19 refina. */
  sleepNeedByAge: [
    { maxAge: 5, hours: 11 },
    { maxAge: 12, hours: 10 },
    { maxAge: 17, hours: 9 },
    { maxAge: 64, hours: 8 },
    { maxAge: 10_000, hours: 7.5 },
  ],
  /** Dívida de sono acumulada (horas) a partir da qual surgem consequências graduais. */
  sleepDebt: {
    mild: 4,
    serious: 12,
    severe: 24,
    /** Teto de dívida rastreada (dormir mais não gera "crédito" infinito). */
    max: 72,
    /** Fadiga mental extra por hora de dívida, aplicada por dia (centésimos de fadiga). */
    mentalFatiguePerDebtHour: 0.6,
    physicalFatiguePerDebtHour: 0.3,
    /*
     * Avaliação a cada sono principal (≥ 3 h): dívida += necessidade − minutos dormidos (abate 1:1
     * quando dorme mais que a necessidade). Cochilos (< 3 h) abatem os próprios minutos. Noite sem
     * sono principal (mais de 26 h desde o último despertar) soma a necessidade do dia.
     */
    /**
     * Sono de recuperação automático: com dívida, o sono básico dura a necessidade + até estas
     * horas extras (deitar mais cedo; o horário de despertar não muda).
     */
    recoveryExtraHoursPerNight: 2,
    /** Multiplicador de aprendizado enquanto a dívida persistir (modificador renovado a cada dia). */
    learningMultiplier: { mild: 0.95, serious: 0.85, severe: 0.7 },
  },
  /** Refeições esperadas por dia (proporcionais à parte do dia processada). */
  meals: { perDay: 3 },
  nutrition: {
    /** Refeições perdidas acumuladas a partir das quais o estado muda. */
    underfedAfterMissedMeals: 3,
    starvingAfterMissedMeals: 9,
    /** Rebaixamento de qualidade de descanso/sono conforme o estado. */
    restQualityPenalty: { fed: 0, underfed: 1, starving: 2 } as Record<'fed' | 'underfed' | 'starving', number>,
    learningMultiplier: { fed: 1, underfed: 0.95, starving: 0.8 } as Record<'fed' | 'underfed' | 'starving', number>,
    /** Refeições completas recuperam o estado (cada dia bem alimentado abate 3 refeições perdidas). */
    recoveryPerFedDay: 3,
  },
  /** Hora padrão de despertar (minuto do dia) para o sono básico automático. */
  defaultWakeMinute: 7 * 60,
};

export const RoutineRules = {
  /** Ciclo máximo (dias) do padrão "ciclo de N dias" usado pelas sequências de método (§32). */
  maxCycleDays: 120,
  /** Sequência de método: até 12 fases, 1–14 sessões por fase, 0–6 dias de pausa entre ciclos. */
  sequence: { maxPhases: 12, maxSessions: 14, maxRestDays: 6 },
  /** Intensidades permitidas e sua tradução para o motor de treino (etapa 3). */
  intensities: ['light', 'moderate', 'intense', 'extreme'] as const,
  /**
   * Adaptação por fadiga (0–100), só em treinos de rotinas cuja política permite:
   * ≥ 60 desce um nível de intensidade (Automação → Ajustar intensidade);
   * ≥ 85 troca o treino por descanso (Automação → Priorizar descanso).
   */
  adaptation: { reduceIntensityAtFatigue: 60, restInsteadAtFatigue: 85 },
  /** Histórico resumido por rotina (contadores; ocorrências individuais não são armazenadas). */
  maxNotes: 20,
};

/** Automação por campanha (Configurações → Automação). Desligar nunca muda regras, só decisões automáticas. */
export const AutomationRules = {
  /**
   * Consolidar conhecimentos (revisão automática): com esforço pendente de consolidação acima do
   * mínimo, a primeira lacuna livre do dia dentro da janela vira uma revisão desta duração (uma por
   * dia; nunca desloca nada). Sono e descanso consolidam sempre, com ou sem a opção.
   */
  autoReview: { minutes: 30, windowStartMinute: 8 * 60, windowEndMinute: 21 * 60, minPendingPoints: 0.1, quality: 'adequate' as const },
};

export const ProjectRules = {
  /** Fração mínima de uma sessão útil para que um projeto receba esforço. */
  minUsefulMinutes: 15,
  maxStages: 24,
};

export const TimeAdvanceRules = {
  /** Durações rápidas oferecidas pela interface (minutos ou unidades de calendário). */
  quickOptions: [
    { id: '15m', amount: 15, unit: 'minute' },
    { id: '30m', amount: 30, unit: 'minute' },
    { id: '1h', amount: 1, unit: 'hour' },
    { id: '3h', amount: 3, unit: 'hour' },
    { id: '1d', amount: 1, unit: 'day' },
    { id: '1w', amount: 1, unit: 'week' },
    { id: '1mo', amount: 1, unit: 'month' },
    { id: '3mo', amount: 3, unit: 'month' },
    { id: '6mo', amount: 6, unit: 'month' },
    { id: '1y', amount: 1, unit: 'year' },
    { id: '5y', amount: 5, unit: 'year' },
    { id: '10y', amount: 10, unit: 'year' },
    { id: '50y', amount: 50, unit: 'year' },
    { id: '100y', amount: 100, unit: 'year' },
  ] as const,
  /** A partir desta duração (dias) a interface exige confirmação informativa. */
  confirmAboveDays: 30,
  /** Limite de uma única solicitação (anos). */
  maxYearsPerRequest: 200,
  /**
   * Blocos agrupados: mudança relativa máxima de qualquer atributo por bloco extrapolado.
   * 0,5% por bloco mantém a diferença acumulada abaixo da tolerância documentada (1%).
   */
  batchTolerance: 0.005,
  /** Tamanho máximo de um bloco agrupado (semanas). */
  maxBatchWeeks: 13,
  /** Tolerância documentada entre modos de avanço (diferença relativa de atributos). */
  equivalenceTolerance: 0.01,
  /** Ponto seguro de cancelamento / progresso a cada N dias processados (em tempo real: lote). */
  yieldEveryDays: 14,
};

export const RELEVANCE_IDS = ['routine', 'informative', 'relevant', 'important', 'critical'] as const;
export type Relevance = (typeof RELEVANCE_IDS)[number];
export const RELEVANCE_ORDER: Record<Relevance, number> = { routine: 0, informative: 1, relevant: 2, important: 3, critical: 4 };

export const InterruptionRules = {
  /**
   * Políticas de avanço: mesma mecânica; muda só a frequência de interrupções e o agrupamento
   * PADRÃO do relatório (o jogador pode reagrupar qualquer relatório depois, sem mudar resultados).
   */
  policies: {
    detailed: { stopAt: 'relevant' as Relevance, reportGranularity: 'day' as const },
    balanced: { stopAt: 'important' as Relevance, reportGranularity: 'week' as const },
    accelerated: { stopAt: 'critical' as Relevance, reportGranularity: 'month' as const },
  },
  /** Política personalizada: paradas escolhidas pelo jogador; relatório agrupado por semana. */
  customReportGranularity: 'week' as const,
  /** Acontecimentos críticos sempre interrompem, em qualquer política (não configurável). */
  criticalAlwaysStops: true as const,
};

/*
 * Ordem determinística no MESMO instante (estrutural, implementada em engine/time/advance.ts e
 * engine/time/events.ts): expirações → término de atividades → acontecimentos programados → início
 * de atividades. Entre acontecimentos simultâneos: dependências → prioridade (maior) → id.
 */

export const AggregationRules = {
  /** Linhas de histórico mantidas antes de compactar (por personagem). */
  maxTimelineEntries: 400,
  /** Resumos de período mantidos (cada um cobre um intervalo inteiro). */
  maxPeriodSummaries: 240,
  /** Amostras mensais de atributos para gráficos (agregação automática acima disso). */
  maxSeriesPoints: 1_200,
  /** Relatórios guardados por campanha. */
  maxReports: 30,
};
