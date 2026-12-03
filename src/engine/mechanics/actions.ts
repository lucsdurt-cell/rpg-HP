/**
 * Custo energético e execução de ações mágicas genéricas.
 *   custo = [base × complexidade × intensidade^1,2 × alvos × duração] dividido em parcela
 *   necessária (1 − desperdício) + desperdício evitável × (1 − E(controle)) × (1 − domínio/2)
 *   × condições adversas × equipamento; nunca abaixo do mínimo.
 * Poder ≠ eficiência: poder define a intensidade alcançável; controle reduz desperdício e falha.
 */
import { EnergyRules } from '@/data/rules/mechanicsRules';
import { findGenericAction, type GenericMagicAction } from '@/data/rules/genericActions';
import type { CharacterMechanics } from '@/services/validation/mechanicsSchemas';
import type { EngineCharacter } from './character';
import { attributeView } from './attributes';
import { clamp, isSafeNumber } from './curve';
import type { EventDraft } from './events';
import { luckProbabilityShift } from './luck';
import { drawer } from './random';
import { controlEfficiency } from './training';
import { energyAvailable, energyState, normalizeVitals } from './vitals';

export interface ActionParams {
  intensity: number;
  targets: number;
  /** Duração em unidades da ação (1 = padrão). */
  duration: number;
  /** Domínio da técnica 0–1 (grimório: etapa 11; hoje informado nos testes). */
  mastery: number;
  adverse: boolean;
  /** Multiplicador de equipamento (0,85–1,1). */
  equipment: number;
}

export const DEFAULT_ACTION_PARAMS: ActionParams = { intensity: 1, targets: 1, duration: 1, mastery: 0, adverse: false, equipment: 1 };

export interface CostBreakdown {
  base: number;
  necessary: number;
  waste: number;
  efficiency: number;
  total: number;
}

export function validateActionParams(p: ActionParams): string | null {
  const nums = [p.intensity, p.targets, p.duration, p.mastery, p.equipment];
  if (!nums.every(isSafeNumber)) return 'Parâmetros numéricos inválidos.';
  if (p.intensity <= 0 || p.intensity > 5) return 'Intensidade deve estar entre 0 e 5.';
  if (!Number.isInteger(p.targets) || p.targets < 1 || p.targets > 50) return 'Quantidade de alvos inválida.';
  if (p.duration <= 0 || p.duration > 100) return 'Duração inválida.';
  if (p.mastery < 0 || p.mastery > 1) return 'Domínio deve estar entre 0 e 1.';
  return null;
}

export function actionCost(action: GenericMagicAction, control: number, p: ActionParams): CostBreakdown {
  const base = action.baseCost * action.complexity * Math.pow(p.intensity, 1.2) * (1 + 0.5 * (p.targets - 1)) * Math.pow(p.duration, 0.9);
  const necessary = base * (1 - EnergyRules.wasteShare);
  const efficiency = controlEfficiency(control);
  const waste = base * EnergyRules.wasteShare * (1 - efficiency) * (1 - EnergyRules.masteryWasteReduction * p.mastery);
  const [eqLo, eqHi] = EnergyRules.equipmentCostRange;
  const raw = (necessary + waste) * (p.adverse ? EnergyRules.adverseMultiplier : 1) * clamp(p.equipment, eqLo, eqHi);
  const total = Math.max(EnergyRules.minCost, base * EnergyRules.minCostFraction, raw);
  return { base, necessary, waste, efficiency, total: Math.round(total * 100) / 100 };
}

export interface ActionOutcome {
  ok: true;
  mechanics: CharacterMechanics;
  success: boolean;
  successChance: number;
  intensityAchieved: number;
  cost: CostBreakdown;
  events: EventDraft[];
}

/** Executa uma ação genérica: valida, consome energia (só se a ação for processada) e sorteia o resultado. */
export function performAction(
  c: EngineCharacter,
  actionId: string,
  p: ActionParams,
  operationId: string,
): ActionOutcome | { ok: false; code: string; message: string } {
  const action = findGenericAction(actionId);
  if (!action) return { ok: false, code: 'unknown-action', message: 'Ação inexistente.' };
  const err = validateActionParams(p);
  if (err) return { ok: false, code: 'invalid-parameters', message: err };
  if (energyState(c) === 'exhausted') return { ok: false, code: 'exhausted-energy', message: 'Energia esgotada: é preciso recuperar antes.' };
  const control = attributeView(c, 'magicalControl').effective;
  const power = attributeView(c, 'magicalPower').effective;
  const cost = actionCost(action, control, p);
  if (cost.total > energyAvailable(c.mechanics) + 1e-9)
    return { ok: false, code: 'insufficient-energy', message: `Energia insuficiente: ${cost.total.toFixed(2)} PM necessários.` };

  const impossible = power < action.minPower;
  const ratio = (control + 10) / (action.controlRequirement * p.intensity + 10);
  const lowEnergyPenalty = { normal: 0, reduced: 0.02, low: 0.08, critical: 0.18, exhausted: 1 }[energyState(c)];
  const base = clamp(0.5 + 0.4 * Math.tanh(Math.log(ratio)) - lowEnergyPenalty - (p.adverse ? 0.08 : 0) + 0.15 * p.mastery, 0.02, 0.97);
  const successChance = impossible ? 0 : clamp(base + luckProbabilityShift(attributeView(c, 'luck').effective), 0.02, 0.98);
  const rng = drawer(c.mechanics.rng, 'mechanical');
  const success = !impossible && rng.next() < successChance;
  const intensityAchieved = success ? Math.min(p.intensity, power / Math.max(1, action.minPower)) : 0;

  const m = c.mechanics;
  let mechanics: CharacterMechanics = {
    ...m,
    vitals: {
      ...m.vitals,
      energyCenti: Math.max(0, m.vitals.energyCenti - Math.round(cost.total * 100)),
      fatigue: { ...m.vitals.fatigue, magical: Math.min(10_000, m.vitals.fatigue.magical + Math.round(action.complexity * p.intensity * 60)) },
      sustained:
        success && action.sustained
          ? [...m.vitals.sustained.filter((s) => s.id !== `sus:${action.id}`), { id: `sus:${action.id}`, label: action.name, energyCenti: Math.round(cost.total * 50) }].slice(-16)
          : m.vitals.sustained,
    },
    rng: rng.commit(),
  };
  mechanics = normalizeVitals({ traits: c.traits, mechanics });
  return {
    ok: true,
    mechanics,
    success,
    successChance,
    intensityAchieved,
    cost,
    events: [
      { type: 'action-performed', origin: action.id, after: { success: success ? 'sim' : 'não', cost: cost.total }, reason: impossible ? 'Poder insuficiente para o efeito (impossível).' : action.name },
      { type: 'energy-consumed', origin: action.id, before: { energy: m.vitals.energyCenti / 100 }, after: { energy: mechanics.vitals.energyCenti / 100 }, reason: `Operação ${operationId}` },
    ],
  };
}

/** Encerra um efeito sustentado, liberando a energia reservada. */
export function releaseSustained(m: CharacterMechanics, id: string): CharacterMechanics {
  return { ...m, vitals: { ...m.vitals, sustained: m.vitals.sustained.filter((s) => s.id !== id) } };
}
