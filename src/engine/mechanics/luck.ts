/**
 * Sorte: regras especiais. Não é treinável por atividades; varia só por eventos especiais
 * validados (±3 por evento, teto natural 100). Em resoluções probabilísticas desloca a chance
 * no máximo 4 pontos percentuais, com saturação — nunca transforma impossível em possível.
 */
import { AttributeRules, FIXED_SCALE } from '@/data/rules/mechanicsRules';
import type { CharacterMechanics } from '@/services/validation/mechanicsSchemas';
import { attributeCeiling, type EngineCharacter } from './character';
import { isSafeNumber } from './curve';

export function luckProbabilityShift(luck: number): number {
  const L = Math.max(0, luck);
  const { maxProbabilityShift, probabilityScale } = AttributeRules.luck;
  return (maxProbabilityShift * L) / (L + probabilityScale);
}

/** Aplica uma chance com sorte: 0 continua 0 (impossível) e 1 continua 1. */
export function applyLuck(p: number, luck: number): number {
  if (p <= 0) return 0;
  if (p >= 1) return 1;
  return Math.min(0.99, p + luckProbabilityShift(luck));
}

export function shiftLuck(
  c: Pick<EngineCharacter, 'traits' | 'mechanics'>,
  amount: number,
): { ok: true; mechanics: CharacterMechanics; before: number; after: number } | { ok: false; message: string } {
  if (!isSafeNumber(amount) || amount === 0 || Math.abs(amount) > AttributeRules.luck.maxShiftPerEvent)
    return { ok: false, message: `Variação de sorte deve estar entre −${AttributeRules.luck.maxShiftPerEvent} e ${AttributeRules.luck.maxShiftPerEvent}.` };
  const s = c.mechanics.attributes.luck;
  const before = s.units / FIXED_SCALE;
  const ceiling = attributeCeiling(c, 'luck') ?? AttributeRules.luck.naturalCeiling;
  const after = Math.max(0, Math.min(ceiling, before + amount));
  return {
    ok: true,
    before,
    after,
    mechanics: { ...c.mechanics, attributes: { ...c.mechanics.attributes, luck: { ...s, units: Math.round(after * FIXED_SCALE) } } },
  };
}
