/**
 * Personalidade, emoções e necessidades dos NPCs (etapa 9, blocos 9B). Puro.
 *
 * - Traços efetivos = perfil de referência + ajuste pela fase da vida + mudança gradual acumulada
 *   (§21–§22). Uma conversa comum nunca muda personalidade; só acontecimentos significativos, com
 *   limite por acontecimento e limite total.
 * - Emoções têm intensidade, causa e duração; decaem com meia-vida própria e coexistem (§23–§25).
 * - Necessidades crescem com o tempo e são atendidas pelas atividades (§26).
 */
import { NpcRules } from '@/data/rules/npcRules';
import { EMOTION_VALENCE, NEED_IDS, TRAIT_IDS, type EmotionId, type NeedId, type NpcLifeStage, type TraitId } from '@/data/npc/vocabulary';
import type { NpcInstance } from '@/services/validation/socialSchemas';
import { ageAt, type NpcIdentity } from './registry';

const clamp = (v: number, lo = 0, hi = 100) => Math.max(lo, Math.min(hi, v));

export function lifeStageOf(age: number | null): NpcLifeStage {
  if (age === null) return 'adulthood';
  const A = NpcRules.lifeStageAges;
  if (age >= A['old-age']) return 'old-age';
  if (age >= A.maturity) return 'maturity';
  if (age >= A.adulthood) return 'adulthood';
  if (age >= A.youth) return 'youth';
  if (age >= A.adolescence) return 'adolescence';
  return 'childhood';
}

export type TraitVector = Record<TraitId, number>;

/** Traços efetivos no minuto (0–100). */
export function effectiveTraits(ident: NpcIdentity, inst: Pick<NpcInstance, 'drift'> | null, minute: number): TraitVector {
  const stage = lifeStageOf(ageAt(ident, minute));
  const shift = NpcRules.lifeStageShift[stage] as Partial<Record<TraitId, number>>;
  const out = {} as TraitVector;
  for (const t of TRAIT_IDS) out[t] = clamp(Math.round((ident.profile.traits[t] ?? 50) + (shift[t] ?? 0) + (inst?.drift[t] ?? 0)));
  return out;
}

/**
 * Mudança gradual de personalidade por um acontecimento SIGNIFICATIVO (§21). Limitada por
 * acontecimento e no total; devolve o desvio aplicado (0 quando bloqueado pelos limites).
 */
export function driftTrait(inst: NpcInstance, trait: TraitId, delta: number): number {
  const step = Math.max(-NpcRules.maxDriftPerEvent, Math.min(NpcRules.maxDriftPerEvent, Math.round(delta)));
  const cur = inst.drift[trait] ?? 0;
  const next = Math.max(-NpcRules.maxTraitDrift, Math.min(NpcRules.maxTraitDrift, cur + step));
  inst.drift[trait] = next;
  return next - cur;
}

/* ---------------- Emoções ---------------- */

/** Adiciona (ou reforça) uma emoção. Fortes duram mais; limite de emoções simultâneas. */
export function feel(inst: NpcInstance, id: EmotionId, intensity: number, at: number, cause: string): void {
  const cur = inst.emotions.find((e) => e.id === id);
  const value = clamp(Math.round(intensity));
  if (cur) {
    cur.intensity = clamp(Math.max(cur.intensity, value) + Math.round(Math.min(cur.intensity, value) * 0.25));
    cur.at = at;
    cur.cause = cause.slice(0, 120);
  } else inst.emotions.push({ id, intensity: value, at, cause: cause.slice(0, 120) });
  inst.emotions.sort((a, b) => b.intensity - a.intensity);
  if (inst.emotions.length > NpcRules.maxEmotions) inst.emotions.length = NpcRules.maxEmotions;
}

/** Intensidade atual de uma emoção, sem mudar o estado (decaimento exponencial pela meia-vida). */
export function emotionNow(e: { id: EmotionId; intensity: number; at: number }, now: number): number {
  const hours = Math.max(0, (now - e.at) / 60);
  const hold = e.intensity >= NpcRules.importantIntensity ? NpcRules.importantMinHours : 0;
  const eff = Math.max(0, hours - hold);
  return e.intensity * Math.pow(0.5, eff / NpcRules.emotionHalfLifeHours[e.id]);
}

/** Aplica o decaimento até `now` (emoções abaixo do piso somem). */
export function decayEmotions(inst: NpcInstance, now: number): void {
  inst.emotions = inst.emotions
    .map((e) => ({ ...e, intensity: Math.round(emotionNow(e, now)), at: e.intensity >= NpcRules.importantIntensity && now - e.at < NpcRules.importantMinHours * 60 ? e.at : now }))
    .filter((e) => e.intensity >= NpcRules.emotionFloor);
}

/** Humor geral (−100 a 100) derivado das emoções ativas; nunca armazenado. */
export function moodOf(inst: Pick<NpcInstance, 'emotions'>, now: number): number {
  let s = 0;
  for (const e of inst.emotions) s += EMOTION_VALENCE[e.id] * emotionNow(e, now);
  return Math.max(-100, Math.min(100, Math.round(s)));
}

export function dominantEmotion(inst: Pick<NpcInstance, 'emotions'>, now: number): { id: EmotionId; intensity: number } | null {
  let best: { id: EmotionId; intensity: number } | null = null;
  for (const e of inst.emotions) {
    const v = emotionNow(e, now);
    if (v >= NpcRules.emotionFloor && (!best || v > best.intensity)) best = { id: e.id, intensity: Math.round(v) };
  }
  return best;
}

/* ---------------- Necessidades ---------------- */

export function initialNeeds(): Partial<Record<NeedId, number>> {
  return { company: 30, knowledge: 30, achievement: 25, privacy: 20, recognition: 20, fun: 30, autonomy: 20 };
}

/** Crescimento diário das necessidades (personalidade modula: sociáveis sentem falta de companhia mais rápido). */
export function growNeeds(inst: NpcInstance, traits: TraitVector, days: number): void {
  for (const n of NEED_IDS) {
    const base = NpcRules.needGrowthPerDay[n];
    if (!base) continue;
    const mod = n === 'company' ? traits.sociability / 50 : n === 'knowledge' ? traits.curiosity / 50 : n === 'recognition' ? traits['recognition-need'] / 50 : n === 'autonomy' ? traits.independence / 50 : 1;
    inst.needs[n] = clamp(Math.round((inst.needs[n] ?? 20) + base * mod * days));
  }
}

/** Atende necessidades (valores negativos satisfazem), escalado pelas horas da atividade. */
export function satisfyNeeds(inst: NpcInstance, effects: Partial<Record<NeedId, number>>, hours: number): void {
  const k = Math.min(2, hours / 2);
  for (const [n, v] of Object.entries(effects) as Array<[NeedId, number]>) inst.needs[n] = clamp(Math.round((inst.needs[n] ?? 20) + v * k));
}
