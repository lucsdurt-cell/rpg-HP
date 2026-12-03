/**
 * Contratos com provedores de IA (etapa 6, §105–§108). Toda resposta é texto não confiável:
 * limites de tamanho e profundidade ANTES do parse, esquema Zod estrito depois.
 */
import { z } from 'zod';
import { AiResponseLimits } from '@/data/rules/narrativeRules';

const text = (max: number) => z.string().trim().min(1).max(max);

export const aiNarrationSchema = z
  .object({
    blocks: z
      .array(
        z
          .object({
            speakerKind: z.enum(['narrator', 'npc', 'protagonist']),
            speakerId: z.string().max(64).nullable(),
            text: text(2000),
          })
          .strict(),
      )
      .min(1)
      .max(AiResponseLimits.maxBlocks),
  })
  .strict();
export type AiNarration = z.infer<typeof aiNarrationSchema>;

export const aiUsageSchema = z.object({ inputTokens: z.number().int().min(0).max(10_000_000), outputTokens: z.number().int().min(0).max(10_000_000) }).strict();

/** Envelope devolvido pelo proxy (`server/narrative-proxy.mjs`). */
export const proxyEnvelopeSchema = z
  .object({
    ok: z.boolean(),
    data: z.unknown().optional(),
    error: z.string().max(400).optional(),
    usage: aiUsageSchema.optional(),
    provider: z.string().max(60).optional(),
  })
  .strict();

/** Configuração do provedor, formato 1 (etapa 6). Mantida para migração. */
export const providerConfigV1Schema = z
  .object({
    version: z.literal(1),
    kind: z.enum(['local', 'proxy']),
    endpoint: z.string().max(300),
    timeoutMs: z.number().int().min(2_000).max(120_000),
    maxCallsPerSession: z.number().int().min(1).max(500),
    sendMemories: z.boolean(),
    acknowledgedCosts: z.boolean(),
  })
  .strict();
export type ProviderConfigV1 = z.infer<typeof providerConfigV1Schema>;

/** Preferências do WebLLM (etapa 7.1, §2). Download e chamadas pagas automáticas são sempre proibidos. */
export const webllmSettingsSchema = z
  .object({
    modelId: z.string().max(120).nullable(),
    profile: z.enum(['light', 'balanced', 'advanced']),
    detail: z.enum(['concise', 'balanced', 'immersive']),
    useMemory: z.boolean(),
    useCanon: z.boolean(),
    useNpcContext: z.boolean(),
    consumption: z.enum(['economy', 'balanced', 'quality']),
    paidAutoCalls: z.literal(false),
    autoDownload: z.literal(false),
  })
  .strict();
export type WebLlmSettings = z.infer<typeof webllmSettingsSchema>;

export const DEFAULT_WEBLLM_SETTINGS: WebLlmSettings = {
  modelId: null,
  profile: 'balanced',
  detail: 'immersive',
  useMemory: true,
  useCanon: true,
  useNpcContext: true,
  consumption: 'balanced',
  paidAutoCalls: false,
  autoDownload: false,
};

/**
 * Configuração do provedor (localStorage), formato 2 (etapa 7.1). NUNCA contém chave: a chave
 * fica no servidor proxy. `webllm` é o provedor preferido, mas nunca obrigatório: sem modelo
 * carregado, o narrador local continua sendo usado.
 */
export const providerConfigSchema = z
  .object({
    version: z.literal(2),
    kind: z.enum(['local', 'webllm', 'proxy']),
    endpoint: z.string().max(300),
    timeoutMs: z.number().int().min(2_000).max(120_000),
    maxCallsPerSession: z.number().int().min(1).max(500),
    sendMemories: z.boolean(),
    acknowledgedCosts: z.boolean(),
    webllm: webllmSettingsSchema,
  })
  .strict();
export type ProviderConfig = z.infer<typeof providerConfigSchema>;

export const DEFAULT_PROVIDER_CONFIG: ProviderConfig = {
  version: 2,
  kind: 'webllm',
  endpoint: '',
  timeoutMs: 30_000,
  maxCallsPerSession: 60,
  sendMemories: false,
  acknowledgedCosts: false,
  webllm: DEFAULT_WEBLLM_SETTINGS,
};

/**
 * Migração 1 → 2. 'proxy' continua 'proxy' (escolha explícita do usuário). 'local' passa a
 * 'webllm' sem modelo: o comportamento é idêntico (narrador local) até o usuário baixar e
 * carregar um modelo por conta própria.
 */
export function migrateProviderConfigV1(v1: ProviderConfigV1): ProviderConfig {
  return { ...v1, version: 2, kind: v1.kind === 'proxy' ? 'proxy' : 'webllm', webllm: DEFAULT_WEBLLM_SETTINGS };
}

/** Profundidade máxima de um valor JSON (antes de validar o esquema). */
export function jsonDepth(v: unknown, limit = AiResponseLimits.maxDepth + 2): number {
  const walk = (x: unknown, d: number): number => {
    if (d > limit) return d;
    if (Array.isArray(x)) return x.reduce<number>((m, y) => Math.max(m, walk(y, d + 1)), d);
    if (x && typeof x === 'object') return Object.values(x).reduce<number>((m, y) => Math.max(m, walk(y, d + 1)), d);
    return d;
  };
  return walk(v, 0);
}

/** Lê uma resposta textual com limites (tamanho, JSON válido, profundidade). */
export function parseLimitedJson(raw: string): { ok: true; value: unknown } | { ok: false; error: string } {
  if (raw.length > AiResponseLimits.maxChars * 2) return { ok: false, error: 'Resposta grande demais.' };
  let value: unknown;
  try {
    value = JSON.parse(raw);
  } catch {
    return { ok: false, error: 'Resposta não é JSON válido.' };
  }
  if (jsonDepth(value) > AiResponseLimits.maxDepth) return { ok: false, error: 'Resposta com aninhamento excessivo.' };
  return { ok: true, value };
}
