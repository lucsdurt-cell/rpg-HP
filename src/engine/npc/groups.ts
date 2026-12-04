/**
 * Grupos, cooperação e mentoria (etapa 9, bloco 9I, §70–§80). Puro.
 *
 * - Grupos canônicos só entram quando seus membros estão ativos na data (§71).
 * - Grupos novos nascem da convivência: afinidade mútua + objetivo compartilhado (§72).
 * - Coesão vem das relações reais entre os membros; grupos sem coesão se desfazem (§74).
 * - Mentoria (§78): adulto da escola com respeito mútuo e objetivo de ensinar orienta um aluno
 *   dedicado — o vínculo vira etiqueta `mentor`/`apprentice` e melhora a orientação do estudo.
 */
import { CANON_GROUPS } from '@/data/npc/groups';
import { GOAL_BY_ID } from '@/data/npc/goals';
import { minuteOfDate } from '@/engine/time/calendar';
import type { SocialGroup, SocialState } from '@/services/validation/socialSchemas';
import type { EdgeIndex } from './relationships';

const inRange = (at: number, from?: { year: number; month?: number }, to?: { year: number; month?: number }) =>
  (!from || at >= minuteOfDate({ year: from.year, month: from.month ?? 1, day: 1 })) && (!to || at <= minuteOfDate({ year: to.year, month: to.month ?? 12, day: 28 }));

/** Sincroniza os grupos canônicos com a data (entrada e saída de membros pelas datas de referência). */
export function syncCanonGroups(s: SocialState, at: number, alive: (id: string) => boolean): void {
  for (const def of CANON_GROUPS) {
    const members = def.members.filter((m) => inRange(at, m.from, m.to) && alive(m.id));
    const cur = s.groups[def.id];
    if (!cur) {
      if (members.length < 2) continue;
      s.groups[def.id] = {
        id: def.id, name: def.name, purpose: def.purpose, kind: def.kind, members: members.map((m) => ({ id: m.id, role: m.role, since: at })), cohesion: 60, status: 'active',
        goal: def.goal ?? null, progress: 0, formedAt: at, dissolvedAt: null, origin: 'canon', visibility: def.visibility,
      };
      continue;
    }
    if (cur.status !== 'active') continue;
    const ids = new Set(members.map((m) => m.id));
    cur.members = cur.members.filter((m) => ids.has(m.id) || !def.members.some((d) => d.id === m.id));
    for (const m of members) if (!cur.members.some((x) => x.id === m.id)) cur.members.push({ id: m.id, role: m.role, since: at });
  }
}

/** Coesão (0–100): média do afeto e da confiança entre os membros (amostra limitada). */
export function cohesionOf(g: SocialGroup, idx: EdgeIndex): number {
  let sum = 0;
  let n = 0;
  const ms = g.members.slice(0, 12);
  for (const a of ms)
    for (const b of ms) {
      if (a.id === b.id) continue;
      const e = idx.get(a.id, b.id);
      sum += ((e?.dims.affection ?? 0) + (e?.dims.trust ?? 0) + (e?.dims.comfort ?? 0)) / 3;
      n++;
    }
  return n ? Math.round(sum / n) : 0;
}

/** Atualização semanal: coesão, progresso de objetivo compartilhado e dissolução. */
export function weeklyGroups(s: SocialState, idx: EdgeIndex, at: number, hoursOf: (id: string, activities: readonly string[]) => number): string[] {
  const notes: string[] = [];
  for (const g of Object.values(s.groups)) {
    if (g.status !== 'active') continue;
    if (g.kind !== 'family' && g.kind !== 'organization') {
      const target = cohesionOf(g, idx);
      g.cohesion = Math.round(g.cohesion * 0.7 + target * 0.3);
    }
    const t = g.goal ? GOAL_BY_ID.get(g.goal) : null;
    if (t) g.progress = Math.min(1e6, g.progress + g.members.reduce((acc, m) => acc + hoursOf(m.id, t.strategies), 0) / 7);
    if (g.origin === 'campaign' && (g.members.length < 2 || g.cohesion < 12)) {
      g.status = 'dissolved';
      g.dissolvedAt = at;
      notes.push(`O grupo "${g.name}" se desfez por falta de convivência.`);
    }
  }
  return notes;
}

/** Forma um grupo de estudos/projeto entre pessoas com afinidade mútua e o mesmo objetivo ativo. */
export function maybeFormGroup(s: SocialState, idx: EdgeIndex, candidates: Array<{ id: string; goals: string[] }>, at: number, roll: (k: string) => number): SocialGroup | null {
  const active = Object.values(s.groups).filter((g) => g.status === 'active');
  if (active.filter((g) => g.origin === 'campaign').length >= 40) return null;
  for (const a of candidates) {
    for (const goal of a.goals) {
      const t = GOAL_BY_ID.get(goal);
      if (!t?.shared) continue;
      const partners = candidates.filter((b) => b.id !== a.id && b.goals.includes(goal)).filter((b) => {
        const ab = idx.get(a.id, b.id);
        const ba = idx.get(b.id, a.id);
        return (ab?.dims.affinity ?? 0) >= 45 && (ba?.dims.affinity ?? 0) >= 45 && (ab?.dims.trust ?? 0) >= 20;
      });
      if (!partners.length) continue;
      const members = [a.id, ...partners.slice(0, 5).map((p) => p.id)].sort();
      if (active.some((g) => g.goal === goal && members.every((m) => g.members.some((x) => x.id === m)))) continue;
      if (roll(`${goal}|${members.join(',')}`) > 0.3) continue;
      const id = `grp-c${++s.seq}`;
      const g: SocialGroup = {
        id, name: t.category === 'invention' ? 'Projeto em conjunto' : 'Grupo de estudos', purpose: t.label, kind: t.category === 'invention' ? 'project' : 'study',
        members: members.map((m, i) => ({ id: m, role: i === 0 ? 'iniciativa' : 'membro', since: at })), cohesion: 50, status: 'active', goal, progress: 0, formedAt: at, dissolvedAt: null,
        origin: 'campaign', visibility: 'public',
      };
      s.groups[id] = g;
      return g;
    }
  }
  return null;
}

/** Mentoria: marca o vínculo quando respeito e confiança mútuos passam do limiar. */
export function maybeMentor(idx: EdgeIndex, mentor: string, student: string, at: number): boolean {
  const ms = idx.get(mentor, student);
  const sm = idx.get(student, mentor);
  if (!ms || !sm || ms.tags.includes('mentor')) return false;
  if ((sm.dims.respect ?? 0) < 55 || (sm.dims.trust ?? 0) < 45 || (ms.dims.respect ?? 0) < 40) return false;
  ms.tags = [...ms.tags, 'mentor'].slice(0, 8) as typeof ms.tags;
  sm.tags = [...sm.tags, 'apprentice'].slice(0, 8) as typeof sm.tags;
  ms.lastContact = at;
  return true;
}
