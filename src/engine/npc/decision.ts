/**
 * Objetivos e decisões por utilidade (etapa 9, bloco 9C, §27–§33). Puro e determinístico.
 *
 * A decisão soma sete componentes documentados (pesos em `NpcRules.utility`): objetivo,
 * personalidade, necessidades, relações, oportunidade, urgência e risco. A maior pontuação NÃO é
 * garantia: sorteia-se entre as melhores alternativas dentro da margem (sementes da campanha), e cada
 * escolha guarda a explicação (§33).
 */
import { GOAL_BY_ID, GOAL_TEMPLATES } from '@/data/npc/goals';
import { NPC_ACTIVITIES } from '@/data/npc/activities';
import { NpcRules } from '@/data/rules/npcRules';
import type { NeedId, TraitId, ValueId } from '@/data/npc/vocabulary';
import { hashRoll } from '@/engine/history/core';
import { dateOf, minuteOfDate } from '@/engine/time/calendar';
import type { NpcGoal, NpcInstance } from '@/services/validation/socialSchemas';
import type { GoalTemplate, NpcActivityDef, NpcPlace } from '@/types/npc';
import type { NpcIdentity } from './registry';
import type { TraitVector } from './personality';

export const UTILITY_PARTS = ['goal', 'personality', 'needs', 'relations', 'opportunity', 'urgency', 'risk'] as const;
export type UtilityPart = (typeof UTILITY_PARTS)[number];
export const UTILITY_LABEL: Record<UtilityPart, string> = {
  goal: 'objetivo', personality: 'personalidade', needs: 'necessidades', relations: 'relações', opportunity: 'oportunidade', urgency: 'urgência', risk: 'risco',
};

export interface GoalContext {
  now: number;
  age: number | null;
  atSchool: boolean;
}

const MAX_ACTIVE_GOALS = 5;

export function goalConditionsMet(t: GoalTemplate, ident: NpcIdentity, traits: TraitVector, ctx: GoalContext): boolean {
  const c = t.conditions;
  if (c.roles && !c.roles.includes(ident.role)) return false;
  if (c.minAge !== undefined && (ctx.age === null || ctx.age < c.minAge)) return false;
  if (c.maxAge !== undefined && ctx.age !== null && ctx.age > c.maxAge) return false;
  if (c.atSchool && !ctx.atSchool) return false;
  if (c.interest && !ident.profile.interests.includes(c.interest)) return false;
  if (c.traitsAny && !Object.entries(c.traitsAny).some(([k, v]) => traits[k as TraitId] >= (v ?? 0))) return false;
  return true;
}

/** Prazo do objetivo (fim do período / do ano letivo). */
export function goalDeadline(t: GoalTemplate, since: number): number | null {
  if (!t.deadline) return null;
  const d = dateOf(since);
  const startYear = d.month >= 9 ? d.year : d.year - 1;
  if (t.deadline === 'end-of-year') return minuteOfDate({ year: startYear + 1, month: 6, day: 30 });
  const ends = [minuteOfDate({ year: startYear, month: 12, day: 20 }), minuteOfDate({ year: startYear + 1, month: 4, day: 1 }), minuteOfDate({ year: startYear + 1, month: 6, day: 30 })];
  return ends.find((e) => e > since) ?? ends[2]!;
}

export interface GoalChange {
  goalId: string;
  from: NpcGoal['status'] | null;
  to: NpcGoal['status'];
}

/**
 * Forma, pausa, retoma e encerra objetivos (§28–§30). Objetivos citados no perfil têm preferência;
 * os demais nascem só se as condições e a personalidade combinarem.
 */
export function refreshGoals(ident: NpcIdentity, inst: NpcInstance, traits: TraitVector, ctx: GoalContext): GoalChange[] {
  const changes: GoalChange[] = [];
  for (const g of inst.goals) {
    const t = GOAL_BY_ID.get(g.id);
    if (!t || g.status === 'completed' || g.status === 'failed' || g.status === 'abandoned' || g.status === 'replaced') continue;
    const ok = goalConditionsMet(t, ident, traits, ctx);
    if (!ok && g.status === 'active') {
      // Fora da escola (férias) o objetivo escolar fica pausado; fora da idade/papel, é abandonado.
      const pause = !!t.conditions.atSchool && goalConditionsMet({ ...t, conditions: { ...t.conditions, atSchool: false } }, ident, traits, { ...ctx, atSchool: true });
      changes.push({ goalId: g.id, from: g.status, to: pause ? 'paused' : 'abandoned' });
      g.status = pause ? 'paused' : 'abandoned';
      g.reason = pause ? 'Fora do período letivo.' : 'As circunstâncias mudaram.';
      g.since = ctx.now;
    } else if (ok && g.status === 'paused') {
      changes.push({ goalId: g.id, from: 'paused', to: 'active' });
      g.status = 'active';
      g.reason = 'Retomado.';
      g.since = ctx.now;
    }
    if (g.status === 'active' && t.targetHours !== null && g.progress >= t.targetHours) {
      changes.push({ goalId: g.id, from: 'active', to: 'completed' });
      g.status = 'completed';
      g.reason = 'Esforço suficiente investido.';
      g.since = ctx.now;
    }
    const dl = goalDeadline(t, g.since);
    if (g.status === 'active' && dl !== null && ctx.now > dl) {
      if (t.targetHours !== null) {
        changes.push({ goalId: g.id, from: 'active', to: 'failed' });
        g.status = 'failed';
        g.reason = 'O prazo passou antes de concluir.';
      } else {
        // Objetivos contínuos com prazo recomeçam no ano seguinte (as notas de um ano não "concluem" o desejo).
        g.progress = 0;
        g.reason = 'Novo período.';
      }
      g.since = ctx.now;
    }
  }
  const active = () => inst.goals.filter((g) => g.status === 'active').length;
  const has = (id: string) => inst.goals.some((g) => g.id === id && g.status !== 'abandoned' && g.status !== 'failed' && g.status !== 'completed');
  const candidates = [...ident.profile.ambitions.map((id) => GOAL_BY_ID.get(id)).filter((t): t is GoalTemplate => !!t), ...GOAL_TEMPLATES.filter((t) => !ident.profile.ambitions.includes(t.id))];
  for (const t of candidates) {
    if (active() >= MAX_ACTIVE_GOALS) break;
    if (has(t.id) || !goalConditionsMet(t, ident, traits, ctx)) continue;
    const fromProfile = ident.profile.ambitions.includes(t.id);
    // Fora do perfil, só com afinidade clara (sorteio determinístico, para não criar todos os objetivos em todos).
    if (!fromProfile && hashRoll('goal-form', ident.id, t.id, String(Math.floor(ctx.now / (1440 * 30)))) > 0.25) continue;
    // Objetivos concluídos/fracassados de prazo anual podem renascer no ano seguinte.
    const old = inst.goals.findIndex((g) => g.id === t.id);
    if (old >= 0) inst.goals.splice(old, 1);
    inst.goals.push({ id: t.id, status: 'active', priority: t.priority, progress: 0, since: ctx.now, reason: fromProfile ? 'Faz parte de quem a pessoa é.' : 'Surgiu da rotina.', partners: [] });
    changes.push({ goalId: t.id, from: null, to: 'active' });
  }
  // Limite: descarta os encerrados mais antigos.
  if (inst.goals.length > 8) {
    const closed = inst.goals.filter((g) => g.status !== 'active' && g.status !== 'paused').sort((a, b) => a.since - b.since);
    while (inst.goals.length > 8 && closed.length) inst.goals.splice(inst.goals.indexOf(closed.shift()!), 1);
    inst.goals.length = Math.min(inst.goals.length, 8);
  }
  return changes;
}

/** Soma horas investidas aos objetivos ativos que usam a atividade como estratégia. */
export function progressGoals(inst: NpcInstance, activityId: string, hours: number): void {
  for (const g of inst.goals) {
    if (g.status !== 'active') continue;
    const t = GOAL_BY_ID.get(g.id);
    if (t?.strategies.includes(activityId)) g.progress = Math.min(100_000, g.progress + hours);
  }
}

/* ---------------- Decisão ---------------- */

export interface DecisionInput {
  now: number;
  slotKey: string;
  age: number | null;
  atSchool: boolean;
  /** Período de provas: estudo fica urgente. */
  exams: boolean;
  /** Atração social de cada lugar (0–1), pelas relações com quem costuma estar lá. */
  placeAffinity: Partial<Record<NpcPlace, number>>;
  /** Humor geral (−100 a 100). */
  mood: number;
  seed: string;
}

export interface ScoredActivity {
  activity: NpcActivityDef;
  score: number;
  parts: Record<UtilityPart, number>;
  goalId: string | null;
}

export interface DecisionResult {
  chosen: ScoredActivity;
  alternatives: ScoredActivity[];
  /** Explicação legível (pt-BR) dos fatores que mais pesaram. */
  reason: string;
}

const squash = (x: number) => 0.5 + 0.5 * Math.tanh(x);

export function activityAllowed(a: NpcActivityDef, ident: NpcIdentity, age: number | null, atSchool: boolean): boolean {
  const r = a.requires;
  if (!r) return true;
  if (r.atSchool && !atSchool) return false;
  if (r.roles && !r.roles.includes(ident.role)) return false;
  if (r.minAge !== undefined && (age === null || age < r.minAge)) return false;
  if (r.interest && !ident.profile.interests.includes(r.interest)) return false;
  return true;
}

export function scoreActivity(a: NpcActivityDef, ident: NpcIdentity, inst: NpcInstance, traits: TraitVector, input: DecisionInput): ScoredActivity {
  const W = NpcRules.utility;
  let goal = 0;
  let goalId: string | null = null;
  for (const g of inst.goals) {
    if (g.status !== 'active') continue;
    const t = GOAL_BY_ID.get(g.id);
    if (!t?.strategies.includes(a.id)) continue;
    const v = g.priority / 100;
    if (v > goal) {
      goal = v;
      goalId = g.id;
    }
  }
  let p = 0;
  for (const [k, w] of Object.entries(a.traits)) p += (w ?? 0) * ((traits[k as TraitId] - 50) / 50);
  for (const [k, w] of Object.entries(a.values ?? {})) p += 0.5 * (w ?? 0) * ((ident.profile.values[k as ValueId] ?? 50) / 100);
  const personality = squash(p);
  let needs = 0;
  for (const [k, v] of Object.entries(a.needs) as Array<[NeedId, number]>) if (v < 0) needs += (-v / 40) * ((inst.needs[k] ?? 20) / 100);
  needs = Math.min(1, needs);
  const relations = a.social === 'solo' ? 0.3 : (input.placeAffinity[a.place] ?? 0.2);
  let opportunity = 0;
  for (const s of ident.profile.specialties) if (s.activity === a.id) opportunity = Math.max(opportunity, Math.min(1, s.weight / 3));
  if (a.requires?.interest && ident.profile.interests.includes(a.requires.interest)) opportunity = Math.max(opportunity, 0.6);
  const study = a.timeActivity === 'theory-study' || a.timeActivity === 'guided-study' || a.timeActivity === 'review';
  const urgency = input.exams && study ? 1 : 0;
  const risk = a.risk * (0.5 + traits.prudence / 100);
  const parts: Record<UtilityPart, number> = { goal, personality, needs, relations, opportunity, urgency, risk };
  let score = W.goal * goal + W.personality * personality + W.needs * needs + W.relations * relations + W.opportunity * opportunity + W.urgency * urgency - W.risk * risk * 4;
  // Humor ruim reduz disposição social e de estudo, sem anular valores (§25).
  if (input.mood < -20 && (a.social === 'group' || study)) score -= NpcRules.moodWeight * (-input.mood / 100);
  return { activity: a, score, parts, goalId };
}

/** Escolhe a atividade de um período livre. Determinístico pela semente; explica a escolha. */
export function decide(ident: NpcIdentity, inst: NpcInstance, traits: TraitVector, input: DecisionInput): DecisionResult | null {
  const scored = NPC_ACTIVITIES.filter((a) => activityAllowed(a, ident, input.age, input.atSchool))
    .map((a) => scoreActivity(a, ident, inst, traits, input))
    .sort((x, y) => y.score - x.score || x.activity.id.localeCompare(y.activity.id));
  if (!scored.length) return null;
  const top = scored[0]!.score;
  const pool = scored.filter((s) => top - s.score <= NpcRules.choiceMargin).slice(0, NpcRules.choiceTopK);
  // Pesos proporcionais à distância do piso da margem: a melhor é a mais provável, nunca garantida.
  const floor = top - NpcRules.choiceMargin;
  const weights = pool.map((s) => Math.max(0.05, s.score - floor));
  const total = weights.reduce((a, b) => a + b, 0);
  let r = hashRoll(input.seed, 'npc-decide', ident.id, input.slotKey) * total;
  let chosen = pool[0]!;
  for (let i = 0; i < pool.length; i++) {
    r -= weights[i]!;
    if (r <= 0) {
      chosen = pool[i]!;
      break;
    }
  }
  return { chosen, alternatives: scored.filter((s) => s !== chosen).slice(0, 3), reason: explain(chosen) };
}

export function explain(s: ScoredActivity): string {
  const W = NpcRules.utility as Record<UtilityPart, number>;
  const ranked = (UTILITY_PARTS.filter((p) => p !== 'risk') as UtilityPart[])
    .map((p) => [p, s.parts[p] * W[p]] as const)
    .sort((a, b) => b[1] - a[1])
    .filter(([, v]) => v > 0.03)
    .slice(0, 2)
    .map(([p]) => UTILITY_LABEL[p]);
  const goal = s.goalId ? GOAL_BY_ID.get(s.goalId)?.label : null;
  const base = `Escolheu ${s.activity.label}`;
  const why = ranked.length ? ` (pesaram mais: ${ranked.join(' e ')})` : '';
  return `${base}${why}${goal ? `; avança o objetivo "${goal}"` : ''}.`;
}
