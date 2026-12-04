/**
 * Conhecimento individual, memória, segredos, rumores e promessas (etapa 9, bloco 9H, §81–§95). Puro.
 *
 * - Cada NPC sabe só o que viveu, ouviu ou leu (crenças com nível: confirmado, crença, suspeita,
 *   boato…). Nada de onisciência: o narrador e as decisões só usam o que o NPC sabe.
 * - Memórias têm importância e nitidez: detalhes triviais se apagam com o tempo, o essencial fica.
 * - Rumores se espalham pelas relações reais (quem conversa com quem), podem se distorcer e
 *   perdem força; credibilidade depende de quem conta.
 * - Promessas não expiram sozinhas; cumprir ou quebrar muda confiança proporcionalmente.
 */
import { NpcRules } from '@/data/rules/npcRules';
import type { NpcBeliefLevel } from '@/data/npc/vocabulary';
import { hashRoll } from '@/engine/history/core';
import type { NpcBelief, NpcInstance, NpcMemory, Rumor, SocialEdge, SocialPromise, SocialState } from '@/services/validation/socialSchemas';
import type { TraitVector } from './personality';

const BELIEF_RANK: Record<NpcBeliefLevel, number> = { false: 0, outdated: 1, hypothesis: 2, rumor: 3, suspicion: 4, belief: 5, confirmed: 6 };

export function believe(inst: NpcInstance, key: string, level: NpcBeliefLevel, at: number, via: string, source: string | null): boolean {
  const cur = inst.beliefs.find((b) => b.key === key);
  if (cur && BELIEF_RANK[cur.level] >= BELIEF_RANK[level] && level !== 'outdated' && level !== 'false') return false;
  if (cur) Object.assign(cur, { level, at, via: via.slice(0, 60), source });
  else {
    inst.beliefs.push({ key: key.slice(0, 96), level, at, via: via.slice(0, 60), source });
    if (inst.beliefs.length > 40) {
      // Esquece primeiro o que é menos firme e mais antigo.
      inst.beliefs.sort((a, b) => BELIEF_RANK[b.level] - BELIEF_RANK[a.level] || b.at - a.at);
      inst.beliefs.length = 40;
    }
  }
  return true;
}

export function beliefLevel(inst: Pick<NpcInstance, 'beliefs'>, key: string): NpcBelief['level'] | null {
  return inst.beliefs.find((b) => b.key === key)?.level ?? null;
}

/* ---------------- Memória ---------------- */

export function remember(inst: NpcInstance, m: Omit<NpcMemory, 'clarity'> & { clarity?: number }): void {
  inst.memories.push({ ...m, text: m.text.slice(0, 240), clarity: m.clarity ?? 100 });
  if (inst.memories.length > NpcRules.memory.perNpc) {
    // Descarta a memória menos importante e menos nítida (as importantes nunca saem primeiro).
    let worst = 0;
    let score = Infinity;
    inst.memories.forEach((x, i) => {
      const s = x.importance * 2 + x.clarity - (x.importance >= NpcRules.memory.keepImportance ? -1000 : 0);
      if (s < score) {
        score = s;
        worst = i;
      }
    });
    inst.memories.splice(worst, 1);
  }
}

/** Perda gradual de nitidez (chamada por mês simulado). Memórias importantes ficam. */
export function fadeMemories(inst: NpcInstance, months: number): void {
  for (const m of inst.memories) {
    if (m.importance >= NpcRules.memory.keepImportance) continue;
    m.clarity = Math.max(0, Math.round(m.clarity - NpcRules.memory.detailLossPerMonth * months * (1 - m.importance / 100)));
  }
}

/* ---------------- Rumores ---------------- */

export function startRumor(s: SocialState, input: { key: string; text: string; origin: string; truth: boolean; credibility: number; about: string[]; at: number }): Rumor {
  const existing = s.rumors.find((r) => r.key === input.key && r.active);
  if (existing) return existing;
  const r: Rumor = {
    id: `rum-${++s.seq}`, key: input.key.slice(0, 96), text: input.text.slice(0, 240), origin: input.origin, truth: input.truth, credibility: Math.round(input.credibility),
    about: input.about.slice(0, 4), holders: [{ id: input.origin, at: input.at, level: input.truth ? 'belief' : 'rumor' }], startedAt: input.at, distortions: 0, active: true,
  };
  s.rumors.push(r);
  if (s.rumors.length > NpcRules.rumor.maxRumors) {
    const idx = s.rumors.findIndex((x) => !x.active);
    s.rumors.splice(idx >= 0 ? idx : 0, 1);
  }
  return r;
}

export interface RumorSpreadContext {
  seed: string;
  day: number;
  now: number;
  /** Relações de saída de cada pessoa (quem conversa com quem). */
  edgesFrom: (id: string) => readonly SocialEdge[];
  traitsOf: (id: string) => TraitVector | null;
  /** Só pessoas que estão em contato (mesmo lugar/mundo) hoje. */
  reachable: (a: string, b: string) => boolean;
  onLearn: (holder: string, r: Rumor, level: NpcBeliefLevel, from: string) => void;
}

/** Um dia de propagação. Devolve quantas pessoas novas ouviram. */
export function spreadRumors(s: SocialState, ctx: RumorSpreadContext): number {
  const R = NpcRules.rumor;
  let heard = 0;
  for (const r of s.rumors) {
    if (!r.active) continue;
    if (ctx.now - r.startedAt > R.lifetimeDays * 1440) {
      r.active = false;
      continue;
    }
    const known = new Set(r.holders.map((h) => h.id));
    const tellers = r.holders.slice(-60);
    for (const h of tellers) {
      const t = ctx.traitsOf(h.id);
      if (!t) continue;
      const chance = R.spreadChance * (t.sociability / 50) * (1.2 - t.prudence / 100) * (r.about.includes(h.id) ? 0.2 : 1);
      for (const e of ctx.edgesFrom(h.id)) {
        if (known.has(e.to) || (e.dims.familiarity ?? 0) < 20) continue;
        if (!ctx.reachable(h.id, e.to)) continue;
        if (hashRoll(ctx.seed, 'rumor', r.id, h.id, e.to, String(ctx.day)) >= chance) continue;
        // Distorção a cada repasse; credibilidade depende da confiança de quem ouve em quem conta.
        if (hashRoll(ctx.seed, 'distort', r.id, e.to) < R.distortionChance) r.distortions = Math.min(20, r.distortions + 1);
        const back = ctx.edgesFrom(e.to).find((x) => x.to === h.id);
        const cred = Math.max(0, Math.min(100, r.credibility - r.distortions * 5 + ((back?.dims.trust ?? 20) - 40) / 2));
        const level: NpcBeliefLevel = cred >= R.believeAt ? 'belief' : cred >= 40 ? 'suspicion' : 'rumor';
        r.holders.push({ id: e.to, at: ctx.now, level });
        known.add(e.to);
        ctx.onLearn(e.to, r, level, h.id);
        heard++;
        if (r.holders.length >= 400) break;
      }
      if (r.holders.length >= 400) break;
    }
  }
  return heard;
}

/* ---------------- Segredos ---------------- */

/** O dono conta o segredo a alguém? Só com confiança alta; sensibilidade 3 quase nunca. */
export function willConfide(ownerView: SocialEdge | undefined, revealTrust: number, roll: number): boolean {
  const trust = ownerView?.dims.trust ?? 0;
  const intimacy = ownerView?.dims.intimacy ?? 0;
  if (trust < revealTrust) return false;
  return roll < 0.15 + (intimacy / 100) * 0.4;
}

/* ---------------- Promessas ---------------- */

export function makePromise(s: SocialState, p: Omit<SocialPromise, 'id' | 'state' | 'resolvedAt' | 'justification'>): SocialPromise {
  const out: SocialPromise = { ...p, id: `prom-${++s.seq}`, state: 'pending', resolvedAt: null, justification: '' };
  s.promises.push(out);
  if (s.promises.length > 400) {
    const idx = s.promises.findIndex((x) => x.state !== 'pending');
    s.promises.splice(idx >= 0 ? idx : 0, 1);
  }
  return out;
}

/** Efeito de cumprir/quebrar uma promessa sobre a visão de quem recebeu (B→A). */
export function promiseEffect(view: SocialEdge, p: SocialPromise, outcome: 'kept' | 'broken' | 'renegotiated' | 'unfeasible', justified: boolean): { trust: number; resentment: number } {
  const P = NpcRules.promise;
  const i = p.importance - 1;
  let trust = 0;
  let resentment = 0;
  if (outcome === 'kept') trust = P.keptTrust[i]!;
  else if (outcome === 'broken') {
    trust = -P.brokenTrust[i]! * (justified ? 0.5 : 1);
    resentment = P.brokenResentment[i]! * (justified ? 0.5 : 1);
  } else if (outcome === 'renegotiated') trust = -1;
  view.dims.trust = Math.max(0, Math.min(100, (view.dims.trust ?? 0) + trust));
  view.dims.resentment = Math.max(0, Math.min(100, (view.dims.resentment ?? 0) + resentment));
  return { trust, resentment };
}
