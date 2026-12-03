/**
 * Teste de capacidade (etapa 6, §47–§51). Puro e determinístico.
 *
 *   A = média ponderada dos atributos EFETIVOS (já com fadiga e condições da etapa 3)
 *   p = 0,5 + amplitude · tanh(inclinação · ln((A + k)/(D + k))) + Σ modificadores
 *   p ∈ [mín, máx]; a Sorte só desloca p (≤ 4 p.p., `applyLuck`) e nunca cria possibilidade.
 *   Sorteio r no fluxo persistido `narrative` (não consome o fluxo `mechanical` de treino).
 *
 * Reutiliza os sistemas da etapa 3 (valores efetivos, fadiga, sorte e gerador). Parâmetros em
 * `data/rules/narrativeRules.ts` (CheckRules, CHECK_PROFILES) — documentados em BALANCING §12.
 */
import { CHECK_PROFILES, CheckRules } from '@/data/rules/narrativeRules';
import type { CharacterMechanics } from '@/services/validation/mechanicsSchemas';
import type { CheckRecord, OutcomeGrade } from '@/services/validation/narrativeSchemas';
import { attributeView } from './attributes';
import type { EngineCharacter } from './character';
import { clamp } from './curve';
import { applyLuck } from './luck';
import { drawer } from './random';
import { overallFatigueState } from './vitals';

export interface AbilityCheckInput {
  profile: string;
  label: string;
  difficulty: number;
  modifiers: { label: string; value: number }[];
  /** Ação imprudente/arriscada: só ela pode ter falha grave (§50). */
  risky: boolean;
}

export function checkChance(c: Pick<EngineCharacter, 'traits' | 'mechanics'>, input: AbilityCheckInput): { chance: number; attributes: CheckRecord['attributes']; modifiers: CheckRecord['modifiers']; ability: number } {
  const prof = CHECK_PROFILES[input.profile] ?? CHECK_PROFILES.social!;
  const ability = prof.attributes.reduce((s, a) => s + attributeView(c, a.id).effective * a.weight, 0);
  const mods = [...input.modifiers];
  const fatigue = overallFatigueState(c.mechanics);
  if (fatigue === 'overloaded' || fatigue === 'tired') mods.push({ label: 'Cansaço', value: CheckRules.modifiers.fatigued });
  if (fatigue === 'exhausted') mods.push({ label: 'Exaustão', value: CheckRules.modifiers.exhausted });
  const k = CheckRules.k;
  const base = 0.5 + CheckRules.amplitude * Math.tanh(CheckRules.slope * Math.log((ability + k) / (Math.max(0, input.difficulty) + k)));
  const raw = clamp(base + mods.reduce((s, m) => s + m.value, 0), CheckRules.minChance, CheckRules.maxChance);
  const chance = applyLuck(raw, attributeView(c, 'luck').effective);
  return { chance: clamp(chance, CheckRules.minChance, CheckRules.maxChance), attributes: prof.attributes.map((a) => ({ id: a.id, weight: a.weight })), modifiers: mods.slice(0, 10), ability };
}

/** Faixas de resultado (§50) a partir do sorteio e da chance. */
export function gradeOf(roll: number, chance: number, risky: boolean): OutcomeGrade {
  const b = CheckRules.bands;
  if (roll < chance * b.exceptional) return 'exceptional';
  if (roll < chance * b.complete) return 'complete';
  if (roll < chance) return 'success';
  if (roll < chance + b.partial) return 'partial';
  if (roll < chance + b.atCost) return 'success-at-cost';
  if (roll < chance + b.inconclusive) return 'inconclusive';
  if (risky && roll >= b.severe) return 'severe-failure';
  if (roll >= b.consequence) return 'failure-with-consequence';
  return 'failure';
}

export interface NarrativeResolution {
  mechanics: CharacterMechanics;
  check: CheckRecord | null;
  grade: OutcomeGrade | null;
  /** Sorteios extras para reações de NPCs (mesmo fluxo, ordem fixa: teste primeiro). */
  rolls: number[];
}

/**
 * Resolve um passo narrativo: teste opcional + sorteios de reação, tudo no fluxo `narrative`, numa
 * ordem fixa (teste, depois reações). Mesmo estado + mesma entrada = mesmo resultado (§49, §157).
 */
export function runNarrativeResolution(c: Pick<EngineCharacter, 'traits' | 'mechanics'>, input: AbilityCheckInput | null, rollCount: number): NarrativeResolution {
  const rng = drawer(c.mechanics.rng, 'narrative');
  let check: CheckRecord | null = null;
  let grade: OutcomeGrade | null = null;
  if (input) {
    const r = runAbilityCheckWith(c, input, rng.next());
    check = r.check;
    grade = r.grade;
  }
  const rolls = Array.from({ length: Math.max(0, Math.min(8, rollCount)) }, () => rng.next());
  return { mechanics: { ...c.mechanics, rng: rng.commit() }, check, grade, rolls };
}

function runAbilityCheckWith(c: Pick<EngineCharacter, 'traits' | 'mechanics'>, input: AbilityCheckInput, roll: number): { check: CheckRecord; grade: OutcomeGrade } {
  const { chance, attributes, modifiers } = checkChance(c, input);
  const grade = gradeOf(roll, chance, input.risky);
  return {
    grade,
    check: { label: input.label.slice(0, 120), attributes, difficulty: Math.min(1000, Math.max(0, Math.round(input.difficulty))), chance, roll, margin: clamp(chance - roll, -1, 1), modifiers },
  };
}
