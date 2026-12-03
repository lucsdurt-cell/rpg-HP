/**
 * Parâmetros do provedor WebLLM (etapa 7.1). Versionar mudanças e atualizar
 * docs/BALANCING.md §13 e docs/WEBLLM_INTEGRATION.md.
 */
export const WEBLLM_RULES_VERSION = '0.7.1-1';

export type WebLlmConsumption = 'economy' | 'balanced' | 'quality';

export const WEBLLM_CONSUMPTION_LABEL: Record<WebLlmConsumption, string> = {
  economy: 'Econômico',
  balanced: 'Equilibrado',
  quality: 'Qualidade',
};

/** Orçamento por nível de consumo. Tokens estimados a 4 caracteres/token (sempre estimativa). */
export const WEBLLM_BUDGET: Record<WebLlmConsumption, { outputTokens: number; maxMemories: number; maxRecent: number; situationChars: number; memoryChars: number }> = {
  economy: { outputTokens: 320, maxMemories: 3, maxRecent: 1, situationChars: 300, memoryChars: 200 },
  balanced: { outputTokens: 520, maxMemories: 6, maxRecent: 3, situationChars: 500, memoryChars: 280 },
  quality: { outputTokens: 760, maxMemories: 10, maxRecent: 3, situationChars: 600, memoryChars: 400 },
};

/** Margem de segurança sobre a janela de contexto (tokenização real difere da estimativa). */
export const WEBLLM_CONTEXT_SAFETY = 0.85;

/** Tentativas de reparo de JSON por turno (uma, como no proxy: AiResponseLimits.maxRepairAttempts). */
export const WEBLLM_REPAIR_ATTEMPTS = 1;

/** Temperatura da narração e do reparo. */
export const WEBLLM_TEMPERATURE = { narrate: 0.75, repair: 0.2 } as const;
