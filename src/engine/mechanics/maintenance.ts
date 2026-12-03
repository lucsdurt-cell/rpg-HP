/**
 * Manutenção e degradação controlada. Pausas longas NÃO apagam atributos consolidados,
 * conhecimento ou experiência; só reduzem a eficiência prática de capacidades específicas
 * (condicionamento físico, familiaridade de voo, precisão), via modificador temporário
 * recuperável com treino. Envelhecimento completo: etapa 19.
 */
import type { AttributeId } from '@/types/creationEnums';
import { ModifierRules } from '@/data/rules/mechanicsRules';
import type { CharacterMechanics } from '@/services/validation/mechanicsSchemas';
import { isSafeNumber } from './curve';

export const DECONDITIONING_CAPABILITIES = {
  'physical-conditioning': { label: 'Condicionamento físico', attributes: ['agility', 'constitution'] as AttributeId[] },
  'flight-familiarity': { label: 'Familiaridade com voo', attributes: ['agility', 'perception'] as AttributeId[] },
  precision: { label: 'Precisão mágica', attributes: ['magicalControl'] as AttributeId[] },
} as const;
export type DeconditioningCapability = keyof typeof DECONDITIONING_CAPABILITIES;

/** Aplica inatividade de `days` dias de jogo às capacidades indicadas (perda máxima de 10%). */
export function applyInactivity(
  m: CharacterMechanics,
  days: number,
  capabilitiesList: readonly DeconditioningCapability[],
): { ok: true; mechanics: CharacterMechanics } | { ok: false; message: string } {
  if (!isSafeNumber(days) || days < 0 || days > 365 * 200) return { ok: false, message: 'Período de inatividade inválido.' };
  let modifiers = [...m.modifiers];
  for (const cap of capabilitiesList) {
    for (const attr of DECONDITIONING_CAPABILITIES[cap].attributes) {
      const id = `decond:${cap}:${attr}`;
      const existing = modifiers.find((x) => x.id === id);
      const currentLoss = existing ? 1 - existing.value : 0;
      const loss = Math.min(ModifierRules.maxDeconditioning, currentLoss + (days / 365) * ModifierRules.deconditioningPerYear);
      if (loss <= 0) continue;
      const mod = {
        id, sourceId: `inactivity:${cap}`, kind: 'deconditioning' as const, target: attr, operation: 'multiply' as const,
        value: Math.round((1 - loss) * 10_000) / 10_000, remainingHours: null, condition: null, stacking: 'replace' as const,
        stackLimit: 1, stacks: 1, priority: 0, status: 'active' as const, authorizedOverride: false,
        label: `${DECONDITIONING_CAPABILITIES[cap].label}: readaptação necessária`,
      };
      modifiers = existing ? modifiers.map((x) => (x.id === id ? mod : x)) : [...modifiers, mod];
    }
  }
  return { ok: true, mechanics: { ...m, modifiers } };
}
