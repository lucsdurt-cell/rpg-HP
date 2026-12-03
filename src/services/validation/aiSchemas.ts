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

/** Configuração do provedor (localStorage). NUNCA contém chave: a chave fica no servidor proxy. */
export const providerConfigSchema = z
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
export type ProviderConfig = z.infer<typeof providerConfigSchema>;

export const DEFAULT_PROVIDER_CONFIG: ProviderConfig = { version: 1, kind: 'local', endpoint: '', timeoutMs: 30_000, maxCallsPerSession: 60, sendMemories: false, acknowledgedCosts: false };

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
