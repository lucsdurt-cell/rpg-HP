/**
 * Visões da vida social para a interface (etapa 9, bloco 9L). Puro; só lê.
 *
 * Mostra o que o PROTAGONISTA percebe: categorias e faixas qualitativas ("alto", "moderado"),
 * nunca os números ocultos — salvo com `showHiddenRelationshipValues`. O que o NPC pensa em
 * particular (memórias, crenças, objetivos privados) só com `showPrivateNpcKnowledge`. Segredos nunca.
 * Números de personalidade e atributos são sempre marcados como ESTIMATIVA DO SISTEMA.
 */
import { GOAL_BY_ID } from '@/data/npc/goals';
import { NPC_ACTIVITY_BY_ID } from '@/data/npc/activities';
import {
  DIMENSION_IDS, DIMENSION_LABEL, EMOTION_LABEL, GOAL_STATUS_LABEL, NEED_LABEL, SIM_LEVEL_LABEL, SOCIAL_CATEGORY_LABEL, TRAIT_IDS, TRAIT_LABEL, BELIEF_LABEL,
  type DimensionId, type NeedId, type TraitId,
} from '@/data/npc/vocabulary';
import { ATTRIBUTE_IDS } from '@/types/creationEnums';
import { ATTRIBUTE_INFO } from '@/data/creation/options';
import { KNOWLEDGE_LABEL } from '@/data/history/world';
import { dateOf, MONTH_SHORT } from '@/engine/time/calendar';
import type { HistoryState } from '@/services/validation/historySchemas';
import type { SocialEdge, SocialState } from '@/services/validation/socialSchemas';
import { dominantEmotion } from './personality';
import { attrValue } from './progression';
import { ageAt, aliveAt, identityOf, schoolYearOf } from './registry';
import { attitude, bandOf, categoriesOf } from './relationships';
import { effectiveTraits } from './personality';
import { atSchool } from './schedule';
import type { ProtagonistContext } from './simulate';

export const HOUSE_LABEL: Record<string, string> = { gryffindor: 'Grifinória', hufflepuff: 'Lufa-Lufa', ravenclaw: 'Corvinal', slytherin: 'Sonserina' };
export const ROLE_LABEL: Record<string, string> = {
  student: 'Aluno(a)', teacher: 'Professor(a)', headmaster: 'Diretor(a)', staff: 'Funcionário(a)', parent: 'Responsável', worker: 'Trabalhador(a)', shopkeeper: 'Comerciante',
  official: 'Funcionário(a) público(a)', researcher: 'Pesquisador(a)', retired: 'Aposentado(a)',
};

export const formatDay = (minute: number) => {
  const d = dateOf(minute);
  return `${d.day} ${MONTH_SHORT[d.month - 1]} ${d.year}`;
};

function attitudeLabel(v: number): string {
  if (v >= 50) return 'muito positiva';
  if (v >= 20) return 'positiva';
  if (v > -20) return 'neutra';
  if (v > -50) return 'negativa';
  return 'hostil';
}

export interface PersonRow {
  id: string;
  name: string;
  house: string | null;
  age: number | null;
  role: string;
  /** Como o protagonista vê a relação (categorias derivadas). */
  categories: string[];
  /** Como a pessoa parece tratar o protagonista (qualitativo). */
  attitude: string;
  known: boolean;
  nearby: boolean;
  generated: boolean;
  lastContact: number | null;
}

/** Pessoas conhecidas e pessoas por perto (na escola, para quem está na escola). */
export function peopleList(s: SocialState, self: ProtagonistContext, now: number, history: HistoryState | null): PersonRow[] {
  const rows = new Map<string, PersonRow>();
  const byFrom = new Map<string, SocialEdge>();
  const toSelf = new Map<string, SocialEdge>();
  for (const e of s.edges) {
    if (e.from === self.id) byFrom.set(e.to, e);
    if (e.to === self.id) toSelf.set(e.from, e);
  }
  const consider = new Set<string>([...byFrom.keys(), ...[...toSelf.entries()].filter(([, e]) => e.tags.length).map(([id]) => id)]);
  for (const [id, inst] of Object.entries(s.npcs)) if (inst.level === 'detailed' || inst.level === 'intermediate') consider.add(id);
  for (const id of consider) {
    const inst = s.npcs[id];
    const ident = identityOf(id, inst);
    if (!ident || !aliveAt(ident, now, history)) continue;
    const mine = byFrom.get(id);
    const theirs = toSelf.get(id);
    const known = (mine?.dims.familiarity ?? 0) >= 5 || !!theirs?.tags.length;
    const nearby = self.atSchool && atSchool(ident, now);
    if (!known && !nearby) continue;
    rows.set(id, {
      id, name: ident.name, house: ident.house ? HOUSE_LABEL[ident.house] ?? null : null, age: ageAt(ident, now), role: ROLE_LABEL[ident.role] ?? ident.role,
      categories: known ? categoriesOf(mine).map((c) => SOCIAL_CATEGORY_LABEL[c]) : ['Desconhecido'], attitude: known ? attitudeLabel(attitude(theirs)) : '—', known, nearby,
      generated: ident.generated, lastContact: mine?.lastContact ?? null,
    });
  }
  return [...rows.values()].sort((a, b) => Number(b.known) - Number(a.known) || (b.lastContact ?? 0) - (a.lastContact ?? 0) || a.name.localeCompare(b.name, 'pt-BR'));
}

export interface NpcSheetView {
  id: string;
  name: string;
  age: number | null;
  house: string | null;
  role: string;
  schoolYear: number | null;
  generated: boolean;
  derivedProfile: boolean;
  summary: string | null;
  categories: string[];
  attitude: string;
  /** Dimensões da relação (pessoa → protagonista): faixa sempre; número só se configurado. */
  dims: Array<{ id: DimensionId; label: string; band: string; value: number | null }>;
  /** Traços percebidos (só com convivência suficiente). */
  traits: Array<{ label: string; value: number | null; high: boolean }>;
  emotion: string | null;
  doing: string | null;
  why: string | null;
  goals: Array<{ label: string; status: string; visibility: 'public' | 'private' }>;
  memoriesAboutYou: Array<{ text: string; when: string }>;
  beliefs: Array<{ key: string; level: string }>;
  needs: Array<{ label: string; value: number }>;
  attributes: Array<{ label: string; value: number }>;
  sharedEvents: Array<{ text: string; when: string }>;
  groups: string[];
  level: string;
  levelId: string;
  voiceTopics: string[];
}

export function npcSheet(s: SocialState, id: string, self: ProtagonistContext, now: number, _history: HistoryState | null = null): NpcSheetView | null {
  const inst = s.npcs[id];
  const ident = identityOf(id, inst);
  if (!ident) return null;
  const mine = s.edges.find((e) => e.from === self.id && e.to === id);
  const theirs = s.edges.find((e) => e.from === id && e.to === self.id);
  const fam = mine?.dims.familiarity ?? 0;
  const showNum = s.config.showHiddenRelationshipValues;
  const priv = s.config.showPrivateNpcKnowledge;
  const traits = effectiveTraits(ident, inst ?? null, now);
  const ranked = [...TRAIT_IDS].sort((a, b) => Math.abs(traits[b] - 50) - Math.abs(traits[a] - 50));
  const perceived: NpcSheetView['traits'] = fam >= 30 || showNum
    ? ranked.slice(0, fam >= 60 || showNum ? 8 : 4).map((t: TraitId) => ({ label: TRAIT_LABEL[t], value: showNum ? traits[t] : null, high: traits[t] >= 50 }))
    : [];
  const emo = inst && (fam >= 20 || priv) ? dominantEmotion(inst, now) : null;
  const last = inst?.last && (fam >= 15 || priv) && now - inst.last.at < 3 * 1440 ? inst.last : null;
  const act = last ? NPC_ACTIVITY_BY_ID.get(last.activity) : null;
  return {
    id, name: ident.name, age: ageAt(ident, now), house: ident.house ? HOUSE_LABEL[ident.house] ?? null : null, role: ROLE_LABEL[ident.role] ?? ident.role,
    schoolYear: ident.role === 'student' ? schoolYearOf(ident, now) : null, generated: ident.generated, derivedProfile: ident.derived,
    summary: ident.lore?.summary ?? null,
    categories: categoriesOf(mine).map((c) => SOCIAL_CATEGORY_LABEL[c]),
    attitude: attitudeLabel(attitude(theirs)),
    dims: DIMENSION_IDS.filter((d) => (theirs?.dims[d] ?? 0) > 0 || d === 'familiarity' || d === 'trust').map((d) => ({ id: d, label: DIMENSION_LABEL[d], band: bandOf(theirs?.dims[d]), value: showNum ? Math.round(theirs?.dims[d] ?? 0) : null })),
    traits: perceived,
    emotion: emo ? `${EMOTION_LABEL[emo.id]} (${emo.intensity >= 60 ? 'forte' : emo.intensity >= 30 ? 'moderada' : 'leve'})` : null,
    doing: act ? `${act.label} (${formatDay(last!.at)})` : last?.activity === 'npc.class' ? 'assistir à aula' : null,
    why: priv && last?.why ? last.why : null,
    goals: (inst?.goals ?? [])
      .filter((g) => {
        const t = GOAL_BY_ID.get(g.id);
        return t && (priv || (t.visibility === 'public' && fam >= 20));
      })
      .map((g) => ({ label: GOAL_BY_ID.get(g.id)!.label, status: GOAL_STATUS_LABEL[g.status], visibility: GOAL_BY_ID.get(g.id)!.visibility })),
    memoriesAboutYou: priv ? (inst?.memories ?? []).filter((m) => m.about.includes(self.id)).slice(-8).map((m) => ({ text: m.text, when: formatDay(m.at) })) : [],
    beliefs: priv ? (inst?.beliefs ?? []).filter((b) => !b.key.startsWith('secret.')).slice(-8).map((b) => ({ key: b.key, level: BELIEF_LABEL[b.level] })) : [],
    needs: priv && inst ? (Object.entries(inst.needs) as Array<[NeedId, number]>).filter(([, v]) => v >= 50).map(([k, v]) => ({ label: NEED_LABEL[k], value: v })) : [],
    attributes: showNum && inst ? ATTRIBUTE_IDS.filter((a) => a !== 'luck').map((a) => ({ label: ATTRIBUTE_INFO[a]?.label ?? a, value: attrValue(inst, a) })) : [],
    sharedEvents: s.events.filter((e) => e.knownBySelf && e.actors.includes(id)).slice(-8).reverse().map((e) => ({ text: e.text, when: formatDay(e.at) })),
    groups: Object.values(s.groups).filter((g) => g.status === 'active' && g.visibility === 'public' && g.members.some((m) => m.id === id)).map((g) => g.name),
    level: inst ? SIM_LEVEL_LABEL[inst.level] : SIM_LEVEL_LABEL.aggregate,
    levelId: inst?.level ?? 'aggregate',
    voiceTopics: ident.profile.voice.topics.slice(0, 4),
  };
}

export interface GroupRow {
  id: string;
  name: string;
  purpose: string;
  kind: string;
  members: string[];
  cohesion: string;
  status: string;
  origin: string;
  mine: boolean;
}

export function groupsView(s: SocialState, self: ProtagonistContext): GroupRow[] {
  return Object.values(s.groups)
    .filter((g) => g.visibility === 'public' || g.members.some((m) => m.id === self.id))
    .map((g) => ({
      id: g.id, name: g.name, purpose: g.purpose, kind: g.kind,
      members: g.members.map((m) => (m.id === self.id ? `${self.name} (você)` : (identityOf(m.id, s.npcs[m.id])?.name ?? m.id))),
      cohesion: bandOf(g.cohesion), status: g.status === 'active' ? 'Ativo' : 'Desfeito', origin: g.origin === 'canon' ? 'Já existia' : 'Nasceu na campanha', mine: g.members.some((m) => m.id === self.id),
    }))
    .sort((a, b) => Number(b.mine) - Number(a.mine) || a.name.localeCompare(b.name, 'pt-BR'));
}

export interface PromiseRow {
  id: string;
  text: string;
  withName: string;
  direction: 'made' | 'received';
  state: string;
  stateId: string;
  madeAt: string;
  due: string | null;
  overdue: boolean;
}

export function promisesView(s: SocialState, self: ProtagonistContext, now: number): PromiseRow[] {
  const LABEL: Record<string, string> = { pending: 'Pendente', kept: 'Cumprida', broken: 'Quebrada', renegotiated: 'Renegociada', unfeasible: 'Inviável' };
  return s.promises
    .filter((p) => p.from === self.id || p.to === self.id)
    .map((p) => {
      const other = p.from === self.id ? p.to : p.from;
      return {
        id: p.id, text: p.text, withName: identityOf(other, s.npcs[other])?.name ?? other, direction: p.from === self.id ? ('made' as const) : ('received' as const), state: LABEL[p.state] ?? p.state, stateId: p.state,
        madeAt: formatDay(p.madeAt), due: p.due ? formatDay(p.due) : null, overdue: p.state === 'pending' && p.due !== null && now > p.due,
      };
    })
    .reverse();
}

export function diaryView(s: SocialState, limit = 60): Array<{ id: string; when: string; text: string; kind: string }> {
  return s.events.filter((e) => e.knownBySelf).slice(-limit).reverse().map((e) => ({ id: e.id, when: formatDay(e.at), text: e.text, kind: e.kind }));
}

export function simulationView(s: SocialState) {
  const levels: Record<string, number> = { detailed: 0, intermediate: 0, aggregate: 0, inactive: 0 };
  for (const n of Object.values(s.npcs)) levels[n.level] = (levels[n.level] ?? 0) + 1;
  levels.aggregate = (levels.aggregate ?? 0) + Object.values(s.cohorts).reduce((a, c) => a + c.count, 0);
  return {
    levels: Object.entries(levels).map(([k, v]) => ({ id: k, label: SIM_LEVEL_LABEL[k as keyof typeof SIM_LEVEL_LABEL] ?? k, count: v })),
    evaluatedUntil: formatDay(s.evaluatedUntil),
    backlog: s.backlog,
    edges: s.edges.length,
    events: s.events.length,
    rumors: s.rumors.filter((r) => r.active).length,
    reports: s.reports.slice(-5).reverse().map((r) => ({ period: `${formatDay(r.from)} → ${formatDay(r.to)}`, days: r.days, mode: r.mode === 'daily' ? 'diária' : 'semanal (dias representativos)', decisions: r.decisions, events: r.events, notes: r.notes })),
  };
}

export const NEED_LABELS = NEED_LABEL;

/** O que o protagonista sabe e poderia contar (rótulos neutros da linha temporal). */
export function tellableKnowledge(history: HistoryState | null, selfId: string): Array<{ key: string; label: string }> {
  if (!history) return [];
  const out = new Map<string, string>();
  for (const k of history.knowledge) {
    if (k.holderId !== selfId || k.belief === 'false') continue;
    out.set(k.key, KNOWLEDGE_LABEL[k.key] ?? k.key);
  }
  return [...out.entries()].map(([key, label]) => ({ key, label }));
}
