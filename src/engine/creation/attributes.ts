/** Atributos iniciais. A soma é sempre calculada; nunca armazenada. Progressão: etapa 3. */
import { ATTRIBUTE_IDS, type AttributeId } from '@/types/creationEnums';
import { ATTRIBUTE_TECH_MAX, type CampaignRules } from '@/services/validation/creationSchemas';
import type { Rng } from './rng';

export type AttributeValues = Record<AttributeId, number>;
export type AttributeMethod = 'absolute' | 'balanced' | 'point-buy' | 'random' | 'custom';

export const uniformAttributes = (value: number): AttributeValues =>
  Object.fromEntries(ATTRIBUTE_IDS.map((id) => [id, value])) as AttributeValues;

export const attributeTotal = (values: AttributeValues): number =>
  ATTRIBUTE_IDS.reduce((sum, id) => sum + values[id], 0);

/**
 * Valor base do início equilibrado por idade (provisório, documentado em GAME_RULES.md).
 * Não representa progressão: apenas um ponto de partida plausível.
 */
export function balancedBaseForAge(age: number): number {
  if (age < 11) return 2;
  if (age < 14) return 3;
  if (age < 18) return 4;
  return 5;
}

/** Limites efetivos: regras personalizadas podem sair dos limites comuns, nunca do técnico. */
export function attributeBounds(rules: CampaignRules): { min: number; max: number } {
  if (rules.allowCustomAttributes) return { min: 0, max: ATTRIBUTE_TECH_MAX };
  return { min: rules.attributeMin, max: Math.min(rules.attributeMax, ATTRIBUTE_TECH_MAX) };
}

/** Pontos gastos na distribuição: o que excede o mínimo comum. */
export const pointBuySpent = (values: AttributeValues, rules: CampaignRules): number =>
  ATTRIBUTE_IDS.reduce((sum, id) => sum + Math.max(0, values[id] - rules.attributeMin), 0);

export function attributesForMethod(
  method: AttributeMethod,
  opts: { age: number; rules: CampaignRules; rng?: Rng; current?: AttributeValues },
): AttributeValues {
  const { min, max } = attributeBounds(opts.rules);
  switch (method) {
    case 'absolute':
      return uniformAttributes(1);
    case 'balanced':
      return uniformAttributes(Math.min(max, Math.max(min, balancedBaseForAge(opts.age))));
    case 'point-buy':
      return uniformAttributes(opts.rules.attributeMin);
    case 'random': {
      const rng = opts.rng;
      if (!rng) throw new Error('Método aleatório exige um gerador com semente');
      const hi = Math.min(max, Math.max(min, 1) + 6);
      const lo = Math.max(min, 1);
      return Object.fromEntries(ATTRIBUTE_IDS.map((id) => [id, rng.int(lo, hi)])) as AttributeValues;
    }
    case 'custom':
      return opts.current ? { ...opts.current } : uniformAttributes(Math.max(min, 1));
  }
}

/**
 * Converte a entrada do usuário em valor de atributo. Rejeita negativos, NaN,
 * Infinity, frações, textos não numéricos e valores acima do limite técnico.
 */
export function parseAttributeInput(raw: unknown): number | null {
  if (typeof raw === 'string' && !/^\s*\d+\s*$/.test(raw)) return null;
  const n = typeof raw === 'number' ? raw : typeof raw === 'string' ? Number(raw) : Number.NaN;
  if (!Number.isFinite(n) || !Number.isInteger(n) || n < 0 || n > ATTRIBUTE_TECH_MAX) return null;
  return n;
}
