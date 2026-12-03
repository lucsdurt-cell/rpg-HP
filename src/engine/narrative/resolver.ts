/**
 * ActionResolver (etapa 6, §46–§52). Puro: transforma um passo validado em um PEDIDO ao motor
 * (comando `narrative-resolve`), com dificuldade contextual e modificadores documentados. Não
 * sorteia nada aqui — o sorteio é do motor, no fluxo persistido `narrative`.
 *
 * Dificuldade (§48): parte da ação, ajustada pela pessoa-alvo (temperamento) e pela situação. O
 * rank NUNCA é o único fator; atributos efetivos entram no motor.
 */
import type { ActionDefinition } from '@/data/narrative/actionCatalog';
import { CheckRules } from '@/data/rules/narrativeRules';
import type { AbilityCheckInput } from '@/engine/mechanics/abilityCheck';
import type { IntentStep, NarrativeScene, ScenePerson } from '@/services/validation/narrativeSchemas';

type Tier = keyof typeof CheckRules.difficulty;
const TIERS: Tier[] = ['trivial', 'easy', 'moderate', 'hard', 'very-hard', 'extreme', 'legendary'];
const shift = (t: Tier, by: number): Tier => TIERS[Math.max(0, Math.min(TIERS.length - 1, TIERS.indexOf(t) + by))] as Tier;

/** Quanto a pessoa-alvo resiste a cada tipo de ação social (em degraus de dificuldade). */
const RESISTANCE: Partial<Record<ScenePerson['temperament'], number>> = { strict: 1, aloof: 1, irritable: 1, warm: -1, playful: -1 };

export interface ResolutionRequest {
  check: AbilityCheckInput | null;
  /** Sorteios de reação (um por pessoa que reage, no máximo 3). */
  rolls: number;
  difficultyTier: Tier | null;
}

export function planResolution(step: IntentStep, def: ActionDefinition, scene: NarrativeScene, prior: { observedOk: boolean }): ResolutionRequest {
  const reactors = Math.min(3, scene.present.length);
  if (def.resolution !== 'check' || !def.check) return { check: null, rolls: reactors, difficultyTier: null };
  let tier: Tier = def.check.difficulty;
  const target = scene.present.find((p) => step.targetIds.includes(p.id)) ?? null;
  if (target && ['social', 'deception'].includes(def.check.profile)) tier = shift(tier, RESISTANCE[target.temperament] ?? 0);
  // Enganar quem está ensinando a matéria é mais difícil (situação de aula).
  if (def.id === 'deceive' && scene.kind === 'class' && target?.role.startsWith('professor')) tier = shift(tier, 1);
  const modifiers: AbilityCheckInput['modifiers'] = [];
  if (prior.observedOk) modifiers.push({ label: 'Observou antes de agir', value: CheckRules.modifiers.preparation });
  if (scene.kind === 'emergency' || scene.kind === 'conflict') modifiers.push({ label: 'Situação tensa', value: CheckRules.modifiers.adverseEnvironment });
  const risky = step.tags.includes('risky') || step.tags.includes('impulsive') || def.tags.includes('risky');
  return {
    check: { profile: def.check.profile, label: def.label, difficulty: CheckRules.difficulty[tier], modifiers, risky },
    rolls: reactors,
    difficultyTier: tier,
  };
}

export const TIER_LABEL: Record<Tier, string> = {
  trivial: 'trivial', easy: 'fácil', moderate: 'moderada', hard: 'difícil', 'very-hard': 'muito difícil', extreme: 'extrema', legendary: 'lendária',
};
