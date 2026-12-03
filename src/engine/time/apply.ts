/**
 * Execução mecânica de blocos de tempo (etapa 4) — usada EXCLUSIVAMENTE pelo comando
 * `time-block` do motor (engine/mechanics/commands.ts). Reaproveita as funções da etapa 3:
 * treino (applyTraining), recuperação (recover), consolidação e passagem de tempo (passTime).
 *
 * Integração sem duplicação: cada minuto do mundo é contado uma única vez. Uma atividade
 * secundária (multitarefa) consome parte da duração da anfitriã (`passHours` da anfitriã já vem
 * descontado), e a recuperação de sono/descanso só acontece nos segmentos de sono/descanso.
 */
import { z } from 'zod';
import { ATTRIBUTE_IDS, type AttributeId } from '@/types/creationEnums';
import { NeedsRules } from '@/data/rules/timeRules';
import { findTimeActivity } from '@/data/time/activityCatalog';
import type { CharacterMechanics } from '@/services/validation/mechanicsSchemas';
import type { EngineCharacter, EngineContext } from '@/engine/mechanics/character';
import { consolidate } from '@/engine/mechanics/consolidation';
import { addModifier, removeModifier } from '@/engine/mechanics/modifiers';
import { applyTraining, passTime } from '@/engine/mechanics/training';
import { normalizeVitals, recover, type RestQuality } from '@/engine/mechanics/vitals';
import { extrapolate } from '@/engine/mechanics/simulation';

const quality = z.enum(['poor', 'adequate', 'good', 'excellent']);

export const segmentStepSchema = z.object({
  kind: z.literal('segment'),
  key: z.string().min(1).max(160),
  activityId: z.string().min(1).max(64),
  /** Horas efetivas da atividade (já com a produtividade de multitarefa). */
  hours: z.number().finite().min(0).max(24),
  /** Horas de mundo que este passo faz passar (anfitriã: descontada a secundária). */
  passHours: z.number().finite().min(0).max(24),
  intensity: z.enum(['light', 'moderate', 'intense', 'extreme']),
  /** Qualidade do sono/descanso (local, alimentação). */
  restQuality: quality,
  training: z
    .object({
      quality, guidance: z.enum(['none', 'peer', 'teacher', 'master']), resources: z.enum(['none', 'basic', 'good', 'excellent']),
      environment: z.enum(['adverse', 'normal', 'favorable']), methodId: z.string().max(96).nullable(), subject: z.string().max(64).nullable(),
    })
    .nullable(),
});

export const dayEndStepSchema = z.object({
  kind: z.literal('day-end'),
  day: z.number().int().min(0),
  sleepDebtMinutes: z.number().int().min(0).max(NeedsRules.sleepDebt.max * 60),
  nutrition: z.enum(['fed', 'underfed', 'starving']),
});

export const timeBlockStepSchema = z.discriminatedUnion('kind', [segmentStepSchema, dayEndStepSchema]);
export type TimeBlockStep = z.infer<typeof timeBlockStepSchema>;
export type SegmentStep = z.infer<typeof segmentStepSchema>;

export interface StepResult {
  key: string;
  activityId: string;
  /** Ganhos de atributos (unidades ×10 000) produzidos por este passo. */
  gains: Partial<Record<AttributeId, number>>;
  failed: string | null;
}

export interface BlockResult {
  steps: StepResult[];
  /** Semanas cobertas (1 = sem extrapolação). */
  repeatWeeks: number;
  trainedMinutes: number;
}

const QUALITY_ORDER: readonly RestQuality[] = ['poor', 'adequate', 'good', 'excellent'];
export const degradeQuality = (q: RestQuality, steps: number): RestQuality => QUALITY_ORDER[Math.max(0, QUALITY_ORDER.indexOf(q) - steps)] ?? 'poor';

function diffGains(before: CharacterMechanics, after: CharacterMechanics): Partial<Record<AttributeId, number>> {
  const out: Partial<Record<AttributeId, number>> = {};
  for (const a of ATTRIBUTE_IDS) {
    const d = after.attributes[a].units - before.attributes[a].units;
    if (d !== 0) out[a] = d;
  }
  return out;
}

function restLike(c: EngineCharacter, kind: 'sleep' | 'rest' | 'active-recovery', hours: number, q: RestQuality, consolidateKind: 'sleep' | 'rest' | null): CharacterMechanics {
  let m = recover(c, { hours, kind, quality: q, environment: 'normal' }).mechanics;
  if (consolidateKind) m = consolidate({ traits: c.traits, mechanics: m }, consolidateKind, q, consolidateKind === 'sleep' ? hours : undefined).mechanics;
  return passTime({ traits: c.traits, mechanics: m }, hours).mechanics;
}

/** Aplica um segmento. Nunca lança: falhas de treino viram descanso acordado (com motivo). */
export function applySegmentStep(c: EngineCharacter, step: SegmentStep, opId: string, ctx: EngineContext): { mechanics: CharacterMechanics; failed: string | null } {
  const def = findTimeActivity(step.activityId);
  const hours = step.passHours;
  if (!def) return { mechanics: passTime(c, hours).mechanics, failed: 'unknown-activity' };
  const e = def.engine;
  let m: CharacterMechanics;
  let failed: string | null = null;
  switch (e.kind) {
    case 'train': {
      if (step.hours < 1 / 60) {
        m = passTime(c, hours).mechanics;
        break;
      }
      const t = step.training;
      const out = applyTraining(
        c,
        {
          operationId: opId, activityId: e.activityId, hours: step.hours, intensity: step.intensity, difficulty: 'adaptive',
          quality: t?.quality ?? 'adequate', guidance: t?.guidance ?? 'none', resources: t?.resources ?? 'basic', environment: t?.environment ?? 'normal',
          methodId: t?.methodId ?? null, ...(t?.subject ? { subject: t.subject } : {}),
        },
        ctx,
      );
      if (out.ok) {
        m = out.mechanics;
        // applyTraining já passou `hours` de tempo; o restante (se houver) passa agora.
        const rest = hours - step.hours;
        if (rest > 1e-9) m = passTime({ traits: c.traits, mechanics: m }, rest).mechanics;
      } else {
        failed = out.code;
        m = restLike(c, 'rest', hours, 'adequate', null);
      }
      break;
    }
    case 'rest':
      m = restLike(c, e.restKind, hours, step.restQuality, e.restKind === 'rest' ? 'rest' : null);
      break;
    case 'sleep':
      m = restLike(c, 'sleep', hours, step.restQuality, 'sleep');
      break;
    case 'meal':
      m = restLike(c, 'rest', hours, 'adequate', null);
      break;
    case 'consolidate': {
      const cons = consolidate(c, e.consolidation, step.training?.quality ?? 'good').mechanics;
      m = passTime({ traits: c.traits, mechanics: cons }, hours).mechanics;
      break;
    }
    case 'time':
      m = passTime(c, hours).mechanics;
      break;
    case 'none':
      // Efeito já aplicado pelo comando direto (inclusive a passagem de tempo dos modificadores).
      m = c.mechanics;
      break;
  }
  return { mechanics: normalizeVitals({ traits: c.traits, mechanics: m }), failed };
}

const SLEEP_MOD = 'need:sleep-debt';
const FOOD_MOD = 'need:nutrition';

/** Fechamento do dia: efeitos graduais da dívida de sono e da alimentação (modificadores renovados diariamente). */
export function applyDayEnd(c: EngineCharacter, step: z.infer<typeof dayEndStepSchema>): CharacterMechanics {
  let m = c.mechanics;
  const debtH = step.sleepDebtMinutes / 60;
  const D = NeedsRules.sleepDebt;
  m = { ...m, modifiers: removeModifier(removeModifier(m.modifiers, SLEEP_MOD).modifiers, FOOD_MOD).modifiers };
  if (debtH >= D.mild) {
    const mult = debtH >= D.severe ? D.learningMultiplier.severe : debtH >= D.serious ? D.learningMultiplier.serious : D.learningMultiplier.mild;
    const added = addModifier(m.modifiers, {
      id: SLEEP_MOD, sourceId: 'need:sleep', kind: 'fatigue', target: 'learning', operation: 'multiply', value: mult, remainingHours: 26, stacking: 'replace',
      label: `Dívida de sono (${Math.round(debtH)} h)`,
    });
    if (added.ok) m = { ...m, modifiers: added.modifiers };
    const f = { ...m.vitals.fatigue };
    f.mental = Math.min(10_000, f.mental + Math.round(D.mentalFatiguePerDebtHour * debtH * 100));
    f.physical = Math.min(10_000, f.physical + Math.round(D.physicalFatiguePerDebtHour * debtH * 100));
    m = { ...m, vitals: { ...m.vitals, fatigue: f } };
  }
  const food = NeedsRules.nutrition.learningMultiplier[step.nutrition];
  if (food < 1) {
    const added = addModifier(m.modifiers, {
      id: FOOD_MOD, sourceId: 'need:food', kind: 'fatigue', target: 'learning', operation: 'multiply', value: food, remainingHours: 26, stacking: 'replace',
      label: step.nutrition === 'starving' ? 'Fome severa' : 'Alimentação insuficiente',
    });
    if (added.ok) m = { ...m, modifiers: added.modifiers };
  }
  return normalizeVitals({ traits: c.traits, mechanics: m });
}

/** Executa os passos em ordem; com `repeatWeeks > 1`, os passos são UMA semana representativa. */
export function applyBlock(c0: EngineCharacter, steps: readonly TimeBlockStep[], repeatWeeks: number, opId: string, ctx: EngineContext): { mechanics: CharacterMechanics; result: BlockResult } {
  let c = c0;
  const out: StepResult[] = [];
  let trained = 0;
  steps.forEach((s, i) => {
    if (s.kind === 'day-end') {
      c = { ...c, mechanics: applyDayEnd(c, s) };
      return;
    }
    const before = c.mechanics;
    const r = applySegmentStep(c, s, `${opId}:${i}`.slice(0, 96), ctx);
    c = { ...c, mechanics: r.mechanics };
    const gains = diffGains(before, r.mechanics);
    if (findTimeActivity(s.activityId)?.engine.kind === 'train' && !r.failed) trained += Math.round(s.hours * 60);
    out.push({ key: s.key, activityId: s.activityId, gains, failed: r.failed });
  });
  let mechanics = c.mechanics;
  if (repeatWeeks > 1) {
    mechanics = extrapolate(c0, c, repeatWeeks).mechanics;
    // Os modificadores de necessidade são renovados todo fim de dia: no fim do bloco valem os
    // mesmos do fim da semana representativa (estado estacionário exigido pelo agrupamento).
    const needs = c.mechanics.modifiers.filter((m) => m.id.startsWith('need:'));
    mechanics = { ...mechanics, modifiers: [...mechanics.modifiers.filter((m) => !m.id.startsWith('need:')), ...needs] };
  }
  return { mechanics, result: { steps: out, repeatWeeks, trainedMinutes: trained } };
}
