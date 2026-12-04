/**
 * Parâmetros da vida acadêmica (etapa 10). Versionar qualquer mudança (`SCHOOL_RULES_VERSION`) e
 * atualizar `docs/BALANCING.md` §17. Nenhum parâmetro concede conhecimento: o aprendizado vem do
 * motor da etapa 3 (aulas, estudo e prática executados pelo tempo); aqui só se define COMO o que foi
 * aprendido é distribuído pelas unidades do currículo e como as avaliações o medem.
 */

export const SCHOOL_RULES_VERSION = '0.10.0-1';

/** Configuração da escola na campanha (§206). Opções narrativas e de IA já existem nas preferências da narrativa. */
export const DEFAULT_SCHOOL_CONFIG = {
  schoolSimulationEnabled: true,
  academicProgressionEnabled: true,
  independentNpcEducation: true,
  schoolCalendarEnabled: true,
  schoolAttendanceEnabled: true,
  automaticRoutineClasses: true,
  academicKnowledgeGraph: true,
  personalizedStudyMethods: true,
  independentStudyEnabled: true,
  electiveSubjectsEnabled: true,
  advancedStudyAllowed: true,
  housePointsEnabled: true,
  houseCupEnabled: true,
  schoolClubsEnabled: true,
  academicReports: 'milestone_based' as 'milestone_based' | 'weekly' | 'off',
  schoolSimulationResolution: 'adaptive' as 'adaptive' | 'detailed' | 'aggregate',
};
export type SchoolConfig = typeof DEFAULT_SCHOOL_CONFIG;

export const SchoolRules = {
  /** Grade horária: 6 períodos diurnos de 60 min (segunda a sexta) + astronomia à noite. */
  timetable: {
    periods: [9 * 60, 10 * 60 + 10, 11 * 60 + 20, 13 * 60 + 30, 14 * 60 + 40, 15 * 60 + 50],
    periodMinutes: 60,
    /** Noites de astronomia (início) por ano escolar; 70 min, sem cruzar a meia-noite. */
    astronomyStart: 22 * 60 + 30,
    astronomyMinutes: 70,
    sessionsPerWeek: 2,
    /** Aulas de voo só no primeiro período (até as férias de Natal). */
    flyingUntil: { month: 12, day: 20 },
  },
  /**
   * Ritmo e exigências. `referenceEffortPerHour` é o esforço de conhecimento por hora de aula de
   * referência, MEDIDO no motor da etapa 3 (personagem com atributos 1, qualidade adequada, professor:
   * 69 aulas de Feitiços → teoria 20,0 e prática 28,4 pontos ⇒ 0,81 por hora × parcela; teste
   * `schoolCalibration`). As exigências de cada unidade saem dele: o que uma turma que assiste a
   * todas as aulas aprende no ano, multiplicado por `requirementFactor` (só a aula, sem estudo,
   * fica um pouco abaixo de "proficiente").
   */
  pace: { referenceEffortPerHour: 0.81, expectedSessionsPerYear: 69, expectedAstronomyPerYear: 34, requirementFactor: 1.1 },
  /** Estados de aprendizado pela fração da exigência da unidade (teoria e prática separadas). */
  learning: { introduced: 0.05, understood: 0.5, practiced: 0.5, proficient: 1, advanced: 1.8 },
  /** Estudo antecipado (§52): pré-requisitos ao menos "compreendidos". */
  advancedStudy: { prerequisiteTheory: 0.5 },
  /** Deveres: um por disciplina a cada `everyWeeks` semanas, minutos por ano escolar, prazo em dias. */
  homework: { everyWeeks: 1, baseMinutes: 30, perYearMinutes: 10, dueDays: 7, maxOpen: 60 },
  attendance: { warnAfterMisses: 3, letterAfterMisses: 6 },
  /** Notas (§105): limiar mínimo da pontuação (0–1,5) para cada conceito. */
  grades: { O: 1.1, E: 0.9, A: 0.7, P: 0.5, D: 0.3, T: 0 },
  /** Peso dos componentes da pontuação de uma prova. */
  assessment: {
    knowledge: 0.7,
    experience: 0.08,
    attributes: 0.12,
    preparation: 0.1,
    /** Atributos contam com teto (nunca aprovam sozinhos). */
    attributeCap: 0.15,
    /** Variação do dia da prova (sorteio determinístico) ±. */
    luck: 0.06,
    /** Penalidade máxima por fadiga no dia. */
    fatigue: 0.15,
  },
  /** Conceitos que aprovam (N.O.M. e exames anuais). */
  passing: ['O', 'E', 'A'] as const,
  exams: { startDay: 2, theoryMinute: 9 * 60 + 30, practicalMinute: 14 * 60, theoryMinutes: 120, practicalMinutes: 60, resultsDay: { month: 7, day: 25 } },
  /** Pontos das casas (§123–§127). Chances por aula e por casa; valores em pontos inteiros. */
  points: { awardChance: 0.12, deductChance: 0.1, min: 5, max: 10, favorAward: 1.5, favorDeduct: 0.4, againstDeduct: 1.3, protagonistAward: 0.18, maxLedger: 400 },
  /** Disciplina (§129–§132). Chance-base de descoberta por severidade e mitigação por furtividade. */
  discipline: { baseDetection: [0, 0.15, 0.25, 0.35, 0.5, 0.65], stealthMitigation: 0.5, witnessBonus: 0.25, pointsBySeverity: [0, 5, 10, 20, 50, 100], detentionFrom: 2, letterFrom: 3, warningsForProbation: 3 },
  library: { loanDays: 14, maxLoans: 4, searchResults: 8 },
  /** Vira-Tempo (§71): nunca automático; exige notas altas, conduta limpa e aval da direção. */
  timeTurner: { minAverage: 1, maxViolations: 0, fromYear: 3 },
  /** NPCs: optativas escolhidas por estudante (determinístico). */
  npc: { electivesMin: 2, electivesMax: 3, maxResults: 3000 },
  sync: { maxDaysPerSync: 4000, maxEvents: 400, maxLetters: 200, maxReports: 40, maxProcessed: 400 },
} as const;

/** Rótulos oficiais da escala de notas (§105), na tradução brasileira. */
export const GRADE_LABEL = { O: 'Ótimo', E: 'Excede Expectativas', A: 'Aceitável', P: 'Péssimo', D: 'Deplorável', T: 'Trasgo' } as const;
export const GRADE_ORDER = ['T', 'D', 'P', 'A', 'E', 'O'] as const;
