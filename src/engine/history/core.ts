/**
 * Motor da linha temporal (etapa 8): inicialização, efeitos, resolução de acontecimentos,
 * propagação (efeito borboleta) e sincronização com o relógio da etapa 4. Puro e determinístico.
 *
 * - Nunca há segundo relógio: a história é avaliada até `now` (o minuto do mundo da campanha).
 * - Orientado a acontecimentos (§72): só se olha o que vence até `now` e o que uma mudança afetou
 *   (fila de reavaliação pelos índices); nunca a história inteira a cada minuto.
 * - Sem destino obrigatório (§20): o desfecho original só acontece com as condições satisfeitas;
 *   nada é recriado, ressuscitado ou reagendado para "voltar ao cânone".
 * - Sorteios por hash da semente da campanha + id (mesmo estado + mesmas decisões = mesmo resultado).
 * - Limites (§75): passos por sincronização e cascata por instante; o excedente fica na fila
 *   (`backlog`) e continua na próxima sincronização — nada é descartado.
 */
import { HistoryRules } from '@/data/rules/historyRules';
import { ARTIFACT_INSTANCES, BASE_FACTS, GOALS, META_KNOWLEDGE_KEYS, TRACKED_PEOPLE } from '@/data/history/world';
import { HISTORY_EVENTS, HISTORY_LIBRARY_VERSION, WORLD_CUP_TEAMS } from '@/data/history/events';
import { INITIAL_ALTERATIONS } from '@/data/history/interventions';
import { addYearsToDate, dateOf, minuteOfDate } from '@/engine/time/calendar';
import type { ConsequenceDef, Effect, HistoricalEventDefinition, OutcomeDef, Scale } from '@/types/history';
import { FINAL_STATUSES, NOT_HAPPENED, SCALES } from '@/types/history';
import { HISTORY_SCHEMA_VERSION, type Divergence, type HistoryConfig, type HistoryRecord, type HistoryState, type NewsItem } from '@/services/validation/historySchemas';
import { evaluate, isAlive, resolveHolder, type EvalWorld, type SelfContext } from './conditions';
import { ARTIFACT_BY_ID, EVENT_BY_ID, causalDepth, dependentsOf, effectKey, hEarliest, personName, personRef, windowEnd, windowStart } from './registry';

/* ---------------- Utilidades determinísticas ---------------- */

/** Hash estável → [0, 1). */
export function hashRoll(...parts: string[]): number {
  let h1 = 0xdeadbeef ^ 0x9e37;
  let h2 = 0x41c6ce57;
  const s = parts.join('|');
  for (let i = 0; i < s.length; i++) {
    const c = s.charCodeAt(i);
    h1 = Math.imul(h1 ^ c, 2654435761);
    h2 = Math.imul(h2 ^ c, 1597334677);
  }
  h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
  h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
  const n = 4294967296 * (2097151 & h2) + (h1 >>> 0);
  return n / 9007199254740992;
}

const scaleIdx = (s: Scale) => SCALES.indexOf(s);

export interface HistoryInput {
  now: number;
  seed: string;
  startAt: number;
  self: SelfContext;
  /** Configuração inicial (derivada das regras da campanha). */
  config: HistoryConfig;
}

/** Saída de uma sincronização (para memória, narrador e relatórios). */
export interface SyncReport {
  steps: number;
  resolved: string[];
  delivered: NewsItem[];
  records: HistoryRecord[];
  backlog: boolean;
}

/** Contexto mutável de trabalho (cópia local; a entrada nunca é alterada). */
interface Work {
  h: HistoryState;
  self: SelfContext;
  seed: string;
  report: SyncReport;
  /** Instante do passo atual (relógio interno da avaliação, nunca um segundo relógio do mundo). */
  clock: number;
}

const clone = (h: HistoryState): HistoryState => structuredClone(h);

/* ---------------- Inicialização (§53) ---------------- */

export function defaultConfig(canonFidelity: string): HistoryConfig {
  const mode = canonFidelity === 'strict' ? 'strict' : canonFidelity === 'flexible' ? 'alternate' : canonFidelity === 'sandbox' ? 'sandbox' : 'dynamic';
  return { mode, priorKnowledge: 'none', compareWithCanon: false, naturalVariance: mode === 'dynamic', originalEvents: mode !== 'strict' };
}

function emptyState(config: HistoryConfig, startAt: number): HistoryState {
  const h: HistoryState = {
    schemaVersion: HISTORY_SCHEMA_VERSION,
    libraryVersion: HISTORY_LIBRARY_VERSION,
    config,
    initializedAt: startAt,
    evaluatedUntil: startAt,
    backlog: false,
    events: {},
    people: {},
    artifacts: {},
    facts: { ...BASE_FACTS },
    goals: {},
    knowledge: [],
    records: [],
    news: [],
    pending: [],
    queue: [],
    divergences: [],
    interventions: {},
    initialAlterations: [],
    lastChange: {},
    processed: [],
    seq: 0,
  };
  for (const p of TRACKED_PEOPLE) h.people[p.id] = { alive: true, diedAt: null, cause: '', legal: p.legal ?? 'free', location: p.location ?? '' };
  for (const a of ARTIFACT_INSTANCES) h.artifacts[a.id] = { state: 'intact', owner: a.owner, location: a.location, since: hEarliest(a.createdAt), destroyedAt: null, means: '' };
  for (const g of GOALS) h.goals[g.id] = { status: g.initial, since: 0, attempts: 0, reason: '' };
  for (const ev of HISTORY_EVENTS) {
    h.events[ev.id] = { status: ev.category === 'generation' ? 'potential' : 'not-started', outcome: null, at: null, nextAt: windowStart(ev), preCampaign: false, reason: '', reschedules: [], occurrences: 0, recordId: null };
  }
  return h;
}

/**
 * Estado histórico da campanha na data inicial: o cânone anterior ao início é REPRODUZIDO pelas
 * mesmas regras (com as alterações iniciais escolhidas, nas datas delas) e marcado como referência
 * (`preCampaign`), sem notícias e sem conhecimento do protagonista. Nada depois do início é decidido.
 */
export function initHistory(input: HistoryInput, alterations: string[] = []): { state: HistoryState; issues: string[] } {
  const issues: string[] = [];
  const h = emptyState(input.config, input.startAt);
  const w: Work = { h, self: input.self, seed: input.seed, report: newReport(), clock: input.startAt };
  const chosen = INITIAL_ALTERATIONS.filter((a) => alterations.includes(a.id));
  for (const id of alterations) if (!chosen.some((a) => a.id === id)) issues.push(`Alteração desconhecida: ${id}.`);
  for (const a of chosen) {
    const at = minuteOfDate(a.at);
    if (at >= input.startAt) issues.push(`"${a.label}" acontece depois do início da campanha e não pode ser uma alteração inicial.`);
    for (const x of a.incompatible) if (alterations.includes(x)) issues.push(`"${a.label}" é incompatível com outra alteração escolhida.`);
  }
  const valid = issues.length ? [] : chosen;
  if (input.config.mode !== 'sandbox') {
    const pendingAlt = [...valid].sort((a, b) => minuteOfDate(a.at) - minuteOfDate(b.at));
    for (const a of valid) for (const o of a.overrides) {
      const inst = h.events[o.eventId];
      if (inst) Object.assign(inst, { status: o.status, outcome: o.outcome, reason: o.reason, nextAt: null, preCampaign: true });
    }
    runUntil(w, input.startAt - 1, true, () => {
      // Alterações iniciais aplicadas na ordem das datas, intercaladas com o cânone.
      while (pendingAlt.length && minuteOfDate(pendingAlt[0]!.at) <= currentStep(w)) applyAlteration(w, pendingAlt.shift()!);
    });
    for (const a of pendingAlt) applyAlteration(w, a);
  } else {
    // Sandbox histórico: o mundo começa no estado de referência, mas o cânone não é agendado.
    h.config = { ...input.config, mode: 'dynamic', naturalVariance: false };
    runUntil(w, input.startAt - 1, true);
    h.config = input.config;
    for (const ev of HISTORY_EVENTS) {
      const inst = h.events[ev.id]!;
      if (!FINAL_STATUSES.includes(inst.status)) Object.assign(inst, { status: 'potential', nextAt: null, reason: 'Sandbox histórico: referência, não agendado.' });
    }
  }
  // Pessoas acompanhadas cuja morte de referência é anterior ao início e não foi modelada.
  for (const p of TRACKED_PEOPLE) {
    const ref = personRef(p.id);
    const st = h.people[p.id]!;
    if (st.alive && ref?.canonDeathAt !== null && ref?.canonDeathAt !== undefined && ref.canonDeathAt < input.startAt && !touchedByAlteration(valid, p.id)) {
      Object.assign(st, { alive: false, diedAt: ref.canonDeathAt, cause: 'Morte anterior ao início da campanha (referência).' });
    }
  }
  h.initialAlterations = valid.map((a) => a.id);
  h.evaluatedUntil = input.startAt;
  // Conhecimento prévio autorizado (§29): só suspeitas, nunca provas.
  const belief = HistoryRules.priorKnowledgeBelief[input.config.priorKnowledge];
  if (belief) for (const key of META_KNOWLEDGE_KEYS) h.knowledge.push({ holderId: input.self.id, key, belief, at: input.startAt, via: 'conhecimento-previo', recordId: null });
  // Estado dos acontecimentos futuros (agendado × condicionado).
  for (const ev of HISTORY_EVENTS) refreshStatus(w, ev, input.startAt);
  h.queue = [];
  return { state: h, issues };
}

function touchedByAlteration(alts: typeof INITIAL_ALTERATIONS, who: string): boolean {
  return alts.some((a) => a.effects.some((e) => e.e === 'person' && e.who === who));
}

const currentStep = (w: Work) => w.clock;

function applyAlteration(w: Work, a: (typeof INITIAL_ALTERATIONS)[number]) {
  const at = minuteOfDate(a.at);
  const rec = addRecord(w, { at, kind: 'initial', eventId: null, title: a.label, text: a.description, scale: 'historical', visibility: 'public', causes: [], subjects: [], known: false, origin: 'initial', precision: 'month', preCampaign: true, operationId: `init:${a.id}` });
  applyEffects(w, a.effects, at, rec.id, 'public');
  addDivergence(w, { at, kind: 'initial', subject: a.id, canon: 'Como nos livros.', campaign: a.description, recordId: rec.id, visibility: 'public' });
}

/* ---------------- Registros, divergências, efeitos ---------------- */

function newReport(): SyncReport {
  return { steps: 0, resolved: [], delivered: [], records: [], backlog: false };
}

function addRecord(w: Work, r: Omit<HistoryRecord, 'id' | 'corrects'> & { corrects?: string | null }): HistoryRecord {
  w.h.seq += 1;
  const rec: HistoryRecord = { ...r, id: `hr${w.h.seq}`, title: r.title.slice(0, 200), text: r.text.slice(0, 1200), causes: r.causes.slice(0, 12), subjects: r.subjects.slice(0, 16), corrects: r.corrects ?? null };
  w.h.records.push(rec);
  w.report.records.push(rec);
  compact(w);
  return rec;
}

/** Acima do limite, os registros comuns mais antigos (agregados, sem divergência) são resumidos. Nunca os importantes. */
function compact(w: Work) {
  const h = w.h;
  if (h.records.length <= HistoryRules.maxRecords) return;
  const keep = new Set(h.divergences.map((d) => d.recordId).filter(Boolean) as string[]);
  const idx = h.records.findIndex((r) => r.scale === 'international' && r.kind === 'event' && !keep.has(r.id) && !r.known && r.eventId === 'hist.quidditch-world-cup');
  if (idx >= 0) h.records.splice(idx, 1);
  if (h.knowledge.length > HistoryRules.maxKnowledge) h.knowledge.splice(0, h.knowledge.length - HistoryRules.maxKnowledge);
  if (h.news.length > HistoryRules.maxNews) h.news = h.news.filter((n) => !n.delivered || !n.narrated).slice(-HistoryRules.maxNews);
}

function addDivergence(w: Work, d: Omit<Divergence, 'id'>) {
  w.h.seq += 1;
  w.h.divergences.push({ ...d, id: `dv${w.h.seq}`, canon: d.canon.slice(0, 300), campaign: d.campaign.slice(0, 300) });
}

function markChanged(w: Work, key: string, recordId: string) {
  w.h.lastChange[key] = recordId;
  for (const id of dependentsOf(key)) if (!w.h.queue.includes(id)) w.h.queue.push(id);
}

const sub = (id: string, w: Work) => (id === 'self' ? w.self.id : id);

/** Aplica efeitos validados. Mortos não revivem; objetos destruídos não voltam (§20, §82). */
export function applyEffects(w: Work, effects: readonly Effect[], at: number, recordId: string, visibility: 'public' | 'local' | 'secret'): string[] {
  const h = w.h;
  const notes: string[] = [];
  for (const e of effects) {
    switch (e.e) {
      case 'fact':
        if (h.facts[e.key] === e.value) continue;
        h.facts[e.key] = e.value;
        break;
      case 'person': {
        const p = h.people[e.who];
        if (!p) { notes.push(`Pessoa não acompanhada: ${e.who}.`); continue; }
        if (!p.alive && e.alive !== true) { notes.push(`${personName(e.who)} já morreu: nada muda.`); continue; }
        if (!p.alive && e.alive === true) { notes.push(`${personName(e.who)} já morreu e não volta.`); continue; }
        if (e.alive === false) {
          Object.assign(p, { alive: false, diedAt: at, cause: (e.cause ?? '').slice(0, 200) });
          const ref = personRef(e.who);
          const canonYear = ref?.canonDeathAt ? dateOf(ref.canonDeathAt).year : null;
          if (canonYear === null || Math.abs(canonYear - dateOf(at).year) > 0 || recordIsOriginal(h, recordId)) {
            addDivergence(w, { at, kind: 'death', subject: e.who, canon: canonYear ? `Morte de referência em ${canonYear}.` : 'Sem morte registrada nos livros.', campaign: `${personName(e.who)} morreu em ${dateOf(at).year}.`, recordId, visibility });
          }
        }
        if (e.legal !== undefined) p.legal = e.legal.slice(0, 40);
        if (e.location !== undefined) p.location = e.location.slice(0, 96);
        break;
      }
      case 'artifact': {
        const a = h.artifacts[e.id];
        if (!a) { notes.push(`Objeto desconhecido: ${e.id}.`); continue; }
        if (a.state === 'destroyed') { notes.push(`${ARTIFACT_BY_ID.get(e.id)?.publicName ?? e.id} já foi destruído e não volta.`); continue; }
        if (e.state === 'destroyed') Object.assign(a, { state: 'destroyed', destroyedAt: at, means: (e.means ?? '').slice(0, 60) });
        else if (e.state) a.state = e.state;
        if (e.owner !== undefined) a.owner = sub(e.owner, w);
        if (e.location !== undefined) a.location = sub(e.location, w);
        a.since = at;
        break;
      }
      case 'goal': {
        const g = h.goals[e.id];
        if (!g || g.status === 'impossible' || g.status === e.status) continue;
        Object.assign(g, { status: e.status, since: at, reason: (e.reason ?? '').slice(0, 200) });
        break;
      }
      case 'knowledge':
        for (const holder of e.holders) learnKnowledge(w, sub(holder, w), e.key, e.belief, at, 'acontecimento', recordId);
        continue;
    }
    for (const k of effectKey(e)) markChanged(w, k, recordId);
  }
  return notes;
}

function recordIsOriginal(h: HistoryState, recordId: string): boolean {
  const r = h.records.find((x) => x.id === recordId);
  if (!r) return false;
  if (r.kind !== 'event' || !r.eventId) return true;
  const inst = h.events[r.eventId];
  return inst?.outcome !== 'canon' || EVENT_BY_ID.get(r.eventId)?.continuity === 'rpg-original';
}

export function learnKnowledge(w: Work, holderId: string, key: string, belief: HistoryState['knowledge'][number]['belief'], at: number, via: string, recordId: string | null) {
  const cur = w.h.knowledge.find((k) => k.holderId === holderId && k.key === key);
  if (cur && HistoryRules.beliefRank[cur.belief] >= HistoryRules.beliefRank[belief]) return;
  if (cur) Object.assign(cur, { belief, at, via: via.slice(0, 60), recordId });
  else w.h.knowledge.push({ holderId, key, belief, at, via: via.slice(0, 60), recordId });
  if (recordId) markChanged(w, `knows:${key}`, recordId);
  else for (const id of dependentsOf(`knows:${key}`)) if (!w.h.queue.includes(id)) w.h.queue.push(id);
}

/* ---------------- Resolução de acontecimentos ---------------- */

const world = (w: Work, at: number): EvalWorld => ({ h: w.h, at, self: w.self });

/** Atualiza o estado de um acontecimento ainda não resolvido (sem resolvê-lo). */
function refreshStatus(w: Work, ev: HistoricalEventDefinition, at: number) {
  const inst = w.h.events[ev.id]!;
  if (FINAL_STATUSES.includes(inst.status) || inst.status === 'in-progress') return;
  if (w.h.config.mode === 'sandbox' && ev.continuity !== 'rpg-original') return;
  // Recorrente já em ciclo: a próxima edição tem data própria.
  if (ev.recurrence && (inst.occurrences > 0 || inst.status === 'postponed')) return;
  const start = windowStart(ev);
  const end = windowEnd(ev);
  const wd = world(w, Math.max(at, start));
  const main = evaluate(ev.conditions, wd);
  const blocked = ev.blockers ? evaluate(ev.blockers, wd).ok : false;
  const alts = fallbackAlternatives(ev).map((a) => evaluate(a.conditions, wd));
  const anyPossible = (!main.permanent && !blocked) || alts.some((r) => r.ok || !r.permanent);
  if (!anyPossible && at >= hEarliest({ year: 1 })) {
    // Inviável já (§69): participante morto, objeto destruído, acontecimento necessário encerrado.
    finalize(w, ev, at, blocked ? 'prevented' : 'impossible', null, unmetReason(main.unmet, blocked));
    return;
  }
  if (main.ok && !blocked) {
    const prep = ev.prepareDays && at < start && at >= start - ev.prepareDays * 1440;
    inst.status = prep ? 'preparing' : 'scheduled';
    inst.nextAt = Math.max(start, Math.min(inst.nextAt ?? start, end), at > start ? at : start);
  } else {
    inst.status = ev.category === 'generation' && inst.status === 'potential' ? 'potential' : inst.status === 'postponed' ? 'postponed' : 'conditional';
    // Janela aberta: reavalia quando algo mudar (fila) e, no fim da janela, encerra.
    inst.nextAt = at >= start ? end : start;
  }
}

function unmetReason(unmet: string[], blocked: boolean): string {
  if (blocked) return 'Impedido por uma condição impeditiva.';
  const u = [...new Set(unmet)].slice(0, 6);
  return u.length ? `Condições não satisfeitas: ${u.join(', ')}.` : 'Condições não satisfeitas.';
}

function finalize(w: Work, ev: HistoricalEventDefinition, at: number, status: HistoryEventStatusLike, outcome: string | null, reason: string) {
  const inst = w.h.events[ev.id]!;
  const pre = at < w.h.initializedAt;
  Object.assign(inst, { status, outcome, at, nextAt: null, reason: reason.slice(0, 400), preCampaign: inst.preCampaign || pre });
  const causes = causeRecords(w, ev, reasonKeys(reason));
  const rec = addRecord(w, {
    at, kind: 'status', eventId: ev.id, title: `${ev.name}: ${STATUS_TITLE[status] ?? status}`, text: reason, scale: ev.importance, visibility: ev.visibility,
    causes, subjects: ev.participants.map((p) => p.id), known: false, origin: 'engine', precision: ev.window.precision, preCampaign: inst.preCampaign, operationId: `ev:${ev.id}:${status}`,
  });
  inst.recordId = rec.id;
  markChanged(w, `event:${ev.id}`, rec.id);
  w.report.resolved.push(ev.id);
  if (NOT_HAPPENED.includes(status) && ev.continuity !== 'rpg-original' && ev.implementation === 'modeled') {
    addDivergence(w, { at, kind: status === 'replaced' ? 'replaced' : 'prevented', subject: ev.id, canon: ev.publicSummary || ev.name, campaign: `${ev.name}: ${STATUS_TITLE[status]}.`, recordId: rec.id, visibility: ev.visibility });
    // Sobrevivências (§26): quem morreria neste acontecimento continua vivo.
    for (const c of ev.consequences) for (const e of c.effects) {
      if (e.e === 'person' && e.alive === false && isAlive(w.h, e.who, at)) {
        addDivergence(w, { at, kind: 'survival', subject: e.who, canon: `Morreria em: ${ev.name}.`, campaign: `${personName(e.who)} continua com vida.`, recordId: rec.id, visibility: ev.visibility === 'secret' ? 'secret' : 'local' });
      }
    }
  }
}
type HistoryEventStatusLike = HistoryState['events'][string]['status'];

const STATUS_TITLE: Partial<Record<HistoryEventStatusLike, string>> = {
  completed: 'aconteceu', altered: 'aconteceu de outro jeito', prevented: 'foi impedido', cancelled: 'foi cancelado', replaced: 'foi substituído',
  impossible: 'tornou-se inviável', unresolved: 'terminou sem o desfecho original', postponed: 'foi adiado', 'in-progress': 'está em andamento',
};

function reasonKeys(reason: string): string[] {
  const m = /: (.*)\.$/.exec(reason);
  return m ? m[1]!.split(', ') : [];
}

/** Causas registradas: acontecimentos-causa resolvidos + quem mudou por último as chaves que faltaram. */
function causeRecords(w: Work, ev: HistoricalEventDefinition, keys: string[]): string[] {
  const out: string[] = [];
  for (const c of ev.causes) {
    const r = w.h.events[c]?.recordId;
    if (r) out.push(r);
  }
  for (const k of keys) {
    const r = w.h.lastChange[k];
    if (r && !out.includes(r)) out.push(r);
  }
  return out.slice(0, 12);
}

/** Alternativas que valem quando as condições do original falham (as de sorteio só pelo sorteio). */
function fallbackAlternatives(ev: HistoricalEventDefinition): readonly OutcomeDef[] {
  const rollOnly = new Set([ev.roll?.elseOutcome, ev.variance?.outcome].filter(Boolean));
  return (ev.alternatives ?? []).filter((a) => !rollOnly.has(a.id));
}

/** Resolve o acontecimento que venceu em `at`. */
function resolveDue(w: Work, ev: HistoricalEventDefinition, at: number) {
  const h = w.h;
  const inst = h.events[ev.id]!;
  if (h.config.mode === 'sandbox' && ev.continuity !== 'rpg-original') {
    Object.assign(inst, { status: 'potential', nextAt: null });
    return;
  }
  if (inst.status === 'in-progress') {
    // Fim de um acontecimento longo.
    inst.status = 'completed';
    inst.nextAt = null;
    markChanged(w, `event:${ev.id}`, inst.recordId ?? 'none');
    return;
  }
  if (ev.continuity === 'rpg-original' && ev.recurrence === undefined && !h.config.originalEvents && ev.category === 'goal') {
    Object.assign(inst, { status: 'potential', nextAt: null, reason: 'Acontecimentos originais desligados nesta campanha.' });
    return;
  }
  const wd = world(w, at);
  const main = evaluate(ev.conditions, wd);
  const blocked = ev.blockers ? evaluate(ev.blockers, wd).ok : false;
  const occurrence = inst.occurrences;
  let chosen: { outcome: OutcomeDef | null; status: 'completed' | 'altered' | 'replaced' } | null = null;
  if (main.ok && !blocked) {
    chosen = { outcome: null, status: 'completed' };
    const altFor = (id: string) => (ev.alternatives ?? []).find((a) => a.id === id && evaluate(a.conditions, wd).ok) ?? null;
    if (ev.roll && hashRoll(w.seed, ev.id, String(occurrence), 'roll') >= ev.roll.chance) {
      const a = altFor(ev.roll.elseOutcome);
      if (a) chosen = { outcome: a, status: a.status };
    } else if (ev.variance && h.config.naturalVariance && hashRoll(w.seed, ev.id, String(occurrence), 'variance') < ev.variance.chance) {
      const a = altFor(ev.variance.outcome);
      if (a) chosen = { outcome: a, status: a.status };
    }
  } else {
    for (const a of fallbackAlternatives(ev)) {
      if (evaluate(a.conditions, wd).ok) {
        chosen = { outcome: a, status: a.status };
        break;
      }
    }
  }
  if (!chosen && ev.recurrence) {
    // Edição recorrente sem condições: pula esta edição; a próxima continua no calendário.
    Object.assign(inst, { status: 'postponed', nextAt: minuteOfDate(addYearsToDate(dateOf(at), ev.recurrence.everyYears)), reason: unmetReason(main.unmet, blocked).slice(0, 400) });
    return;
  }
  if (!chosen) {
    const alts = fallbackAlternatives(ev).map((a) => evaluate(a.conditions, wd));
    const permanent = (main.permanent || blocked) && alts.every((r) => !r.ok && r.permanent);
    if (permanent) return finalize(w, ev, at, blocked ? 'prevented' : 'impossible', null, unmetReason(main.unmet, blocked));
    if (at >= windowEnd(ev)) return finalize(w, ev, at, blocked ? 'prevented' : 'unresolved', null, unmetReason(main.unmet, blocked));
    // Adiado: espera alguma mudança (fila) ou o fim da janela.
    if (inst.status !== 'postponed') {
      inst.reschedules = [...inst.reschedules, { from: inst.nextAt ?? at, to: windowEnd(ev), reason: unmetReason(main.unmet, blocked).slice(0, 200), at }].slice(-20);
    }
    Object.assign(inst, { status: 'postponed', nextAt: windowEnd(ev), reason: unmetReason(main.unmet, blocked).slice(0, 400) });
    return;
  }
  applyOutcome(w, ev, at, chosen.outcome, chosen.status);
}

function applyOutcome(w: Work, ev: HistoricalEventDefinition, at: number, outcome: OutcomeDef | null, status: 'completed' | 'altered' | 'replaced') {
  const h = w.h;
  const inst = h.events[ev.id]!;
  const pre = at < h.initializedAt;
  const consequences: readonly ConsequenceDef[] = outcome ? outcome.consequences : ev.consequences;
  const occurrence = inst.occurrences + 1;
  let summary = outcome ? outcome.summary : ev.summary;
  if (ev.id === 'hist.quidditch-world-cup') {
    const team = WORLD_CUP_TEAMS[Math.floor(hashRoll(w.seed, ev.id, String(occurrence), 'winner') * WORLD_CUP_TEAMS.length)]!;
    summary = `${dateOf(at).year}: ${team} é campeã mundial.`;
    h.facts['quidditch.last-winner'] = team;
  }
  const causes = causeRecords(w, ev, []);
  const rec = addRecord(w, {
    at, kind: 'event', eventId: ev.id, title: outcome ? `${ev.name} (${outcome.label})` : ev.name, text: summary, scale: ev.importance, visibility: ev.visibility,
    causes, subjects: ev.participants.map((p) => p.id), known: false, origin: 'engine', precision: ev.window.precision, preCampaign: pre, operationId: `ev:${ev.id}:${occurrence}`,
  });
  const hasEnd = ev.end && hEarliest(ev.end) > at;
  Object.assign(inst, {
    status: hasEnd ? 'in-progress' : status, outcome: outcome ? outcome.id : 'canon', at, nextAt: hasEnd ? hEarliest(ev.end!) : null,
    preCampaign: pre, reason: '', occurrences: occurrence, recordId: rec.id,
  });
  if (ev.recurrence && occurrence < ev.recurrence.maxOccurrences) {
    const next = minuteOfDate(addYearsToDate(dateOf(at), ev.recurrence.everyYears));
    Object.assign(inst, { status: 'scheduled', nextAt: next });
  }
  w.report.resolved.push(ev.id);
  // Adiado de verdade (§70): acontecimento datado que aconteceu mais de um dia depois da data de referência.
  if (inst.reschedules.length && occurrence === 1 && ev.continuity !== 'rpg-original' && windowEnd(ev) - windowStart(ev) <= 31 * 1440 && at - windowStart(ev) > 1440 && !pre) {
    addDivergence(w, { at, kind: 'postponed', subject: ev.id, canon: ev.publicSummary || ev.name, campaign: `${ev.name}: aconteceu depois da data de referência.`, recordId: rec.id, visibility: ev.visibility });
  }
  if (status !== 'completed' && ev.continuity !== 'rpg-original') {
    addDivergence(w, { at, kind: status === 'replaced' ? 'replaced' : 'altered', subject: ev.id, canon: ev.publicSummary || ev.name, campaign: outcome?.summary ?? ev.name, recordId: rec.id, visibility: ev.visibility });
  } else if (ev.continuity === 'rpg-original' && !ev.recurrence) {
    addDivergence(w, { at, kind: 'original', subject: ev.id, canon: 'Não acontece nos livros.', campaign: summary, recordId: rec.id, visibility: ev.visibility });
  }
  // Notícia (§47–§48): só o que é público chega ao protagonista, com atraso e pelo canal.
  const news = outcome?.news ?? (outcome ? undefined : ev.news);
  if (news && !pre && ev.visibility !== 'secret') scheduleNews(w, rec, news, at, ev.recurrence ? `${news.headline} (${dateOf(at).year})` : news.headline, ev.id === 'hist.quidditch-world-cup' ? `${news.text} ${summary}` : news.text);
  markChanged(w, `event:${ev.id}`, rec.id);
  for (const c of consequences) applyConsequence(w, ev, outcome?.id ?? 'canon', c, at, rec.id);
}

function applyConsequence(w: Work, ev: HistoricalEventDefinition, outcome: string, c: ConsequenceDef, at: number, causeRecordId: string) {
  if (c.delay && c.delay.minutes > 0) {
    w.h.seq += 1;
    w.h.pending.push({ id: `pc${w.h.seq}`, eventId: ev.id, outcome, consequenceId: c.id, at: at + c.delay.minutes, causeRecordId });
    return;
  }
  if (c.when && !evaluate(c.when, world(w, at)).ok) return;
  applyEffects(w, c.effects, at, causeRecordId, c.visibility);
}

function scheduleNews(w: Work, rec: HistoryRecord, news: NonNullable<HistoricalEventDefinition['news']>, at: number, headline: string, text: string) {
  if (news.channel === 'none') return;
  if (!w.self.reachable) return;
  if (news.channel === 'school' && !(w.self.atSchool && w.self.schoolId === 'hogwarts')) return;
  w.h.seq += 1;
  w.h.news.push({ id: `nw${w.h.seq}`, recordId: rec.id, channel: news.channel, deliverAt: at + HistoryRules.newsDelay[news.channel], delivered: false, narrated: false, headline: headline.slice(0, 200), text: text.slice(0, 1200) });
}

/* ---------------- Fila e sincronização ---------------- */

/** Reavalia os acontecimentos afetados por mudanças (§69), com limite por instante. */
function processQueue(w: Work, at: number) {
  let n = 0;
  while (w.h.queue.length && n < HistoryRules.maxQueuePerStep) {
    const id = w.h.queue.shift()!;
    const ev = EVENT_BY_ID.get(id);
    n += 1;
    if (!ev) continue;
    const inst = w.h.events[id]!;
    if (FINAL_STATUSES.includes(inst.status) || inst.status === 'in-progress') continue;
    refreshStatus(w, ev, at);
    // Janela aberta e condições agora satisfeitas: vence já.
    const after = w.h.events[id]!;
    if (!FINAL_STATUSES.includes(after.status) && at >= windowStart(ev) && after.nextAt !== null && after.nextAt > at && evaluate(ev.conditions, world(w, at)).ok) after.nextAt = at;
  }
}

interface Due { at: number; kind: 'event' | 'pending' | 'news'; id: string; prio: number; depth: number }

function nextDue(w: Work, until: number): Due | null {
  let best: Due | null = null;
  const better = (d: Due) => !best || d.at < best.at || (d.at === best.at && (d.kind === 'pending' && best.kind !== 'pending' || (d.kind === best.kind && (d.prio > best.prio || (d.prio === best.prio && (d.depth < best.depth || (d.depth === best.depth && d.id < best.id)))))));
  for (const ev of HISTORY_EVENTS) {
    const inst = w.h.events[ev.id]!;
    if (inst.nextAt === null || inst.nextAt > until) continue;
    if (FINAL_STATUSES.includes(inst.status) || inst.status === 'potential') continue;
    const d: Due = { at: inst.nextAt, kind: 'event', id: ev.id, prio: ev.priority, depth: causalDepth(ev.id) };
    if (better(d)) best = d;
  }
  for (const p of w.h.pending) if (p.at <= until) { const d: Due = { at: p.at, kind: 'pending', id: p.id, prio: 0, depth: 0 }; if (better(d)) best = d; }
  for (const n of w.h.news) if (!n.delivered && n.deliverAt <= until) { const d: Due = { at: n.deliverAt, kind: 'news', id: n.id, prio: -1, depth: 0 }; if (better(d)) best = d; }
  return best;
}

function runUntil(w: Work, until: number, init: boolean, beforeStep?: () => void): boolean {
  for (;;) {
    if (w.report.steps >= HistoryRules.maxStepsPerSync) return false;
    const due = nextDue(w, until);
    w.clock = due ? due.at : until;
    beforeStep?.();
    if (!due) return true;
    w.report.steps += 1;
    processQueue(w, due.at);
    if (due.kind === 'event') {
      const ev = EVENT_BY_ID.get(due.id)!;
      const inst = w.h.events[ev.id]!;
      if (inst.nextAt !== due.at || FINAL_STATUSES.includes(inst.status)) continue;
      resolveDue(w, ev, due.at);
      if (init) { const i2 = w.h.events[ev.id]!; if (FINAL_STATUSES.includes(i2.status)) i2.preCampaign = true; }
    } else if (due.kind === 'pending') {
      const idx = w.h.pending.findIndex((p) => p.id === due.id);
      const p = w.h.pending.splice(idx, 1)[0]!;
      const ev = EVENT_BY_ID.get(p.eventId);
      const list = p.outcome === 'canon' ? ev?.consequences : ev?.alternatives?.find((a) => a.id === p.outcome)?.consequences;
      const c = list?.find((x) => x.id === p.consequenceId);
      if (ev && c) applyConsequence(w, ev, p.outcome, { ...c, delay: undefined }, p.at, p.causeRecordId);
    } else deliverNews(w, due.id);
    processQueue(w, due.at);
  }
}

function deliverNews(w: Work, id: string) {
  const n = w.h.news.find((x) => x.id === id);
  if (!n || n.delivered) return;
  n.delivered = true;
  const rec = w.h.records.find((r) => r.id === n.recordId);
  if (rec) rec.known = true;
  const ev = rec?.eventId ? EVENT_BY_ID.get(rec.eventId) : undefined;
  if (ev) {
    // A notícia vira conhecimento do protagonista sobre o acontecimento (como foi publicada).
    learnKnowledge(w, w.self.id, `event:${ev.id}`, HistoryRules.newsBelief[n.channel], n.deliverAt, n.channel, n.recordId);
  }
  w.report.delivered.push({ ...n });
}

/**
 * Sincroniza a história com o relógio da campanha. Nunca altera a entrada. Determinística e
 * idempotente: chamar de novo com o mesmo `now` não muda nada.
 */
export function syncHistory(state: HistoryState, input: Pick<HistoryInput, 'now' | 'seed' | 'self'>): { state: HistoryState; report: SyncReport } {
  const report = newReport();
  if (input.now <= state.evaluatedUntil && !state.queue.length && !state.backlog) return { state, report };
  const w: Work = { h: clone(state), self: input.self, seed: input.seed, report, clock: state.evaluatedUntil };
  processQueue(w, Math.max(w.h.evaluatedUntil, Math.min(input.now, w.h.evaluatedUntil)));
  const done = runUntil(w, input.now, false);
  w.h.backlog = !done;
  w.h.evaluatedUntil = done ? Math.max(w.h.evaluatedUntil, input.now) : Math.max(w.h.evaluatedUntil, w.clock - 1);
  report.backlog = !done;
  return { state: w.h, report };
}

/* ---------------- Acesso para comandos ---------------- */

export function workOn(state: HistoryState, self: SelfContext, seed: string): Work {
  return { h: clone(state), self, seed, report: newReport(), clock: state.evaluatedUntil };
}
export { addRecord, addDivergence, processQueue, scaleIdx, resolveHolder };
export type { Work };
