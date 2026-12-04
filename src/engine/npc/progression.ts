/**
 * Progressão independente dos NPCs (etapa 9, bloco 9D, §102–§108). Puro.
 *
 * NPCs evoluem pelas MESMAS regras do protagonista: o tempo livre escolhido vira passos do comando
 * `time-block` (etapa 4), executados pelo motor de progressão da etapa 3 sobre uma ficha mecânica
 * TRANSITÓRIA montada a partir do registro compacto do NPC (atributos + conhecimento). Nada de ganho
 * fixo, nada de "subir de nível" por roteiro; potencial e rendimento decrescente valem igual.
 *
 * Atributos iniciais são ESTIMATIVAS DO SISTEMA pelo perfil de desenvolvimento da biblioteca.
 */
import { FIXED_SCALE } from '@/data/rules/mechanicsRules';
import { NPC_ATTRIBUTE_ESTIMATE } from '@/data/rules/npcRules';
import { NPC_ACTIVITY_BY_ID } from '@/data/npc/activities';
import { AFFINITY_AREA_IDS, ATTRIBUTE_IDS, type AttributeId } from '@/types/creationEnums';
import { createInitialMechanics, NEUTRAL_RULES_CONFIG, type EngineCharacter } from '@/engine/mechanics/character';
import { executeCommand } from '@/engine/mechanics/commands';
import { dateOf } from '@/engine/time/calendar';
import type { TimeBlockStep } from '@/engine/time/apply';
import type { NpcInstance } from '@/services/validation/socialSchemas';
import type { KnowledgeRecord } from '@/services/validation/mechanicsSchemas';
import { ageAt, type NpcIdentity } from './registry';

const MAGIC: readonly AttributeId[] = ['magicalPower', 'magicalReserve', 'magicalControl', 'magicalAffinity'];

/** Atributos estimados (inteiros da escala do protagonista) para a idade no minuto. */
export function estimateAttributes(ident: NpcIdentity, minute: number): Record<AttributeId, number> {
  const E = NPC_ATTRIBUTE_ESTIMATE;
  const age = ageAt(ident, minute) ?? 30;
  const prof = ident.development;
  const yearsPast11 = Math.max(0, age - 11);
  const childFactor = age < 11 ? Math.max(0.2, age / 11) : 1;
  const raw = (E.baseAt11[prof] + E.perYear[prof] * Math.pow(yearsPast11, E.agePower)) * childFactor;
  const emphasis = ident.lore?.development.emphasis ?? {};
  const out = {} as Record<AttributeId, number>;
  for (const a of ATTRIBUTE_IDS) {
    if (a === 'luck') {
      out[a] = 5;
      continue;
    }
    if (MAGIC.includes(a) && !ident.magical) {
      out[a] = E.nonMagicalMagic;
      continue;
    }
    out[a] = Math.max(1, Math.round(raw * (emphasis[a] ?? 1)));
  }
  return out;
}

export function initialAttrUnits(ident: NpcIdentity, minute: number): NpcInstance['attrs'] {
  const est = estimateAttributes(ident, minute);
  const out: NpcInstance['attrs'] = {};
  for (const a of ATTRIBUTE_IDS) out[a] = est[a] * FIXED_SCALE;
  return out;
}

/** Valor inteiro de um atributo do NPC (o que a interface mostra, sempre como estimativa). */
export const attrValue = (inst: Pick<NpcInstance, 'attrs'>, a: AttributeId) => Math.floor((inst.attrs[a] ?? 0) / FIXED_SCALE);

const POTENTIAL_TIER = { limited: 'limited', common: 'common', elevated: 'elevated', exceptional: 'exceptional' } as const;

/** Ficha mecânica transitória do NPC (nunca gravada inteira: só atributos e conhecimento voltam). */
export function transientCharacter(ident: NpcIdentity, inst: NpcInstance, minute: number, seed: string): EngineCharacter {
  const initial = {} as Record<AttributeId, number>;
  for (const a of ATTRIBUTE_IDS) initial[a] = Math.floor((inst.attrs[a] ?? 0) / FIXED_SCALE);
  const d = dateOf(minute);
  const m = createInitialMechanics({ characterId: ident.id, seed: `${seed}|npc|${ident.id}`, initialAttributes: initial, rulesConfig: NEUTRAL_RULES_CONFIG, date: { year: d.year, month: d.month, day: d.day } });
  for (const a of ATTRIBUTE_IDS) m.attributes[a] = { units: inst.attrs[a] ?? 0, pending: 0 };
  m.knowledge = inst.knowledge.map((k, i): KnowledgeRecord => ({
    id: `kn:${k.area}:${k.subject}`.slice(0, 96) || `kn-${i}`, area: k.area, subject: k.subject, theoryUnits: k.theory, practiceUnits: k.practice, experienceHours: 0, acquiredAt: null, source: 'npc', prerequisites: [],
  }));
  const areas = {} as Record<(typeof AFFINITY_AREA_IDS)[number], number>;
  for (const a of AFFINITY_AREA_IDS) areas[a] = 0;
  return {
    id: ident.id, kind: 'npc', name: ident.name,
    traits: { initialAttributes: initial, potential: { tier: POTENTIAL_TIER[ident.potential], customCeiling: null }, affinities: { general: 0, areas }, talents: [] },
    mechanics: m,
  };
}

/** Passos do bloco: treinos de até 2 h, descanso curto e noites de sono a cada ~4 h de esforço. */
export function stepsFor(pending: NpcInstance['pending'], weeks: number): TimeBlockStep[] {
  const steps: TimeBlockStep[] = [];
  let load = 0;
  let day = 0;
  let n = 0;
  for (const p of pending) {
    const def = NPC_ACTIVITY_BY_ID.get(p.activity);
    const timeActivity = def?.timeActivity ?? p.activity;
    let left = p.hours / Math.max(1, weeks);
    while (left > 1 / 60 && steps.length < 1400) {
      const h = Math.min(2, left);
      left -= h;
      steps.push({
        kind: 'segment', key: `s${n++}`, activityId: timeActivity, hours: h, passHours: h, intensity: 'moderate', restQuality: 'adequate',
        training: { quality: 'adequate', guidance: def?.guidance ?? 'none', resources: 'basic', environment: 'normal', methodId: null, subject: p.subject ?? def?.subject ?? null },
      });
      load += h;
      if (load >= 4) {
        steps.push({ kind: 'segment', key: `s${n++}`, activityId: 'sleep', hours: 8, passHours: 8, intensity: 'light', restQuality: 'good', training: null });
        steps.push({ kind: 'day-end', day: day++, sleepDebtMinutes: 0, nutrition: 'fed' });
        load = 0;
      }
    }
  }
  if (load > 0) {
    steps.push({ kind: 'segment', key: `s${n++}`, activityId: 'sleep', hours: 8, passHours: 8, intensity: 'light', restQuality: 'good', training: null });
    steps.push({ kind: 'day-end', day, sleepDebtMinutes: 0, nutrition: 'fed' });
  }
  return steps;
}

export interface ProgressOutcome {
  applied: boolean;
  /** Atributos que subiram de valor inteiro. */
  raised: AttributeId[];
  failed: string | null;
}

/**
 * Aplica o treino pendente pelo motor de progressão (comando `time-block`, origem `engine`).
 * Idempotente pelo `operationId`; em qualquer falha o NPC fica como estava (o tempo não some).
 */
export function applyProgress(ident: NpcIdentity, inst: NpcInstance, minute: number, weeks: number, opId: string, seed: string): ProgressOutcome {
  if (!inst.pending.length || inst.lastProgressOp === opId) return { applied: false, raised: [], failed: null };
  const steps = stepsFor(inst.pending, weeks);
  if (!steps.length) {
    inst.pending = [];
    return { applied: false, raised: [], failed: null };
  }
  const ch = transientCharacter(ident, inst, minute, seed);
  const d = dateOf(minute);
  const res = executeCommand(ch, { type: 'time-block', operationId: opId.slice(0, 96), label: `Rotina de ${ident.name}`.slice(0, 120), steps, repeatWeeks: Math.max(1, Math.min(52, weeks)) }, { worldDate: { year: d.year, month: d.month, day: d.day } }, 'engine');
  if (!res.ok) return { applied: false, raised: [], failed: res.code };
  const raised: AttributeId[] = [];
  for (const a of ATTRIBUTE_IDS) {
    const before = inst.attrs[a] ?? 0;
    const after = res.mechanics.attributes[a]?.units ?? before;
    if (Math.floor(after / FIXED_SCALE) > Math.floor(before / FIXED_SCALE)) raised.push(a);
    inst.attrs[a] = Math.max(0, Math.round(after));
  }
  inst.knowledge = res.mechanics.knowledge
    .map((k) => ({ area: k.area, subject: k.subject, theory: k.theoryUnits, practice: k.practiceUnits }))
    .sort((x, y) => y.theory + y.practice - (x.theory + x.practice))
    .slice(0, 40);
  inst.pending = [];
  inst.lastProgressOp = opId.slice(0, 120);
  inst.progressedUntil = minute;
  return { applied: true, raised, failed: null };
}

/** Acumula horas livres de uma atividade para a próxima aplicação (agrupadas por atividade/assunto). */
export function queueTraining(inst: NpcInstance, activityId: string, subject: string | null, hours: number): void {
  const def = NPC_ACTIVITY_BY_ID.get(activityId);
  if (!def) return;
  const dev = ['theory-study', 'guided-study', 'class', 'spell-practice', 'duel-practice', 'flight-practice', 'problem-solving', 'research', 'reflection', 'teaching', 'physical-training', 'conversation'].includes(def.timeActivity);
  inst.hours[activityId] = Math.round(((inst.hours[activityId] ?? 0) + hours) * 100) / 100;
  if (!dev) return;
  const cur = inst.pending.find((p) => p.activity === activityId && p.subject === subject);
  if (cur) cur.hours = Math.min(400, cur.hours + hours);
  else if (inst.pending.length < 24) inst.pending.push({ activity: activityId, subject, hours: Math.min(400, hours) });
}
