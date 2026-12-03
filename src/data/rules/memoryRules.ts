/**
 * Parâmetros da memória persistente, da recuperação de contexto e da retenção (etapa 5).
 * Mudanças devem ser versionadas e documentadas em docs/MEMORY_SYSTEM.md e docs/CONTEXT_RETRIEVAL.md.
 */
import type { Importance } from '@/services/validation/memorySchemas';

export const MEMORY_RULES_VERSION = '0.5.0';

/** Pesos da pontuação de relevância (§84). A soma não precisa ser 1; a explicação mostra cada parcela. */
export const RelevanceWeights = {
  entity: 30,
  subject: 22,
  location: 10,
  importance: { trivial: 0, common: 4, relevant: 9, important: 15, fundamental: 22 } satisfies Record<Importance, number>,
  pinned: 12,
  /** Recência: no máximo este valor, decaindo com meia-vida em dias (nunca domina a pontuação). */
  recencyMax: 8,
  recencyHalfLifeDays: 365,
  activeObjective: 12,
  pendingCommitment: 14,
  causal: 10,
  activePromise: 18,
  pendingConsequence: 14,
} as const;

/** Diversidade (§85): no máximo N itens por assunto repetitivo; o restante vira agregado. */
export const DiversityRules = { maxPerTopic: 2 } as const;

/**
 * Orçamento de contexto (§88). Estimativa em caracteres (≈ 4 caracteres por token como aproximação
 * declarada — sem tokenizer do modelo, nunca apresentada como contagem exata).
 */
export const ContextBudget = {
  totalChars: 24_000,
  charsPerTokenEstimate: 4,
  sections: {
    instructions: 0.08,
    state: 0.16,
    situation: 0.08,
    characters: 0.12,
    memories: 0.3,
    recent: 0.12,
    mechanics: 0.06,
    rules: 0.08,
  },
  immediate: { maxRecentDecisions: 5, maxPresent: 12, maxRecentEvents: 12 },
} as const;
export type ContextSection = keyof typeof ContextBudget.sections;

/** Políticas de retenção (§79) — aplicadas a backups/checkpoints, nunca a registros essenciais. */
export const RetentionDefaults = {
  free: { autoCheckpoints: 8, backups: 6, budgetBytes: 60_000_000 },
  restricted: { autoCheckpoints: 6, backups: 6, budgetBytes: 40_000_000 },
  hardcore: { autoCheckpoints: 3, backups: 4, budgetBytes: 30_000_000 },
} as const;

/** Limites de segurança da importação (§117). */
export const ImportLimits = {
  maxFileBytes: 64 * 1024 * 1024,
  maxExpandedBytes: 256 * 1024 * 1024,
  maxDepth: 48,
  maxRecords: 600_000,
  maxStringChars: 250_000,
} as const;

/** Paginação padrão (§113). */
export const PageSizes = { journal: 30, search: 20, timeline: 50, chapters: 25, checkpoints: 50 } as const;

/** Checkpoints automáticos: só após mudanças relevantes, com intervalo mínimo no tempo do mundo. */
export const AutoCheckpointRules = {
  /** Avanços maiores que isto (minutos do mundo) ganham checkpoint antes e depois. */
  advanceMinutes: 7 * 1440,
  /** Intervalo mínimo entre checkpoints automáticos de período (minutos do mundo). */
  periodMinutes: 30 * 1440,
} as const;
