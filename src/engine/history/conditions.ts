/**
 * Avaliação DETERMINÍSTICA de condições históricas (etapa 8 §13). Pura.
 *
 * Cada condição devolve se vale, quais átomos faltam (rótulos internos, nunca exibidos sem
 * visibilidade) e se a falta é PERMANENTE — morto não revive, objeto destruído não volta,
 * acontecimento encerrado não se repete, data passada não volta. Falta permanente sem alternativa
 * torna o acontecimento inviável na hora (§69), sem esperar a data original.
 */
import { HistoryRules } from '@/data/rules/historyRules';
import type { Atom, Belief, Condition } from '@/types/history';
import { FINAL_STATUSES } from '@/types/history';
import type { HistoryState } from '@/services/validation/historySchemas';
import { hEarliest, hLatest, personRef } from './registry';

export interface SelfContext {
  id: string;
  /** Alcançável pelo mundo bruxo (recebe notícias, sabe que a magia existe). */
  reachable: boolean;
  atSchool: boolean;
  schoolId: string;
  schoolYear: number | null;
  /** Atributos EFETIVOS (com fadiga e condições), para testes de capacidade. */
  attrs: Record<string, number>;
}

export interface EvalWorld {
  h: HistoryState;
  at: number;
  self: SelfContext;
}

export interface CondResult {
  ok: boolean;
  /** Átomos que faltam (chaves de dependência). */
  unmet: string[];
  permanent: boolean;
}

const OK: CondResult = { ok: true, unmet: [], permanent: false };

/** Quem é "self" e grupos ("public", "public-school") na hora de consultar conhecimento. */
export function resolveHolder(id: string, self: SelfContext): string {
  return id === 'self' ? self.id : id;
}

export function beliefOf(w: Pick<EvalWorld, 'h' | 'self'>, holder: string, key: string): Belief | null {
  const id = resolveHolder(holder, w.self);
  const isSelf = id === w.self.id;
  let best: Belief | null = null;
  for (const k of w.h.knowledge) {
    if (k.key !== key) continue;
    // O protagonista só sabe o que é dele ou o que corre na escola onde está; o público em geral
    // chega a ele por notícias (que viram conhecimento próprio ao serem entregues).
    const mine = k.holderId === id || (!isSelf && k.holderId === 'public') || (k.holderId === 'public-school' && (isSelf ? w.self.atSchool : id.startsWith('char.')));
    if (!mine) continue;
    if (!best || HistoryRules.beliefRank[k.belief] > HistoryRules.beliefRank[best]) best = k.belief;
  }
  return best;
}

/** Nascido (pelo nascimento de referência ou pelo acontecimento que o faz nascer) no momento. */
export function isBorn(h: HistoryState, who: string, at: number): boolean {
  const ref = personRef(who);
  if (ref?.bornByEvent) return h.facts[`born:${who}`] === true;
  if (ref?.bornAt !== null && ref?.bornAt !== undefined) return ref.bornAt <= at;
  return true;
}

export function isAlive(h: HistoryState, who: string, at: number): boolean {
  const p = h.people[who];
  if (p && !p.alive) return false;
  return isBorn(h, who, at);
}

function atom(a: Atom, w: EvalWorld): CondResult {
  const { h, at } = w;
  const miss = (key: string, permanent: boolean): CondResult => ({ ok: false, unmet: [key], permanent });
  switch (a.k) {
    case 'alive':
    case 'exists': {
      if (isAlive(h, a.who, at)) return OK;
      return miss(`person:${a.who}`, h.people[a.who]?.alive === false);
    }
    case 'dead': {
      const p = h.people[a.who];
      return p && !p.alive ? OK : miss(`person:${a.who}`, false);
    }
    case 'person': {
      const p = h.people[a.who];
      if (!p || !p.alive) return miss(`person:${a.who}`, !!p && !p.alive);
      if (a.legal && !a.legal.includes(p.legal)) return miss(`person:${a.who}`, false);
      if (a.location && !a.location.includes(p.location)) return miss(`person:${a.who}`, false);
      return OK;
    }
    case 'fact': {
      const v = h.facts[a.key] ?? null;
      if (a.eq !== undefined && v !== a.eq) return miss(`fact:${a.key}`, false);
      if (a.ne !== undefined && v === a.ne) return miss(`fact:${a.key}`, false);
      if (a.in && !a.in.includes(v)) return miss(`fact:${a.key}`, false);
      if (a.gte !== undefined && !(typeof v === 'number' && v >= a.gte)) return miss(`fact:${a.key}`, false);
      if (a.lte !== undefined && !(typeof v === 'number' && v <= a.lte)) return miss(`fact:${a.key}`, false);
      return OK;
    }
    case 'artifact': {
      const s = h.artifacts[a.id];
      if (!s) return miss(`artifact:${a.id}`, false);
      if (a.state && !a.state.includes(s.state)) return miss(`artifact:${a.id}`, s.state === 'destroyed');
      const owner = s.owner === w.self.id ? 'self' : s.owner;
      if (a.owner && !a.owner.includes(owner) && !a.owner.includes(s.owner)) return miss(`artifact:${a.id}`, s.state === 'destroyed');
      if (a.notOwner && (a.notOwner.includes(owner) || a.notOwner.includes(s.owner))) return miss(`artifact:${a.id}`, false);
      return OK;
    }
    case 'event': {
      const inst = h.events[a.id];
      if (!inst) return miss(`event:${a.id}`, false);
      const statusOk = a.is.includes(inst.status);
      const outcomeOk = !a.outcome || (inst.outcome !== null && a.outcome.includes(inst.outcome));
      if (statusOk && outcomeOk) return OK;
      return miss(`event:${a.id}`, FINAL_STATUSES.includes(inst.status));
    }
    case 'knows': {
      const b = beliefOf(w, a.holder, a.key);
      return b && HistoryRules.beliefRank[b] >= HistoryRules.beliefRank[a.min] ? OK : miss(`knows:${a.key}`, false);
    }
    case 'goal': {
      const g = h.goals[a.id];
      if (g && a.is.includes(g.status)) return OK;
      return miss(`goal:${a.id}`, g?.status === 'impossible');
    }
    case 'date': {
      if (a.after && at < hEarliest(a.after)) return miss('date', false);
      if (a.before && at > hLatest(a.before)) return miss('date', true);
      return OK;
    }
    case 'self': {
      const s = w.self;
      if (a.reachable !== undefined && s.reachable !== a.reachable) return miss('self', false);
      if (a.atSchool !== undefined && s.atSchool !== a.atSchool) return miss('self', false);
      if (a.schoolId && !a.schoolId.includes(s.schoolId)) return miss('self', false);
      if (a.schoolYear && (s.schoolYear === null || s.schoolYear < a.schoolYear[0] || s.schoolYear > a.schoolYear[1])) return miss('self', false);
      return OK;
    }
  }
}

export function evaluate(c: Condition | undefined, w: EvalWorld): CondResult {
  if (!c) return OK;
  if ('all' in c) {
    const unmet: string[] = [];
    let permanent = false;
    for (const x of c.all) {
      const r = evaluate(x, w);
      if (!r.ok) {
        unmet.push(...r.unmet);
        permanent = permanent || r.permanent;
      }
    }
    return unmet.length || permanent ? { ok: false, unmet, permanent } : OK;
  }
  if ('any' in c) {
    if (!c.any.length) return OK;
    const rs = c.any.map((x) => evaluate(x, w));
    if (rs.some((r) => r.ok)) return OK;
    return { ok: false, unmet: rs.flatMap((r) => r.unmet), permanent: rs.every((r) => r.permanent) };
  }
  if ('not' in c) {
    const r = evaluate(c.not, w);
    return r.ok ? { ok: false, unmet: [...conditionLabel(c.not)], permanent: false } : OK;
  }
  if ('atLeast' in c) {
    const rs = c.of.map((x) => evaluate(x, w));
    const okCount = rs.filter((r) => r.ok).length;
    if (okCount >= c.atLeast) return OK;
    const possible = rs.filter((r) => r.ok || !r.permanent).length;
    return { ok: false, unmet: rs.flatMap((r) => r.unmet), permanent: possible < c.atLeast };
  }
  return atom(c, w);
}

function conditionLabel(c: Condition): string[] {
  if ('all' in c || 'any' in c || 'not' in c || 'atLeast' in c) return ['composta'];
  return [c.k];
}
