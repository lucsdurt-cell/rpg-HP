/**
 * Parâmetros da linha temporal (etapa 8). Mudanças devem ser versionadas e documentadas em
 * docs/BALANCING.md §15 e docs/HISTORICAL_SIMULATION.md.
 */
import type { Belief, Channel } from '@/types/history';

export const HISTORY_RULES_VERSION = '0.8.0-1';

export const HistoryRules = {
  /** Passos por sincronização (acontecimentos, consequências e notícias). Excedente fica para a próxima (nada é descartado). */
  maxStepsPerSync: 3000,
  /** Reavaliações por mudança (fila); protege contra cascatas infinitas. */
  maxQueuePerStep: 200,
  /** Profundidade máxima de consequências encadeadas no mesmo instante. */
  maxCascadeDepth: 16,
  /** Limites de armazenamento (o esquema valida). Acima deles, registros comuns antigos são resumidos, nunca os importantes. */
  maxRecords: 7000,
  maxKnowledge: 7000,
  maxNews: 500,
  /** Operações lembradas para idempotência (as mais recentes). */
  maxProcessed: 600,
  /** Atraso de cada canal até a notícia chegar ao protagonista (minutos). */
  newsDelay: { prophet: 1440, school: 120, letter: 2880, rumor: 4320, official: 1440, none: 0 } satisfies Record<Channel, number>,
  /** Crença registrada quando a notícia chega por cada canal (nunca "confirmado" por jornal). */
  newsBelief: { prophet: 'testimony', school: 'testimony', letter: 'testimony', rumor: 'rumor', official: 'testimony', none: 'rumor' } satisfies Record<Channel, Belief>,
  beliefRank: { false: 0, rumor: 1, contested: 1, suspicion: 2, testimony: 3, evidence: 4, confirmed: 5 } satisfies Record<Belief, number>,
  /** Conhecimento prévio autorizado (§29): o protagonista só SUSPEITA; nunca vira prova. */
  priorKnowledgeBelief: { none: null, suspicions: 'rumor', authorized: 'suspicion' } as const,
  /** Teto de escala por origem de acontecimentos originais (§14: proporcionalidade). */
  originalScaleCap: { player: 'local', narrative: 'local', ai: 'interpersonal', engine: 'historical', test: 'historical' } as const,
  /** Contar a alguém (§31): quem ouve nunca recebe mais que testemunho; boato continua boato. */
  shareBelief: { false: 'false', rumor: 'rumor', contested: 'rumor', suspicion: 'rumor', testimony: 'suspicion', evidence: 'testimony', confirmed: 'testimony' } satisfies Record<Belief, Belief>,
  /** Notícias sem cena por passagem (as demais esperam a próxima). */
  newsPerPassage: 2,
} as const;
