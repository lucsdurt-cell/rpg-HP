/**
 * Fila de acontecimentos programados (etapa 4). Puro e determinístico.
 *
 * - Acontecimentos persistidos (state.events) + VIRTUAIS derivados (aniversários e marcos do
 *   calendário acadêmico): os virtuais nunca são gravados, evitando pré-gerar o futuro.
 * - Ordem no mesmo instante: expirações → término de atividades → acontecimentos → início de
 *   atividades (o executor aplica segmentos com fim ≤ t antes de processar acontecimentos em t).
 *   Entre acontecimentos simultâneos: dependências primeiro (profundidade) → prioridade (maior
 *   primeiro) → identificador.
 * - Dependências cíclicas são rejeitadas na criação.
 * - Visibilidade: acontecimentos ocultos não aparecem ao jogador (sem spoilers); parciais
 *   mostram apenas o título público.
 */
import { CalendarRules, RELEVANCE_ORDER, InterruptionRules, type Relevance } from '@/data/rules/timeRules';
import type { CharacterTimeProfile, EventPrerequisite, ScheduledEvent, StopCategory, TimeAdvanceRequest, TimeState } from '@/services/validation/timeSchemas';
import { schoolStatusAt } from '@/engine/creation/dates';
import { birthdayInYear } from './age';
import { calendarFor } from './academic';
import { compareDates, dateOf, minuteOfDate, type WorldDate } from './calendar';
import type { TimeCharacter } from './context';

export type QueueEvent = ScheduledEvent & { virtual: boolean };

/** Categoria de parada de cada tipo de acontecimento. */
export const EVENT_CATEGORY: Record<ScheduledEvent['kind'], StopCategory> = {
  birthday: 'birthdays', 'term-start': 'events', exam: 'events', meeting: 'appointments', deadline: 'projects', 'project-end': 'projects',
  'effect-expiration': 'events', personal: 'events', historical: 'events', test: 'events',
};

const virtualBase = (id: string, kind: ScheduledEvent['kind'], title: string, at: number, relevance: Relevance, participants: string[]): QueueEvent => ({
  id, kind, title, publicTitle: title, at, locationId: null, participants, priority: 0, relevance, prerequisites: [], dependencies: [], status: 'scheduled',
  statusReason: '', visibility: 'public', interruption: 'policy', expiresAfterMinutes: null, origin: 'engine', effect: { kind: 'none' }, virtual: true,
});

/**
 * Acontecimentos virtuais no intervalo (from, to]: aniversários e marcos acadêmicos do estudante.
 * Só gera datas dentro do calendário suportado (anos 1 a 9999): grades que avançam alguns dias além
 * do último ano (dezembro de 9999) nunca pedem datas inexistentes.
 */
export function virtualEvents(state: Pick<TimeState, 'academicOverrides'>, profile: CharacterTimeProfile, ch: TimeCharacter, from: number, to: number): QueueEvent[] {
  const out: QueueEvent[] = [];
  const d0 = dateOf(Math.max(0, from));
  const d1 = dateOf(Math.max(0, to));
  const lastYear = Math.min(d1.year, CalendarRules.maxYear);
  if (ch.birthDate) {
    for (let y = Math.max(d0.year, CalendarRules.minYear); y <= lastYear; y++) {
      const bd = birthdayInYear(ch.birthDate, y);
      const at = minuteOfDate(bd);
      if (at > from && at <= to && y > ch.birthDate.year)
        out.push(virtualBase(`v:birthday:${ch.id}:${y}`, 'birthday', `Aniversário de ${y - ch.birthDate.year} anos`, at, 'relevant', [ch.id]));
    }
  }
  if (ch.birthDate && profile.schoolId) {
    for (let y = Math.max(d0.year - 1, CalendarRules.minYear); y <= lastYear; y++) {
      const startDate: WorldDate = { year: y, month: 9, day: 1 };
      const st = schoolStatusAt(ch.birthDate, startDate);
      if (st.kind !== 'in-school') continue;
      const cal = calendarFor(profile.schoolId, startDate, state.academicOverrides);
      for (const p of cal.periods) {
        if (p.schoolYears.length && !p.schoolYears.includes(st.year)) continue;
        const kind = p.id.startsWith('start') ? 'term-start' : p.kind === 'exams' ? 'exam' : null;
        if (!kind || p.start.year > CalendarRules.maxYear) continue;
        const at = minuteOfDate(p.start, kind === 'term-start' ? 8 : 9, 0);
        if (at > from && at <= to)
          out.push(virtualBase(`v:${p.id}:${ch.id}`, kind, kind === 'term-start' ? `${p.label} — ${st.year}º ano` : p.label, at, kind === 'exam' ? 'important' : 'relevant', [ch.id]));
      }
    }
  }
  return out;
}

/** Profundidade no grafo de dependências (para ordenar simultâneos). Ciclos não existem (rejeitados). */
function depthOf(id: string, byId: ReadonlyMap<string, ScheduledEvent>, memo: Map<string, number>, guard = 0): number {
  const known = memo.get(id);
  if (known !== undefined) return known;
  const e = byId.get(id);
  if (!e || guard > 50) return 0;
  const d = e.dependencies.length ? 1 + Math.max(...e.dependencies.map((x) => depthOf(x, byId, memo, guard + 1))) : 0;
  memo.set(id, d);
  return d;
}

export function sortQueue(events: readonly QueueEvent[], all: readonly ScheduledEvent[] = events): QueueEvent[] {
  const byId = new Map(all.map((e) => [e.id, e]));
  const memo = new Map<string, number>();
  return [...events].sort((a, b) => a.at - b.at || depthOf(a.id, byId, memo) - depthOf(b.id, byId, memo) || b.priority - a.priority || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
}

/** Acontecimentos pendentes no intervalo (from, to], já ordenados. */
export function queueBetween(state: TimeState, profile: CharacterTimeProfile, ch: TimeCharacter, from: number, to: number): QueueEvent[] {
  const stored = state.events.filter((e) => e.status === 'scheduled' && e.at > from && e.at <= to).map((e) => ({ ...e, virtual: false }));
  return sortQueue([...stored, ...virtualEvents(state, profile, ch, from, to)], state.events);
}

/** Próximo acontecimento (opcionalmente só os visíveis ao jogador) após `from`, até `horizon`. */
export function nextEvent(state: TimeState, profile: CharacterTimeProfile, ch: TimeCharacter, from: number, horizon: number, visibleOnly = false): QueueEvent | null {
  // Busca em janelas crescentes para não varrer décadas de aniversários de uma vez.
  let lo = from;
  let span = 60 * 24 * 45;
  while (lo < horizon) {
    const hi = Math.min(horizon, lo + span);
    const q = queueBetween(state, profile, ch, lo, hi).filter((e) => !visibleOnly || isVisibleToPlayer(e));
    if (q[0]) return q[0];
    lo = hi;
    span *= 2;
  }
  return null;
}

/** Ciclo de dependências (lista de ids do ciclo) ou null. */
export function findDependencyCycle(events: readonly Pick<ScheduledEvent, 'id' | 'dependencies'>[]): string[] | null {
  const byId = new Map(events.map((e) => [e.id, e]));
  const state = new Map<string, 0 | 1 | 2>();
  const stack: string[] = [];
  const visit = (id: string): string[] | null => {
    const st = state.get(id);
    if (st === 2) return null;
    if (st === 1) return [...stack.slice(stack.indexOf(id)), id];
    state.set(id, 1);
    stack.push(id);
    for (const dep of byId.get(id)?.dependencies ?? []) {
      const c = visit(dep);
      if (c) return c;
    }
    stack.pop();
    state.set(id, 2);
    return null;
  };
  for (const e of events) {
    const c = visit(e.id);
    if (c) return c;
  }
  return null;
}

export const isVisibleToPlayer = (e: Pick<ScheduledEvent, 'visibility'>) => e.visibility !== 'hidden' && e.visibility !== 'admin';

/** Título exibido ao jogador (null = oculto). Ferramentas administrativas veem tudo. */
export function displayTitle(e: Pick<ScheduledEvent, 'visibility' | 'title' | 'publicTitle'>, viewer: 'player' | 'admin' = 'player'): string | null {
  if (viewer === 'admin') return e.title;
  if (!isVisibleToPlayer(e)) return null;
  if (e.visibility === 'partial') return e.publicTitle || 'Acontecimento previsto';
  return e.title;
}

export type DependencyStatus = { kind: 'ready' } | { kind: 'wait'; until: number; on: string } | { kind: 'cancel'; reason: string };

/** Intervalo de nova verificação de um acontecimento que aguarda uma decisão sem prazo. */
export const DECISION_RECHECK_MINUTES = 1440;

/**
 * Situação das dependências de um acontecimento no instante `e.at`:
 *  - dependência programada → aguarda o horário dela (nunca ocorre antes);
 *  - dependência aguardando decisão → aguarda o prazo da decisão (ou nova verificação diária);
 *  - dependência cancelada/expirada/inexistente → o acontecimento é cancelado.
 */
export function dependencyStatus(e: ScheduledEvent, events: readonly ScheduledEvent[]): DependencyStatus {
  for (const id of e.dependencies) {
    const dep = events.find((x) => x.id === id);
    if (!dep) return { kind: 'cancel', reason: `Dependência inexistente: ${id}` };
    if (dep.status === 'cancelled' || dep.status === 'expired') return { kind: 'cancel', reason: `Dependência não ocorreu (${dep.title})` };
    if (dep.status === 'scheduled') return { kind: 'wait', until: Math.max(dep.at, e.at), on: dep.id };
    if (dep.status === 'awaiting-decision') {
      const until = dep.expiresAfterMinutes !== null ? Math.max(e.at, dep.at + dep.expiresAfterMinutes) : e.at + DECISION_RECHECK_MINUTES;
      return { kind: 'wait', until, on: dep.id };
    }
  }
  return { kind: 'ready' };
}

export function prerequisitesMet(
  pre: readonly EventPrerequisite[],
  ctx: { flags: Record<string, boolean>; events: readonly ScheduledEvent[]; alive: (id: string) => boolean; knowledge: (characterId: string, area: string) => number },
): string | null {
  for (const p of pre) {
    switch (p.kind) {
      case 'character-alive':
        if (!ctx.alive(p.characterId)) return 'Personagem envolvido não está vivo';
        break;
      case 'event-occurred':
        if (ctx.events.find((e) => e.id === p.eventId)?.status !== 'occurred') return 'Acontecimento prévio não ocorreu';
        break;
      case 'event-not-occurred':
        if (ctx.events.find((e) => e.id === p.eventId)?.status === 'occurred') return 'Acontecimento excludente já ocorreu';
        break;
      case 'flag':
        if ((ctx.flags[p.flag] ?? false) !== p.value) return `Condição do mundo não atendida (${p.flag})`;
        break;
      case 'knowledge':
        if (ctx.knowledge(p.characterId, p.area) < p.minLevel) return 'Conhecimento insuficiente';
        break;
    }
  }
  return null;
}

/** Política de interrupção: retorna se deve parar (críticos sempre param). */
export function shouldStop(relevance: Relevance, category: StopCategory | 'critical', mode: ScheduledEvent['interruption'], req: Pick<TimeAdvanceRequest, 'policy' | 'stopOn'>): boolean {
  // Críticos: decididos pela regra fixa (não configurável), antes de qualquer política ou modo.
  if (relevance === 'critical' || category === 'critical') return InterruptionRules.criticalAlwaysStops;
  if (mode === 'never') return false;
  if (mode === 'always') return true;
  if (req.policy === 'custom') return req.stopOn.includes(category) && RELEVANCE_ORDER[relevance] >= RELEVANCE_ORDER.relevant;
  const stopAt = InterruptionRules.policies[req.policy].stopAt;
  return RELEVANCE_ORDER[relevance] >= RELEVANCE_ORDER[stopAt];
}

/** Data de um acontecimento para exibição. */
export const eventDate = (e: Pick<ScheduledEvent, 'at'>): WorldDate => dateOf(e.at);
export const isBefore = (a: WorldDate, b: WorldDate) => compareDates(a, b) < 0;
