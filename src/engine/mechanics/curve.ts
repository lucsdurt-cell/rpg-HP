/**
 * Curva de retornos decrescentes (etapa 3).
 *
 *   D(A) = 1 + (A/K)^P                     dificuldade de avançar no valor A
 *   F(A) = ∫ D = A + K/(P+1) · (A/K)^(P+1)  esforço acumulado para ir de 0 a A
 *
 * Ganho com esforço e: A1 = F⁻¹(F(A0) + e). Como F é a integral exata de D, aplicar
 * e1 e depois e2 dá exatamente o mesmo que e1 + e2 — o processamento agrupado só diverge
 * quando o esforço depende do estado (fadiga, adequação…), nunca pela curva em si.
 *
 * Limite individual L: abaixo de Z = L(1 − z) vale a curva; na zona [Z, L) a distância até
 * o limite decai exponencialmente com o esforço (L − A = (L − Z)·e^(−e/(zL·D(L)))), sem nunca
 * ultrapassar L. G(A) é a função de esforço acumulado com a zona, e Gx⁻¹ sua inversa exata.
 */
import { AttributeRules, FIXED_SCALE, ProgressionRules } from '@/data/rules/mechanicsRules';

export interface CurveParams {
  K: number;
  P: number;
}

export const ATTRIBUTE_CURVE: CurveParams = { K: ProgressionRules.curveK, P: ProgressionRules.curveP };

export const difficultyAt = (a: number, c: CurveParams = ATTRIBUTE_CURVE) => 1 + Math.pow(Math.max(0, a) / c.K, c.P);

export const cumulativeEffort = (a: number, c: CurveParams = ATTRIBUTE_CURVE) => {
  const x = Math.max(0, a);
  return x + (c.K / (c.P + 1)) * Math.pow(x / c.K, c.P + 1);
};

/** Inversa de F por Newton (F convexa e crescente: converge monotonicamente após o 1º passo). */
export function inverseCumulative(target: number, c: CurveParams = ATTRIBUTE_CURVE, guess?: number): number {
  if (!(target > 0)) return 0;
  let a = guess !== undefined && guess > 0 ? guess : Math.min(target, c.K * Math.pow(target / c.K, 1 / (c.P + 1)) + 1);
  for (let i = 0; i < 60; i += 1) {
    const f = cumulativeEffort(a, c) - target;
    const next = Math.max(0, a - f / difficultyAt(a, c));
    if (Math.abs(next - a) <= 1e-10 * Math.max(1, a)) return next;
    a = next;
  }
  return a;
}

const zoneOf = (limit: number) => {
  const width = limit * ProgressionRules.limitZoneFraction;
  return { start: limit - width, width };
};

/** Esforço acumulado com a zona de desaceleração do limite (L = null: sem limite). */
export function cumulativeWithLimit(a: number, limit: number | null, c: CurveParams = ATTRIBUTE_CURVE): number {
  if (limit === null) return cumulativeEffort(a, c);
  const { start, width } = zoneOf(limit);
  if (a <= start) return cumulativeEffort(a, c);
  const remaining = Math.max(limit - Math.min(a, limit), 1e-9);
  return cumulativeEffort(start, c) - width * difficultyAt(limit, c) * Math.log(remaining / width);
}

export function inverseWithLimit(target: number, limit: number | null, c: CurveParams = ATTRIBUTE_CURVE, guess?: number): number {
  if (limit === null) return inverseCumulative(target, c, guess);
  const { start, width } = zoneOf(limit);
  const fStart = cumulativeEffort(start, c);
  if (target <= fStart) return inverseCumulative(target, c, guess);
  const inZone = target - fStart;
  return limit - width * Math.exp(-inZone / (width * difficultyAt(limit, c)));
}

/**
 * Aplica esforço a um valor (em pontos, fracionário) respeitando a curva e o limite.
 * Valores já acima do limite (criação, regras antigas) não crescem, mas também não caem.
 */
export function applyEffort(a0: number, effort: number, limit: number | null, c: CurveParams = ATTRIBUTE_CURVE): number {
  if (!(effort > 0) || !Number.isFinite(effort)) return a0;
  if (limit !== null && a0 >= limit) return a0;
  const target = cumulativeWithLimit(a0, limit, c) + effort;
  const a1 = inverseWithLimit(target, limit, c, a0);
  const capped = limit === null ? a1 : Math.min(a1, limit);
  return Math.min(Math.max(a0, capped), AttributeRules.techMax);
}

/** Esforço equivalente entre dois valores (usado pelo processamento agrupado). */
export const effortBetween = (a0: number, a1: number, limit: number | null, c: CurveParams = ATTRIBUTE_CURVE) =>
  Math.max(0, cumulativeWithLimit(a1, limit, c) - cumulativeWithLimit(a0, limit, c));

// Ponto fixo ------------------------------------------------------------------------------
export const toUnits = (points: number) => Math.round(points * FIXED_SCALE);
export const fromUnits = (units: number) => units / FIXED_SCALE;
export const wholePoints = (units: number) => Math.floor(units / FIXED_SCALE);
export const fractionOf = (units: number) => (units % FIXED_SCALE) / FIXED_SCALE;

/** Converte esforço em unidades inteiras de ganho, sem arredondar ganhos pequenos para cima. */
export function gainUnits(baseUnits: number, effort: number, limit: number | null, c: CurveParams = ATTRIBUTE_CURVE): number {
  const a0 = fromUnits(baseUnits);
  const a1 = applyEffort(a0, effort, limit, c);
  const next = Math.floor(a1 * FIXED_SCALE + 1e-6);
  return Math.max(0, Math.min(next, AttributeRules.techMax * FIXED_SCALE) - baseUnits);
}

export const isSafeNumber = (n: unknown): n is number => typeof n === 'number' && Number.isFinite(n);
export const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));
