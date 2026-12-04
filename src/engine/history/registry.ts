/**
 * Registro e índices da linha temporal canônica (etapa 8). Puro. As definições são CONGELADAS
 * (Object.freeze profundo): nenhuma campanha consegue alterar o cânone global (§87).
 *
 * Índices (§74): por id, por chave de dependência (fato, pessoa, objeto, acontecimento,
 * conhecimento, objetivo) → acontecimentos que dependem dela. A reavaliação depois de uma mudança
 * olha só esses acontecimentos, nunca a história inteira.
 */
import { LORE_ENTITIES } from '@/data/lore';
import { ARTIFACT_INSTANCES, EXTRA_PEOPLE, GOALS, TRACKED_PEOPLE } from '@/data/history/world';
import { HISTORY_EVENTS } from '@/data/history/events';
import { INITIAL_ALTERATIONS, INTERVENTIONS } from '@/data/history/interventions';
import { minuteOfDate, daysInMonth } from '@/engine/time/calendar';
import type { Condition, Effect, HDate, HistoricalEventDefinition } from '@/types/history';
import type { LoreDate } from '@/services/validation/loreSchemas';

function deepFreeze<T>(o: T): T {
  if (o && typeof o === 'object' && !Object.isFrozen(o)) {
    Object.freeze(o);
    for (const v of Object.values(o as Record<string, unknown>)) deepFreeze(v);
  }
  return o;
}
deepFreeze(HISTORY_EVENTS);
deepFreeze(INTERVENTIONS);
deepFreeze(ARTIFACT_INSTANCES);
deepFreeze(TRACKED_PEOPLE);
deepFreeze(INITIAL_ALTERATIONS);

export const EVENT_BY_ID = new Map(HISTORY_EVENTS.map((e) => [e.id, e]));
export const INTERVENTION_BY_ID = new Map(INTERVENTIONS.map((i) => [i.id, i]));
export const ARTIFACT_BY_ID = new Map(ARTIFACT_INSTANCES.map((a) => [a.id, a]));
export const GOAL_BY_ID = new Map(GOALS.map((g) => [g.id, g]));
export const TRACKED_IDS = new Set(TRACKED_PEOPLE.map((p) => p.id));
const EXTRA_BY_ID = new Map(EXTRA_PEOPLE.map((p) => [p.id, p]));

/* ---------------- Datas ---------------- */

export const hEarliest = (d: HDate): number => minuteOfDate({ year: d.year, month: d.month ?? 1, day: d.day ?? 1 });
export const hLatest = (d: HDate): number => {
  const month = d.month ?? 12;
  return minuteOfDate({ year: d.year, month, day: d.day ?? daysInMonth(d.year, month) }, 23, 59);
};
export const windowStart = (e: HistoricalEventDefinition): number => hEarliest(e.window.earliest);
export const windowEnd = (e: HistoricalEventDefinition): number => Math.max(hLatest(e.window.latest), windowStart(e));

function loreStart(d: LoreDate | null | undefined): number | null {
  if (!d) return null;
  const y = d.year ?? d.earliestYear;
  if (y === null || y === undefined) return null;
  return minuteOfDate({ year: y, month: d.month ?? 1, day: d.day ?? 1 });
}

/** Nascimento e morte de referência (biblioteca ou pessoas extras). null = desconhecido. */
export interface PersonRef { id: string; name: string; bornAt: number | null; canonDeathAt: number | null; bornByEvent: string | null }
const PEOPLE_REF = new Map<string, PersonRef>();
for (const e of LORE_ENTITIES) {
  if (e.kind === 'character') PEOPLE_REF.set(e.id, { id: e.id, name: e.names.display, bornAt: loreStart(e.identity.birth), canonDeathAt: loreStart(e.identity.death), bornByEvent: null });
  else if (e.kind === 'creature-individual') PEOPLE_REF.set(e.id, { id: e.id, name: e.names.display, bornAt: loreStart(e.birth), canonDeathAt: loreStart(e.death), bornByEvent: null });
}
for (const x of EXTRA_PEOPLE) PEOPLE_REF.set(x.id, { id: x.id, name: x.name, bornAt: x.born ? hEarliest(x.born) : null, canonDeathAt: x.died ? hEarliest(x.died) : null, bornByEvent: x.bornByEvent ?? null });
export const personRef = (id: string): PersonRef | undefined => PEOPLE_REF.get(id);
export const personName = (id: string): string => PEOPLE_REF.get(id)?.name ?? EXTRA_BY_ID.get(id)?.name ?? id;

/* ---------------- Índice de dependências ---------------- */

/** Chaves de dependência de uma condição (para a fila de reavaliação). */
export function conditionKeys(c: Condition | undefined, out: Set<string> = new Set()): Set<string> {
  if (!c) return out;
  if ('all' in c) c.all.forEach((x) => conditionKeys(x, out));
  else if ('any' in c) c.any.forEach((x) => conditionKeys(x, out));
  else if ('not' in c) conditionKeys(c.not, out);
  else if ('atLeast' in c) c.of.forEach((x) => conditionKeys(x, out));
  else {
    switch (c.k) {
      case 'alive': case 'dead': case 'exists': case 'person': out.add(`person:${c.who}`); out.add(`fact:born:${c.who}`); break;
      case 'fact': out.add(`fact:${c.key}`); break;
      case 'artifact': out.add(`artifact:${c.id}`); break;
      case 'event': out.add(`event:${c.id}`); break;
      case 'knows': out.add(`knows:${c.key}`); break;
      case 'goal': out.add(`goal:${c.id}`); break;
      default: break;
    }
  }
  return out;
}

export function effectKey(e: Effect): string[] {
  switch (e.e) {
    case 'fact': return [`fact:${e.key}`];
    case 'person': return [`person:${e.who}`];
    case 'artifact': return [`artifact:${e.id}`];
    case 'goal': return [`goal:${e.id}`];
    case 'knowledge': return [`knows:${e.key}`];
  }
}

const DEPENDENTS = new Map<string, string[]>();
for (const ev of HISTORY_EVENTS) {
  const keys = new Set<string>();
  conditionKeys(ev.conditions, keys);
  conditionKeys(ev.blockers, keys);
  for (const a of ev.alternatives ?? []) conditionKeys(a.conditions, keys);
  for (const k of keys) DEPENDENTS.set(k, [...(DEPENDENTS.get(k) ?? []), ev.id]);
}
/** Acontecimentos que dependem desta chave. */
export const dependentsOf = (key: string): readonly string[] => DEPENDENTS.get(key) ?? [];
export const dependencyCount = (): number => [...DEPENDENTS.values()].reduce((s, l) => s + l.length, 0);

/** Total de condições atômicas (dependências representadas) do cânone. */
export function atomCount(c: Condition | undefined): number {
  if (!c) return 0;
  if ('all' in c) return c.all.reduce((s, x) => s + atomCount(x), 0);
  if ('any' in c) return c.any.reduce((s, x) => s + atomCount(x), 0);
  if ('not' in c) return atomCount(c.not);
  if ('atLeast' in c) return c.of.reduce((s, x) => s + atomCount(x), 0);
  return 1;
}

/** Profundidade causal (para desempate de simultâneos). */
const DEPTH = new Map<string, number>();
function depthOf(id: string, guard = 0): number {
  const known = DEPTH.get(id);
  if (known !== undefined) return known;
  const ev = EVENT_BY_ID.get(id);
  if (!ev || guard > 64) return 0;
  const d = ev.causes.length ? 1 + Math.max(...ev.causes.map((c) => depthOf(c, guard + 1))) : 0;
  DEPTH.set(id, d);
  return d;
}
export const causalDepth = (id: string) => depthOf(id);
