/**
 * Simulação adaptativa da vida social (etapa 9, blocos 9M/9N, §112–§126). Pura e determinística.
 *
 * O relógio é um só (`state.time.clock.now`): a sincronização avança a vida dos NPCs até ele.
 *  - NPCs DETALHADOS (os mais relevantes, até `maxDetailed`): três períodos por dia, decisão por
 *    utilidade, encontros por lugar, emoções e memória.
 *  - INTERMEDIÁRIOS (até `maxIntermediate`): uma decisão semanal, poucas interações, mesma progressão.
 *  - AGREGADOS: coortes por casa e ano, sem histórias inventadas.
 * Intervalos longos usam dias representativos por semana (pesos explícitos, mesmos tetos semanais),
 * e cada sincronização processa no máximo `maxDaysPerSync` dias (o resto fica pendente, nada some).
 */
import { CANON_GROUPS } from '@/data/npc/groups';
import { CLASS_SUBJECTS, NPC_ACTIVITY_BY_ID, CLASS_ACTIVITY } from '@/data/npc/activities';
import { GOAL_BY_ID } from '@/data/npc/goals';
import { COHORT_SIZE, FAMILY_NAMES, GENERATED_INTERESTS, GIVEN_NAMES, HOUSES } from '@/data/npc/population';
import { seedsAt } from '@/data/npc/relations';
import { SLOT_HOUR, SLOT_IDS } from '@/data/npc/schedules';
import { NPC_HISTORY_ACTIONS } from '@/data/history/npcActions';
import { DEFAULT_SOCIAL_CONFIG, NPC_RULES_VERSION, NpcRules } from '@/data/rules/npcRules';
import { TRAIT_IDS, type TraitId, type ValueId } from '@/data/npc/vocabulary';
import { checkChance } from '@/engine/mechanics/abilityCheck';
import { ATTRIBUTE_INFO } from '@/data/creation/options';
import { beliefOf, type SelfContext } from '@/engine/history/conditions';
import { executeHistoryCommand } from '@/engine/history/commands';
import { hashRoll } from '@/engine/history/core';
import { HistoryRules } from '@/data/rules/historyRules';
import { dateOf, dayNumber, minuteOfDate, weekdayOf, weekdayOfDayNumber } from '@/engine/time/calendar';
import type { HistoryState } from '@/services/validation/historySchemas';
import {
  SOCIAL_SCHEMA_VERSION, type GeneratedNpc, type InteractionKind, type NpcInstance, type SocialEvent, type SocialReport, type SocialState,
} from '@/services/validation/socialSchemas';
import { decide, progressGoals, refreshGoals } from './decision';
import { maybeFormGroup, maybeMentor, syncCanonGroups, weeklyGroups } from './groups';
import { believe, fadeMemories, remember, spreadRumors } from './knowledge';
import { decayEmotions, effectiveTraits, feel, growNeeds, initialNeeds, moodOf, satisfyNeeds, type TraitVector } from './personality';
import { applyProgress, initialAttrUnits, queueTraining, transientCharacter } from './progression';
import { npcClassSubjects, schoolYearOf } from '@/engine/school/timetable';
import { NPC_KNOWLEDGE_SLUG } from '@/data/school/subjects';

/**
 * Etapa 10: a aula de um NPC estudante segue a MESMA grade horária do protagonista (ano e casa). O
 * conhecimento continua registrado nos assuntos que o motor social já usava (compatibilidade dos saves).
 */
function npcLessonSubjects(i: { entryYear: number | null; house?: string | null }, at: number, half: 0 | 1, weight: number): string[] {
  if (i.entryYear === null) return [];
  const d = dateOf(at);
  const startYear = d.month >= 9 ? d.year : d.year - 1;
  const year = schoolYearOf(i.entryYear, startYear);
  if (year === null) return [];
  const house = i.house === 'gryffindor' || i.house === 'hufflepuff' || i.house === 'ravenclaw' || i.house === 'slytherin' ? i.house : null;
  // Um dia representativo que vale vários (avanços longos) usa as aulas da semana inteira, com repetição.
  const dn = dayNumber(d);
  const days = weight > 1 ? [0, 1, 2, 3, 4, 5, 6].map((k) => dn - weekdayOfDayNumber(dn) + k) : [dn];
  const out: string[] = [];
  for (const day of days) {
    for (const sid of npcClassSubjects(startYear, year, house, day, half)) {
      const slug = NPC_KNOWLEDGE_SLUG[sid];
      if (slug) out.push(slug);
    }
  }
  return weight > 1 ? out : [...new Set(out)];
}
import { ageAt, aliveAt, generatedIdentity, identityOf, loreRoster, type NpcIdentity } from './registry';
import { applyInteraction, attitude, categoriesOf, compatibility, EdgeIndex, weeklyDrift } from './relationships';
import { growInterest, romanceBlock } from './romance';
import { atSchool, belongsToHogwarts, hogwartsPhase, meetKey, placeFor, slotPlan } from './schedule';

const DAY = 1440;

export interface ProtagonistContext {
  id: string;
  name: string;
  atSchool: boolean;
  house: string | null;
  /** Ano de ingresso (para colegas de turma). */
  entryYear: number | null;
  age: number | null;
}

export interface SocialSyncInput {
  now: number;
  seed: string;
  self: ProtagonistContext;
  /** Linha temporal da campanha (vivos/mortos, conhecimento individual para ações autônomas). */
  history: HistoryState | null;
  historySelf: SelfContext | null;
  startAt: number;
}

export interface SocialSyncResult {
  state: SocialState;
  history: HistoryState | null;
  report: SocialReport | null;
  /** Acontecimentos novos que o protagonista testemunhou ou soube. */
  witnessed: SocialEvent[];
}

/* ---------------- Inicialização ---------------- */

export function defaultSocialConfig(): SocialState['config'] {
  return { ...DEFAULT_SOCIAL_CONFIG };
}

function newInstance(ident: NpcIdentity, at: number, generated: GeneratedNpc | null = null): NpcInstance {
  return {
    id: ident.id, generated, level: 'aggregate', relevance: 0, drift: {}, emotions: [], needs: initialNeeds(), goals: [], attrs: initialAttrUnits(ident, at), knowledge: [],
    memories: [], beliefs: [], secretsKnown: [], reputation: {}, last: null, hours: {}, pending: [], progressedUntil: at, lastProgressOp: '',
  };
}

function newGenerated(id: string, gen: GeneratedNpc, at: number): NpcInstance {
  const stub = { id, generated: gen } as NpcInstance;
  const ident = generatedIdentity(stub)!;
  return { ...newInstance(ident, at, gen), id };
}

/** Estado social inicial na data (sem inventar passado: só relações pré-existentes do cânone). */
export function initSocial(input: Pick<SocialSyncInput, 'now' | 'seed' | 'self' | 'history'>): SocialState {
  const at = input.now;
  const s: SocialState = {
    schemaVersion: SOCIAL_SCHEMA_VERSION, rulesVersion: NPC_RULES_VERSION, config: defaultSocialConfig(), selfId: input.self.id, initializedAt: at, evaluatedUntil: Math.floor(at / DAY) * DAY,
    backlog: false, npcs: {}, edges: [], events: [], rumors: [], promises: [], groups: {}, cohorts: {}, proposals: [], reports: [], historyActions: {}, processed: [], seq: 0,
  };
  const idx = new EdgeIndex(s);
  const d = dateOf(at);
  for (const seed of seedsAt(d.year, d.month)) {
    const a = identityOf(seed.from);
    const b = identityOf(seed.to);
    if (!a || !b || !aliveAt(a, at, input.history) || !aliveAt(b, at, input.history)) continue;
    const e = idx.ensure(seed.from, seed.to, at);
    if (!e) continue;
    e.dims = { ...seed.dims };
    e.tags = [...seed.tags];
    e.bond = Math.round(((seed.dims.affection ?? 0) + (seed.dims.trust ?? 0)) / 3);
  }
  syncCanonGroups(s, at, (id) => {
    const ident = identityOf(id);
    return !!ident && aliveAt(ident, at, input.history);
  });
  updateCohorts(s, at);
  assignLevels(s, at, input.self, input.history);
  return s;
}

/* ---------------- Relevância e níveis (§114–§116) ---------------- */

function relevanceOf(ident: NpcIdentity, s: SocialState, at: number, self: ProtagonistContext, idx: EdgeIndex | null): number {
  let r = ident.generated ? 22 : ident.derived ? 8 : ident.profile.detail === 'rich' ? 52 : ident.profile.detail === 'standard' ? 42 : 30;
  const known = idx?.get(self.id, ident.id) ?? idx?.get(ident.id, self.id);
  if (known && (known.dims.familiarity ?? 0) >= 15) r += 30;
  const inSchool = belongsToHogwarts(ident, at);
  if (self.atSchool && inSchool) {
    r += 8;
    if (ident.house && ident.house === self.house) r += 8;
    if (ident.entryYear !== null && ident.entryYear === self.entryYear) r += 10;
    if (ident.role === 'teacher' || ident.role === 'headmaster') r += 6;
  }
  if (!self.atSchool && inSchool && ident.role === 'student') r -= 10;
  if (s.config.npcDetailedSimulation === 'canon_only' && ident.generated) r = Math.min(r, NpcRules.sim.detailedAt - 1);
  return Math.max(0, Math.min(100, r));
}

/** Recalcula níveis: os mais relevantes ficam detalhados; mortos ficam inativos. */
export function assignLevels(s: SocialState, at: number, self: ProtagonistContext, history: HistoryState | null): void {
  const idx = new EdgeIndex(s);
  const ids = new Set<string>([...loreRoster(), ...Object.keys(s.npcs)]);
  const scored: Array<{ id: string; ident: NpcIdentity; rel: number }> = [];
  for (const id of ids) {
    if (id === self.id) continue;
    const inst = s.npcs[id];
    const ident = identityOf(id, inst);
    if (!ident) continue;
    if (!aliveAt(ident, at, history)) {
      if (inst) inst.level = 'inactive';
      continue;
    }
    const age = ageAt(ident, at);
    if (age !== null && age < 1) continue;
    scored.push({ id, ident, rel: relevanceOf(ident, s, at, self, idx) });
  }
  scored.sort((a, b) => b.rel - a.rel || a.id.localeCompare(b.id));
  const maxDetailed = s.config.npcDetailedSimulation === 'minimal' ? 10 : NpcRules.sim.maxDetailed;
  let det = 0;
  let mid = 0;
  for (const { id, ident, rel } of scored) {
    let level: NpcInstance['level'] = 'aggregate';
    if (rel >= NpcRules.sim.detailedAt && det < maxDetailed) {
      level = 'detailed';
      det++;
    } else if (rel >= NpcRules.sim.intermediateAt && mid < NpcRules.sim.maxIntermediate) {
      level = 'intermediate';
      mid++;
    }
    let inst = s.npcs[id];
    if (!inst && level === 'aggregate') continue;
    if (!inst) {
      inst = newInstance(ident, at);
      s.npcs[id] = inst;
    }
    inst.level = level;
    inst.relevance = rel;
  }
}

/* ---------------- População procedural (§117–§120) ---------------- */

function updateCohorts(s: SocialState, at: number): void {
  const d = dateOf(at);
  const startYear = d.month >= 9 ? d.year : d.year - 1;
  const keep = new Set<string>();
  for (const h of HOUSES)
    for (let y = startYear - 6; y <= startYear; y++) {
      const k = `${h}:${y}`;
      keep.add(k);
      if (!s.cohorts[k]) s.cohorts[k] = { count: COHORT_SIZE, mood: 0, cohesion: 40 };
    }
  for (const k of Object.keys(s.cohorts)) if (!keep.has(k)) delete s.cohorts[k];
}

/** Gera colegas de dormitório/turma do protagonista (pessoas não canônicas, nomes originais). */
export function ensureClassmates(s: SocialState, self: ProtagonistContext, at: number, seed: string): number {
  if (!self.atSchool || !self.house || self.entryYear === null) return 0;
  const existing = Object.values(s.npcs).filter((n) => n.generated?.house === self.house && n.generated.entryYear === self.entryYear);
  if (existing.length >= 3) return 0;
  let made = 0;
  for (let i = existing.length; i < 3; i++) {
    const r = (k: string) => hashRoll(seed, 'pop', self.house!, String(self.entryYear), String(i), k);
    const g = GIVEN_NAMES[Math.floor(r('given') * GIVEN_NAMES.length)]!;
    const f = FAMILY_NAMES[Math.floor(r('family') * FAMILY_NAMES.length)]!;
    const traits: Partial<Record<TraitId, number>> = {};
    for (const t of TRAIT_IDS) traits[t] = Math.round(30 + 40 * r(t));
    const interests = [...new Set([0, 1].map((j) => GENERATED_INTERESTS[Math.floor(r(`int${j}`) * GENERATED_INTERESTS.length)]!))];
    const gen: GeneratedNpc = {
      name: `${g} ${f}`, gender: r('gender') < 0.45 ? 'm' : r('gender') < 0.9 ? 'f' : 'x', house: self.house as GeneratedNpc['house'], birthYear: self.entryYear - 11, entryYear: self.entryYear,
      role: 'student', schedule: 'student', interests, traits,
    };
    const id = `gen.${self.house}-${self.entryYear}-${i}`;
    s.npcs[id] = newGenerated(id, gen, at);
    const cohort = s.cohorts[`${self.house}:${self.entryYear}`];
    if (cohort && cohort.count > 0) cohort.count--;
    made++;
  }
  return made;
}

/** População sintética para testes de desempenho (marcada como gerada; nunca canônica). */
export function syntheticPopulation(s: SocialState, n: number, at: number, seed: string): void {
  const d = dateOf(at);
  const startYear = d.month >= 9 ? d.year : d.year - 1;
  for (let i = 0; i < n; i++) {
    const r = (k: string) => hashRoll(seed, 'synthetic', String(i), k);
    const traits: Partial<Record<TraitId, number>> = {};
    for (const t of TRAIT_IDS) traits[t] = Math.round(25 + 50 * r(t));
    const entry = startYear - Math.floor(r('year') * 7);
    const id = `gen.syn-${i}`;
    const gen: GeneratedNpc = {
      name: `${GIVEN_NAMES[i % GIVEN_NAMES.length]} ${FAMILY_NAMES[Math.floor(i / GIVEN_NAMES.length) % FAMILY_NAMES.length]}`, gender: i % 2 ? 'm' : 'f', house: HOUSES[i % 4]!,
      birthYear: entry - 11, entryYear: entry, role: 'student', schedule: 'student', interests: [GENERATED_INTERESTS[i % GENERATED_INTERESTS.length]!], traits,
    };
    s.npcs[id] = newGenerated(id, gen, at);
  }
}

/* ---------------- Trabalho de uma sincronização ---------------- */

interface Work {
  s: SocialState;
  idx: EdgeIndex;
  seed: string;
  self: ProtagonistContext;
  history: HistoryState | null;
  historySelf: SelfContext | null;
  idents: Map<string, NpcIdentity | null>;
  traits: Map<string, { day: number; t: TraitVector }>;
  witnessed: SocialEvent[];
  decisions: number;
  eventsAdded: number;
  notes: string[];
  /** Onde cada pessoa está (chave de encontro) no dia corrente, por período. */
  where: Map<string, string>;
}

function ident(w: Work, id: string): NpcIdentity | null {
  if (!w.idents.has(id)) w.idents.set(id, identityOf(id, w.s.npcs[id]));
  return w.idents.get(id)!;
}

function traitsOf(w: Work, id: string, at: number): TraitVector | null {
  const day = Math.floor(at / DAY);
  const hit = w.traits.get(id);
  if (hit && hit.day === day) return hit.t;
  const i = ident(w, id);
  if (!i) return null;
  const t = effectiveTraits(i, w.s.npcs[id] ?? null, at);
  w.traits.set(id, { day, t });
  return t;
}

function addEvent(w: Work, ev: Omit<SocialEvent, 'id'>): SocialEvent {
  const e: SocialEvent = { ...ev, id: `sev-${++w.s.seq}`, text: ev.text.slice(0, 400) };
  w.s.events.push(e);
  w.eventsAdded++;
  if (e.knownBySelf) w.witnessed.push(e);
  if (w.s.events.length > NpcRules.sim.maxEvents) {
    const i = w.s.events.findIndex((x) => x.importance < 60);
    w.s.events.splice(i >= 0 ? i : 0, 1);
  }
  return e;
}

const nameOf = (w: Work, id: string) => (id === w.self.id ? w.self.name : (ident(w, id)?.name ?? id));

/** Interação entre dois NPCs (ambas as direções), com marcos de categoria registrados. */
function interact(w: Work, a: string, b: string, kind: InteractionKind, at: number, weight: number, significant = false): void {
  const ta = traitsOf(w, a, at);
  const tb = traitsOf(w, b, at);
  if (!ta || !tb) return;
  const ia = ident(w, a)!;
  const ib = ident(w, b)!;
  const compat = compatibility(ta, tb, ia.profile.interests, ib.profile.interests);
  const ab = w.idx.ensure(a, b, at);
  const ba = w.idx.ensure(b, a, at);
  if (!ab || !ba) return;
  const before = [categoriesOf(ab)[0], categoriesOf(ba)[0]];
  // Assimetria (§47): quem provoca, ajuda ou ensina percebe a cena diferente de quem recebe.
  const initiator: InteractionKind = kind === 'tease' ? 'chat' : kind === 'help' ? 'chat' : kind === 'teach' ? 'work' : kind;
  applyInteraction(ab, { kind: initiator, at, perceiver: ta, compat, weight: kind === 'tease' ? weight * 0.3 : weight, significant });
  applyInteraction(ba, { kind, at, perceiver: tb, compat, weight, significant });
  if (!w.s.config.npcRelationshipAsymmetry) ba.dims = { ...ab.dims };
  const after = [categoriesOf(ab)[0], categoriesOf(ba)[0]];
  for (const [k, from, to] of [[0, a, b], [1, b, a]] as const) {
    if (before[k] === after[k]) continue;
    const cat = after[k];
    const milestone = cat === 'friend' || cat === 'close-friend' || cat === 'best-friend' || cat === 'rival' || cat === 'adversary' || cat === 'enemy';
    if (!milestone) continue;
    const label = { friend: 'passou a considerar', 'close-friend': 'ficou muito próximo de', 'best-friend': 'passou a ver como melhor amigo', rival: 'passou a ver como rival', adversary: 'passou a se opor a', enemy: 'passou a detestar' }[cat as 'friend'];
    const involvesSelf = from === w.self.id || to === w.self.id;
    const visible = involvesSelf || (w.self.atSchool && belongsToHogwarts(ident(w, from)!, at) && (cat === 'enemy' || cat === 'best-friend'));
    addEvent(w, {
      at, kind: cat === 'friend' || cat === 'close-friend' || cat === 'best-friend' ? 'friendship' : cat === 'rival' ? 'rivalry' : 'conflict', actors: [from, to],
      text: `${nameOf(w, from)} ${label} ${nameOf(w, to)}${cat === 'friend' ? ' um amigo' : ''}.`, visibility: 'private', importance: cat === 'friend' || cat === 'rival' ? 45 : 65, knownBySelf: visible,
    });
    const inst = w.s.npcs[from];
    if (inst && w.s.config.npcMemoryEnabled) remember(inst, { id: `mem-${++w.s.seq}`, at, kind: cat.includes('friend') ? 'milestone' : 'conflict', about: [to], text: `${label} ${nameOf(w, to)}`, importance: 60, valence: cat.includes('friend') ? 50 : -50 });
    if (inst && w.s.config.npcEmotionsEnabled) feel(inst, cat.includes('friend') ? 'joy' : 'irritation', cat.includes('friend') ? 45 : 40, at, `relação com ${nameOf(w, to)}`);
  }
}

/** Escolhe o tipo de interação pela situação e pelas relações (nunca roteiro). */
function interactionKind(w: Work, a: string, b: string, base: string | null, at: number, roll: number): InteractionKind {
  const ab = w.idx.get(a, b);
  const ta = traitsOf(w, a, at)!;
  const rivalry = ab?.dims.rivalry ?? 0;
  const resentment = ab?.dims.resentment ?? 0;
  if (resentment > 35 && roll < 0.25 + (100 - ta['self-control']) / 400) return roll < 0.12 ? 'argue' : 'tease';
  if (rivalry > 30 && roll < 0.3) return 'compete';
  if ((ab?.dims.affection ?? 0) > 50 && (ab?.dims.trust ?? 0) > 40 && roll > 0.85) return 'deep-talk';
  if (ta.humor > 65 && roll > 0.7) return 'joke';
  if (ta.generosity > 65 && roll > 0.8) return 'help';
  if (base && (['chat', 'study-together', 'play', 'joke', 'help', 'compete', 'work', 'teach'] as string[]).includes(base)) return base as InteractionKind;
  return 'chat';
}

/* ---------------- Passo diário (detalhados) ---------------- */

function dailyStep(w: Work, day: number, weight: number): void {
  const s = w.s;
  const detailed = Object.values(s.npcs).filter((n) => n.level === 'detailed');
  const dayStart = day * DAY;
  const exams = hogwartsPhase(dayStart) === 'exams';
  for (const inst of detailed) {
    const id = ident(w, inst.id);
    if (!id) continue;
    const t = traitsOf(w, inst.id, dayStart)!;
    growNeeds(inst, t, weight);
    if (s.config.npcEmotionsEnabled) decayEmotions(inst, dayStart);
  }
  for (const slot of SLOT_IDS) {
    const at = dayStart + SLOT_HOUR[slot] * 60;
    const groups = new Map<string, Array<{ id: string; interaction: string | null }>>();
    for (const inst of detailed) {
      const i = ident(w, inst.id);
      if (!i) continue;
      const inSchool = atSchool(i, at);
      const plan = slotPlan(i, at, slot);
      const age = ageAt(i, at);
      if (plan.fixed) {
        const def = plan.fixed.activity === CLASS_ACTIVITY.id ? CLASS_ACTIVITY : NPC_ACTIVITY_BY_ID.get(plan.fixed.activity);
        if (def) {
          const lessons = def.id === CLASS_ACTIVITY.id ? npcLessonSubjects(i, at, slot === 'morning' ? 0 : 1, weight) : [];
          const subjects = def.id === CLASS_ACTIVITY.id ? (lessons.length ? lessons : [CLASS_SUBJECTS[(day + SLOT_IDS.indexOf(slot)) % CLASS_SUBJECTS.length]!]) : [def.subject ?? null];
          if (s.config.npcIndependentProgression) for (const subject of subjects) queueTraining(inst, def.id, subject, (plan.fixed.hours * weight) / subjects.length);
          satisfyNeeds(inst, def.needs, plan.fixed.hours);
          const key = def.id === CLASS_ACTIVITY.id && i.entryYear !== null ? `hw:class:${i.entryYear}:${slot}` : meetKey(i, inSchool, placeFor(def.place, inSchool));
          if (def.social !== 'solo') (groups.get(key) ?? groups.set(key, []).get(key)!).push({ id: inst.id, interaction: def.interaction });
          inst.last = { activity: def.id, place: placeFor(def.place, inSchool), at, with: [] };
        }
      }
      if (plan.free <= 0 || !s.config.npcRoutineSimulation) continue;
      const placeAffinity = affinityByPlace(w, inst.id, at);
      const dec = decide(i, inst, traitsOf(w, inst.id, at)!, { now: at, slotKey: `${day}:${slot}`, age, atSchool: inSchool, exams, placeAffinity, mood: moodOf(inst, at), seed: w.seed });
      if (!dec) continue;
      w.decisions++;
      const a = dec.chosen.activity;
      const hours = plan.free;
      if (s.config.npcIndependentProgression) queueTraining(inst, a.id, a.subject ?? specialtySubject(i, a.id), hours * weight);
      satisfyNeeds(inst, a.needs, hours);
      if (s.config.npcIndependentGoals) progressGoals(inst, a.id, hours * weight);
      const place = placeFor(a.place, inSchool);
      inst.last = { activity: a.id, place, at, with: [], why: dec.reason.slice(0, 240) };
      if (a.social !== 'solo') {
        const key = meetKey(i, inSchool, place);
        (groups.get(key) ?? groups.set(key, []).get(key)!).push({ id: inst.id, interaction: a.interaction });
      }
    }
    if (!s.config.npcIndependentRelationships) continue;
    // Encontros: até `pairsPerPlace` pares por lugar e período, preferindo quem já se conhece.
    for (const [key, people] of groups) {
      if (people.length < 2) continue;
      const pairs: Array<[number, number, number]> = [];
      for (let x = 0; x < people.length; x++)
        for (let y = x + 1; y < people.length; y++) {
          const known = (w.idx.get(people[x]!.id, people[y]!.id)?.dims.familiarity ?? 0) / 100;
          pairs.push([x, y, hashRoll(w.seed, 'pair', key, String(day), slot, people[x]!.id, people[y]!.id) - known * 0.5]);
        }
      pairs.sort((p, q) => p[2] - q[2]);
      for (const [x, y] of pairs.slice(0, NpcRules.sim.pairsPerPlace)) {
        const A = people[x]!;
        const B = people[y]!;
        const roll = hashRoll(w.seed, 'kind', String(day), slot, A.id, B.id);
        const kind = interactionKind(w, A.id, B.id, A.interaction, at, roll);
        interact(w, A.id, B.id, kind, at, weight, kind === 'argue' && roll < 0.05);
        const ia = s.npcs[A.id];
        const ib = s.npcs[B.id];
        if (ia?.last) ia.last.with = [...ia.last.with, B.id].slice(0, 4);
        if (ib?.last) ib.last.with = [...ib.last.with, A.id].slice(0, 4);
        if (ia) satisfyNeeds(ia, { company: -15 }, 1);
        if (ib) satisfyNeeds(ib, { company: -15 }, 1);
      }
    }
  }
  historyActions(w, dayStart + 20 * 60);
  if (s.config.npcRumorPropagation && s.rumors.some((r) => r.active)) {
    spreadRumors(s, {
      seed: w.seed, day, now: dayStart + 21 * 60, edgesFrom: (id) => w.idx.from(id), traitsOf: (id) => (s.npcs[id] ? traitsOf(w, id, dayStart) : null),
      reachable: (a, b) => {
        const ia = ident(w, a);
        const ib = ident(w, b);
        return !!ia && !!ib && atSchool(ia, dayStart) === atSchool(ib, dayStart);
      },
      onLearn: (holder, r, level, from) => {
        const inst = s.npcs[holder];
        if (inst && s.config.npcIndividualKnowledge) believe(inst, `rumor:${r.id}`, level, dayStart, 'boato', from);
        if (holder === w.self.id || r.about.includes(w.self.id)) addEvent(w, { at: dayStart + 21 * 60, kind: 'rumor', actors: [from, holder], text: `Um boato chegou até ${nameOf(w, holder)}: ${r.text}`, visibility: 'private', importance: 40, knownBySelf: holder === w.self.id });
      },
    });
  }
}

function specialtySubject(i: NpcIdentity, activityId: string): string | null {
  const sp = i.profile.specialties.filter((x) => x.activity === activityId);
  if (!sp.length) return NPC_ACTIVITY_BY_ID.get(activityId)?.subject ?? null;
  return sp.sort((a, b) => b.weight - a.weight)[0]!.subject;
}

/** Atração social de cada lugar: relações com quem esteve lá recentemente. */
function affinityByPlace(w: Work, id: string, at: number): Record<string, number> {
  const out: Record<string, number> = {};
  for (const e of w.idx.from(id)) {
    const other = w.s.npcs[e.to];
    if (!other?.last || at - other.last.at > 3 * DAY) continue;
    const v = Math.max(0, attitude(e)) / 100;
    out[other.last.place] = Math.max(out[other.last.place] ?? 0, v);
  }
  return out;
}

/* ---------------- Ações históricas autônomas (§109–§111) ---------------- */

function historyActions(w: Work, at: number): void {
  if (!w.history || !w.historySelf || !w.s.config.npcAutonomyEnabled) return;
  for (const def of NPC_HISTORY_ACTIONS) {
    if (w.s.historyActions[def.id] !== undefined) continue;
    const inst = w.s.npcs[def.actor];
    if (!inst || (inst.level !== 'detailed' && inst.level !== 'intermediate')) continue;
    const from = minuteOfDate({ year: def.window.from[0], month: def.window.from[1], day: def.window.from[2] });
    const to = minuteOfDate({ year: def.window.to[0], month: def.window.to[1], day: def.window.to[2] });
    if (at < from || at > to) continue;
    const i = ident(w, def.actor);
    if (!i || !aliveAt(i, at, w.history)) continue;
    if (def.atSchool && !atSchool(i, at)) continue;
    const b = beliefOf({ h: w.history, self: w.historySelf }, def.actor, def.knows.key);
    if (!b || HistoryRules.beliefRank[b] < HistoryRules.beliefRank[def.knows.min]) continue;
    const t = traitsOf(w, def.actor, at)!;
    let sum = 0;
    let wt = 0;
    for (const [k, v] of Object.entries(def.motive.traits)) {
      sum += t[k as TraitId] * (v ?? 0);
      wt += v ?? 0;
    }
    for (const [k, v] of Object.entries(def.motive.values)) {
      sum += (i.profile.values[k as ValueId] ?? 50) * (v ?? 0);
      wt += v ?? 0;
    }
    const motive = wt ? sum / wt : 0;
    if (motive < def.motive.min) continue;
    if (def.trusts) {
      const e = w.idx.get(def.actor, def.trusts.who);
      if ((e?.dims.trust ?? 0) < def.trusts.min) continue;
    }
    // Teste com os atributos do próprio NPC (estimativas + progressão), nunca resultado garantido.
    const ch = transientCharacter(i, inst, at, w.seed);
    const chance = checkChance(ch, { profile: def.check.profile, label: def.label, difficulty: def.check.difficulty, modifiers: [], risky: false }).chance;
    const roll = hashRoll(w.seed, 'npc-action', def.id);
    const result = roll < chance ? 'success' : 'failure';
    const r = executeHistoryCommand(w.history, { type: 'npc-action', operationId: `npcact:${def.id}`, at, actionId: def.id, result }, { self: w.historySelf, seed: w.seed, startAt: w.history.initializedAt }, 'engine');
    w.s.historyActions[def.id] = at;
    if (!r.ok) continue;
    w.history = r.state;
    const branch = result === 'success' ? def.success : def.failure;
    addEvent(w, { at, kind: 'history', actors: [def.actor], text: branch.text, visibility: 'private', importance: 70, knownBySelf: false });
    if (w.s.config.npcMemoryEnabled) remember(inst, { id: `mem-${++w.s.seq}`, at, kind: 'event', about: [], text: def.label, importance: 75, valence: result === 'success' ? 30 : -30 });
    if (w.s.config.npcEmotionsEnabled) feel(inst, result === 'success' ? 'relief' : 'frustration', 55, at, def.label);
    w.notes.push(`${i.name} agiu por conta própria: ${def.label.toLowerCase()} (${result === 'success' ? 'deu certo' : 'não deu certo'}).`);
  }
}

/* ---------------- Passo semanal ---------------- */

function weeklyStep(w: Work, at: number, weeks: number, applyProgression: boolean, intermediateBatch: boolean): void {
  const s = w.s;
  const all = Object.values(s.npcs).filter((n) => n.level === 'detailed' || n.level === 'intermediate');
  const atSchoolCache = new Map<string, boolean>();
  for (const inst of all) {
    const i = ident(w, inst.id);
    if (!i) continue;
    atSchoolCache.set(inst.id, atSchool(i, at));
    const t = traitsOf(w, inst.id, at)!;
    if (s.config.npcIndependentGoals) {
      for (const ch of refreshGoals(i, inst, t, { now: at, age: ageAt(i, at), atSchool: atSchoolCache.get(inst.id)! })) {
        if (ch.to !== 'completed' && ch.to !== 'failed') continue;
        const g = GOAL_BY_ID.get(ch.goalId);
        if (!g) continue;
        const knows = (w.idx.get(w.self.id, inst.id)?.dims.familiarity ?? 0) >= 15;
        const visible = g.visibility === 'public' && w.self.atSchool && atSchoolCache.get(inst.id)! && knows;
        // Concluir = investir o esforço planejado; resultados (notas, vagas no time) são de etapas futuras.
        addEvent(w, { at, kind: 'goal', actors: [inst.id], text: `${i.name} ${ch.to === 'completed' ? 'cumpriu a meta de esforço' : 'não alcançou a meta de esforço'}: ${g.label.toLowerCase()}.`, visibility: g.visibility === 'public' ? 'public' : 'private', importance: 55, knownBySelf: visible });
        if (s.config.npcEmotionsEnabled) feel(inst, ch.to === 'completed' ? 'pride' : 'frustration', 60, at, g.label);
        if (s.config.npcMemoryEnabled) remember(inst, { id: `mem-${++s.seq}`, at, kind: 'milestone', about: [], text: g.label, importance: 65, valence: ch.to === 'completed' ? 60 : -40 });
      }
    }
    if (inst.level === 'intermediate' && intermediateBatch && s.config.npcRoutineSimulation) {
      // Uma decisão representativa para as horas livres da semana (~20 h).
      const dec = decide(i, inst, t, { now: at, slotKey: `w${Math.floor(at / (7 * DAY))}`, age: ageAt(i, at), atSchool: atSchoolCache.get(inst.id)!, exams: hogwartsPhase(at) === 'exams', placeAffinity: {}, mood: moodOf(inst, at), seed: w.seed });
      if (dec) {
        w.decisions++;
        const hours = 20 * weeks;
        if (s.config.npcIndependentProgression) queueTraining(inst, dec.chosen.activity.id, dec.chosen.activity.subject ?? specialtySubject(i, dec.chosen.activity.id), hours);
        if (s.config.npcIndependentGoals) progressGoals(inst, dec.chosen.activity.id, hours);
        inst.last = { activity: dec.chosen.activity.id, place: placeFor(dec.chosen.activity.place, atSchoolCache.get(inst.id)!), at, with: [], why: dec.reason.slice(0, 240) };
        // Etapa 10: as ~14 h semanais de aula dividem-se entre todas as disciplinas obrigatórias (antes, o passo
        // semanal caía sempre no mesmo assunto da rotação diária).
        if (i.role === 'student' && atSchoolCache.get(inst.id) && s.config.npcIndependentProgression) {
          // Mesmas horas de aula do aluno detalhado (3 h de manhã + 2 h à tarde, 5 dias), nas aulas reais da semana.
          for (const [half, h] of [[0, 15], [1, 10]] as const) {
            const week = npcLessonSubjects(i, at, half, 5);
            const list = week.length ? week : CLASS_SUBJECTS;
            for (const subj of list) queueTraining(inst, CLASS_ACTIVITY.id, subj, (h * weeks) / list.length);
          }
        }
      }
      growNeeds(inst, t, 7 * weeks);
      if (s.config.npcEmotionsEnabled) decayEmotions(inst, at);
    }
  }
  // Interações dos intermediários: poucas, com quem já se conhece e está no mesmo "mundo".
  if (intermediateBatch && s.config.npcIndependentRelationships) {
    const mids = all.filter((n) => n.level === 'intermediate');
    for (const inst of mids) {
      const edges = w.idx.from(inst.id).filter((e) => s.npcs[e.to] && s.npcs[e.to]!.level !== 'inactive' && atSchoolCache.get(e.to) === atSchoolCache.get(inst.id));
      let partner = edges.length ? edges[Math.floor(hashRoll(w.seed, 'mid', inst.id, String(at)) * edges.length)]!.to : null;
      if (!partner && atSchoolCache.get(inst.id)) {
        // Colegas de casa e ano se conhecem pela convivência.
        const i = ident(w, inst.id);
        const mates = all.filter((o) => o.id !== inst.id && atSchoolCache.get(o.id) && ident(w, o.id)?.house === i?.house && ident(w, o.id)?.entryYear === i?.entryYear);
        partner = mates.length ? mates[Math.floor(hashRoll(w.seed, 'mate', inst.id, String(at)) * mates.length)]!.id : null;
      }
      if (!partner) continue;
      const kind = interactionKind(w, inst.id, partner, NPC_ACTIVITY_BY_ID.get(inst.last?.activity ?? '')?.interaction ?? 'chat', at, hashRoll(w.seed, 'midk', inst.id, String(at)));
      interact(w, inst.id, partner, kind, at, Math.min(3, weeks * 2));
    }
  }
  // Relações: consolidação, esfriamento, interesse romântico (sempre com as regras de idade).
  for (const e of s.edges) {
    for (let k = 0; k < weeks; k++) weeklyDrift(e, at);
    if (!s.config.romanceEnabled || !s.npcs[e.from]) continue;
    if ((e.dims.affinity ?? 0) < NpcRules.romance.interest.affinity) continue;
    const a = ident(w, e.from);
    const b = e.to === w.self.id ? null : ident(w, e.to);
    const bAge = e.to === w.self.id ? w.self.age : b ? ageAt(b, at) : null;
    const back = w.idx.get(e.to, e.from);
    if (!a) continue;
    const block = romanceBlock(
      { age: ageAt(a, at), role: a.role, availability: a.profile.romance },
      { age: bAge, role: b?.role ?? 'student', availability: b?.profile.romance ?? 'open' },
      e.tags, back?.tags ?? [], s.config.romanceEnabled,
    );
    if (block) continue;
    const ta = traitsOf(w, e.from, at)!;
    const tb = b ? traitsOf(w, e.to, at) : null;
    const compat = tb ? compatibility(ta, tb, a.profile.interests, b!.profile.interests) : 0.5;
    const grew = growInterest(e, compat, hashRoll(w.seed, 'crush', e.from, e.to, String(Math.floor(at / (7 * DAY)))), a.profile.romance);
    if (grew > 0 && (e.dims.romance ?? 0) >= 40 && (e.dims.romance ?? 0) - grew < 40) {
      const inst = s.npcs[e.from]!;
      if (s.config.npcEmotionsEnabled) feel(inst, 'hope', 35, at, `sentimentos por ${nameOf(w, e.to)}`);
      addEvent(w, { at, kind: 'romance', actors: [e.from, e.to], text: `${a.name} começou a sentir algo a mais por ${nameOf(w, e.to)} — e não contou a ninguém.`, visibility: 'secret', importance: 50, knownBySelf: false });
    }
  }
  // Grupos e mentoria.
  syncCanonGroups(s, at, (id) => {
    const i = ident(w, id);
    return !!i && aliveAt(i, at, w.history);
  });
  for (const n of weeklyGroups(s, w.idx, at, (id, acts) => acts.reduce((acc, a) => acc + (s.npcs[id]?.hours[a] ?? 0), 0) / Math.max(1, (at - (s.npcs[id]?.progressedUntil ?? at)) / (7 * DAY) + 1))) {
    addEvent(w, { at, kind: 'group', actors: [], text: n, visibility: 'public', importance: 40, knownBySelf: w.self.atSchool });
  }
  const g = maybeFormGroup(
    s, w.idx, all.filter((n) => atSchoolCache.get(n.id)).map((n) => ({ id: n.id, goals: n.goals.filter((x) => x.status === 'active').map((x) => x.id) })), at,
    (k) => hashRoll(w.seed, 'group', k, String(Math.floor(at / (7 * DAY)))),
  );
  if (g) addEvent(w, { at, kind: 'group', actors: g.members.map((m) => m.id).slice(0, 6), text: `Formou-se um grupo novo: ${g.name.toLowerCase()} (${g.purpose.toLowerCase()}).`, visibility: 'public', importance: 45, knownBySelf: w.self.atSchool });
  for (const inst of all) {
    const i = ident(w, inst.id);
    if (!i || (i.role !== 'teacher' && i.role !== 'headmaster')) continue;
    for (const e of w.idx.from(inst.id)) {
      const other = s.npcs[e.to];
      if (!other || ident(w, e.to)?.role !== 'student') continue;
      if (maybeMentor(w.idx, inst.id, e.to, at)) addEvent(w, { at, kind: 'mentorship', actors: [inst.id, e.to], text: `${i.name} passou a orientar ${nameOf(w, e.to)} de perto.`, visibility: 'public', importance: 55, knownBySelf: w.self.atSchool });
    }
  }
  // Progressão: o tempo livre acumulado vira treino pelo motor da etapa 3.
  if (applyProgression && s.config.npcIndependentProgression) {
    let budget = NpcRules.sim.maxDetailed + 120;
    for (const inst of all) {
      if (!inst.pending.length || budget-- <= 0) continue;
      const i = ident(w, inst.id);
      if (!i) continue;
      const span = Math.max(1, Math.round((at - inst.progressedUntil) / (7 * DAY)));
      const out = applyProgress(i, inst, at, Math.min(52, span), `soc:${inst.id}:${at}`, w.seed);
      let lastProgress: SocialEvent | undefined;
      for (let k = s.events.length - 1; k >= 0 && !lastProgress; k--) if (s.events[k]!.kind === 'progress' && s.events[k]!.actors[0] === inst.id) lastProgress = s.events[k];
      if (out.raised.length && inst.level === 'detailed' && (!lastProgress || at - lastProgress.at >= 28 * DAY)) {
        const names = out.raised.slice(0, 3).map((a) => ATTRIBUTE_INFO[a]?.label ?? a).join(', ');
        addEvent(w, { at, kind: 'progress', actors: [inst.id], text: `${i.name} melhorou com a prática (${names}).`, visibility: 'private', importance: 25, knownBySelf: false });
      }
    }
  }
  if (Math.floor(at / (30 * DAY)) !== Math.floor((at - 7 * weeks * DAY) / (30 * DAY))) for (const inst of all) fadeMemories(inst, 1);
  updateCohorts(s, at);
}

/* ---------------- Sincronização ---------------- */

export function syncSocial(state: SocialState, input: SocialSyncInput): SocialSyncResult {
  const day0 = Math.floor(state.evaluatedUntil / DAY);
  const target = Math.floor(input.now / DAY);
  if (target <= day0 && !state.backlog) return { state, history: input.history, report: null, witnessed: [] };
  const s: SocialState = structuredClone(state);
  const w: Work = {
    s, idx: new EdgeIndex(s), seed: input.seed, self: input.self, history: input.history, historySelf: input.historySelf, idents: new Map(), traits: new Map(), witnessed: [],
    decisions: 0, eventsAdded: 0, notes: [], where: new Map(),
  };
  if (!s.config.npcAutonomyEnabled) {
    s.evaluatedUntil = target * DAY;
    s.backlog = false;
    return { state: s, history: w.history, report: null, witnessed: [] };
  }
  const total = target - day0;
  const days = Math.min(total, NpcRules.sim.maxDaysPerSync);
  s.backlog = total > days;
  const forceDaily = s.config.npcSimulationResolution === 'detailed' && days <= 90;
  const daily = forceDaily || (s.config.npcSimulationResolution !== 'light' && days <= NpcRules.sim.dailyUpToDays);
  const firstAt = (day0 + 1) * DAY;
  if (ensureClassmates(s, input.self, firstAt, input.seed)) w.idx = new EdgeIndex(s);
  assignLevels(s, firstAt, input.self, w.history);
  if (daily) {
    for (let d = day0; d < day0 + days; d++) {
      dailyStep(w, d, 1);
      const endOfWeek = weekdayOf(d * DAY) === 0 || d === day0 + days - 1;
      if (endOfWeek) weeklyStep(w, (d + 1) * DAY - 60, 1, true, true);
    }
  } else {
    let weekCount = 0;
    for (let d = day0; d < day0 + days; d += 7) {
      const span = Math.min(7, day0 + days - d);
      const weekdayRep = d + Math.min(span - 1, 2);
      // Dias representativos: um dia útil (vale 5) e um de fim de semana (vale 2), sempre sob o teto semanal.
      dailyStep(w, weekdayRep, span >= 5 ? 5 : span);
      if (span >= 6) dailyStep(w, d + 5, 2);
      weekCount++;
      const last = d + 7 >= day0 + days;
      // Progressão aplicada a cada 4 semanas (repetição exata pela curva do motor) e no fim.
      weeklyStep(w, (d + span) * DAY - 60, 1, weekCount % 4 === 0 || last, true);
      if (weekCount % 4 === 0) assignLevels(s, (d + span) * DAY, input.self, w.history);
    }
  }
  s.evaluatedUntil = (day0 + days) * DAY;
  const report: SocialReport = {
    from: day0 * DAY, to: s.evaluatedUntil, days, mode: daily ? 'daily' : 'weekly',
    detailed: Object.values(s.npcs).filter((n) => n.level === 'detailed').length,
    intermediate: Object.values(s.npcs).filter((n) => n.level === 'intermediate').length,
    aggregate: Object.values(s.cohorts).reduce((a, c) => a + c.count, 0),
    events: w.eventsAdded, decisions: w.decisions, notes: w.notes.slice(0, 10).map((n) => n.slice(0, 200)),
  };
  s.reports = [...s.reports, report].slice(-NpcRules.sim.maxReports);
  // Propostas antigas expiram (são oportunidades, não obrigações).
  s.proposals = s.proposals.filter((p) => !p.resolved && p.expiresAt > s.evaluatedUntil);
  makeProposals(w, s.evaluatedUntil);
  return { state: s, history: w.history, report, witnessed: w.witnessed };
}

/* ---------------- Iniciativa dos NPCs (§37, §97) ---------------- */

/** NPCs que gostam do protagonista (ou precisam de ajuda) tomam a iniciativa — no máximo uma por vez. */
function makeProposals(w: Work, at: number): void {
  const s = w.s;
  if (!w.self.atSchool || s.proposals.length >= 2) return;
  const lastAt = s.proposals.reduce((m, p) => Math.max(m, p.at), 0);
  if (at - lastAt < 2 * DAY) return;
  const candidates = w.idx
    .from(w.self.id)
    .map((e) => ({ e, back: w.idx.get(e.to, w.self.id), inst: s.npcs[e.to] }))
    .filter((x) => x.inst && x.back && (x.inst.level === 'detailed' || x.inst.level === 'intermediate'))
    .filter((x) => {
      const i = ident(w, x.inst!.id);
      return !!i && atSchool(i, at);
    })
    .sort((a, b) => attitude(b.back) - attitude(a.back));
  for (const { back, inst } of candidates) {
    if (!back || !inst) continue;
    const att = attitude(back);
    const roll = hashRoll(w.seed, 'proposal', inst.id, String(Math.floor(at / DAY)));
    const i = ident(w, inst.id)!;
    let kind: (typeof s.proposals)[number]['kind'] | null = null;
    let text = '';
    const activeGoal = inst.goals.find((g) => g.status === 'active');
    if (att >= 25 && roll < 0.5) {
      const goal = activeGoal ? GOAL_BY_ID.get(activeGoal.id) : null;
      const act = goal?.strategies[0] ? NPC_ACTIVITY_BY_ID.get(goal.strategies[0]) : null;
      kind = 'invite';
      text = `${i.name} pergunta se você quer ${act ? act.label : 'passar um tempo junto'}.`;
    } else if (att >= 15 && (inst.needs.achievement ?? 0) > 60 && roll < 0.7) {
      kind = 'ask-help';
      text = `${i.name} parece empacado com algo e pede uma mãozinha.`;
    } else if ((back.dims.resentment ?? 0) >= 35 && roll < 0.4) {
      kind = 'conflict';
      text = `${i.name} vem tirar satisfação: ainda não engoliu o que aconteceu entre vocês.`;
    }
    if (!kind) continue;
    s.proposals.push({ id: `prop-${++s.seq}`, at, kind, npcId: inst.id, text: text.slice(0, 400), expiresAt: at + 3 * DAY, resolved: false });
    return;
  }
}

/** Grupos canônicos visíveis (para validação e testes). */
export const CANON_GROUP_IDS = CANON_GROUPS.map((g) => g.id);
