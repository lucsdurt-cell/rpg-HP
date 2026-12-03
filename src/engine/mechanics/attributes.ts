/**
 * Valores de atributo derivados (nunca armazenados): base, fração, consolidado, efetivo, limite.
 * Consolidado = base + modificadores permanentes (conta para o rank).
 * Efetivo = consolidado + temporários, × multiplicadores × penalidade de fadiga (condição atual).
 */
import { ATTRIBUTE_IDS, type AttributeId } from '@/types/creationEnums';
import { FatigueRules, FIXED_SCALE } from '@/data/rules/mechanicsRules';
import type { CharacterMechanics } from '@/services/validation/mechanicsSchemas';
import { attributeCeiling, type EngineCharacter } from './character';
import { clamp, fractionOf, fromUnits, wholePoints } from './curve';
import { resolveValue, type ModifierBreakdown } from './modifiers';

export type FatigueKind = 'physical' | 'mental' | 'magical';
export const FATIGUE_KINDS: readonly FatigueKind[] = ['physical', 'mental', 'magical'];

/** Fadiga em 0–100 (armazenada em centésimos). */
export const fatigueValue = (m: CharacterMechanics, kind: FatigueKind) => m.vitals.fatigue[kind] / 100;

/** Penalidade de fadiga sobre valores efetivos (atributo com duas fadigas usa a MAIOR, não o produto). */
export function fatigueMultiplier(m: CharacterMechanics, attr: AttributeId): number {
  let worst = 1;
  for (const kind of FATIGUE_KINDS) {
    if (!FatigueRules.affects[kind].includes(attr)) continue;
    const f = fatigueValue(m, kind);
    const { start, max } = FatigueRules.effective;
    const penalty = 1 - max * clamp((f - start) / (100 - start), 0, 1);
    worst = Math.min(worst, penalty);
  }
  return worst;
}

export interface AttributeView extends ModifierBreakdown {
  id: AttributeId;
  initial: number;
  units: number;
  whole: number;
  fraction: number;
  /** Esforço aguardando consolidação (unidades de dificuldade 1). */
  pendingEffort: number;
  ceiling: number | null;
  atCeiling: boolean;
  fatigueMultiplier: number;
}

export interface ViewOptions {
  conditions?: ReadonlySet<string>;
  /** false: ignora a fadiga (usado nas capacidades máximas, que não oscilam com o cansaço). */
  includeFatigue?: boolean;
}

export function attributeView(c: Pick<EngineCharacter, 'traits' | 'mechanics'>, attr: AttributeId, opts: ViewOptions = {}): AttributeView {
  const s = c.mechanics.attributes[attr];
  const fm = opts.includeFatigue === false ? 1 : fatigueMultiplier(c.mechanics, attr);
  const resolved = resolveValue(fromUnits(s.units), attr, c.mechanics.modifiers, { conditions: opts.conditions, conditionMultiplier: fm });
  const ceiling = attributeCeiling(c, attr);
  return {
    ...resolved,
    id: attr,
    initial: c.traits.initialAttributes[attr] ?? 0,
    units: s.units,
    whole: wholePoints(s.units),
    fraction: fractionOf(s.units),
    pendingEffort: s.pending / FIXED_SCALE,
    ceiling,
    atCeiling: ceiling !== null && fromUnits(s.units) >= ceiling - 1e-9,
    fatigueMultiplier: fm,
  };
}

export const effectiveValue = (c: Pick<EngineCharacter, 'traits' | 'mechanics'>, attr: AttributeId, opts: ViewOptions = {}) =>
  attributeView(c, attr, opts).effective;

export const allAttributeViews = (c: Pick<EngineCharacter, 'traits' | 'mechanics'>, opts: ViewOptions = {}) =>
  ATTRIBUTE_IDS.map((a) => attributeView(c, a, opts));

/** Soma dos atributos consolidados (pontos inteiros): base do patamar numérico do rank. */
export function consolidatedTotal(c: Pick<EngineCharacter, 'traits' | 'mechanics'>): number {
  return allAttributeViews(c, { includeFatigue: false }).reduce((sum, v) => sum + Math.floor(v.consolidated + 1e-9), 0);
}

export function effectiveTotal(c: Pick<EngineCharacter, 'traits' | 'mechanics'>, opts: ViewOptions = {}): number {
  return allAttributeViews(c, opts).reduce((sum, v) => sum + Math.floor(v.effective + 1e-9), 0);
}

/** Valores inteiros consolidados por atributo (para histórico e comparação). */
export function wholeValues(m: CharacterMechanics): Record<AttributeId, number> {
  return Object.fromEntries(ATTRIBUTE_IDS.map((a) => [a, wholePoints(m.attributes[a].units)])) as Record<AttributeId, number>;
}
