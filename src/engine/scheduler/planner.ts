/**
 * Planejador diário (etapa 4) — puro e determinístico.
 *
 * Monta o plano de UM dia a partir das definições (rotinas, compromissos, necessidades e
 * deslocamentos), sem pré-gerar ocorrências futuras. Ordem de posicionamento:
 *   prioridade (maior primeiro) → fixas antes de flexíveis → horário → identificador.
 * Conflitos seguem a política de cada rotina (reagendar, encurtar, pular, perguntar). Multitarefa
 * só entre atividades compatíveis (produtividade reduzida, sem tempo extra). Lacunas viram tempo
 * livre (descanso acordado). Adaptações locais (sem IA) são registradas no segmento.
 *
 * A Automação da campanha (state.automation) decide o que acontece sozinho: rotinas não básicas,
 * reagendamento por conflito, descanso prioritário, ajuste de intensidade, revisão automática e
 * ida às aulas. Desligar uma opção nunca muda regras — só deixa a decisão para o jogador.
 */
import { ATTRIBUTE_IDS } from '@/types/creationEnums';
import { FIXED_SCALE } from '@/data/rules/mechanicsRules';
import { AutomationRules, NeedsRules, RoutineRules, SchedulingRules } from '@/data/rules/timeRules';
import { findTimeActivity, multitaskCompatible, type TimeActivityDefinition } from '@/data/time/activityCatalog';
import { findLocation, travelBetween, type TravelLink } from '@/data/time/locations';
import type { EngineCharacter } from '@/engine/mechanics/character';
import { energyAvailable, energyMax } from '@/engine/mechanics/vitals';
import { dayContext, sleepNeedHours, type DayContext, type TimeCharacter } from '@/engine/time/context';
import {
  PRIORITY_WEIGHT,
  type Appointment,
  type AutomationSettings,
  type CharacterTimeProfile,
  type DayPlan,
  type PlannedSegment,
  type Priority,
  type RoutineCondition,
  type RoutineDefinition,
  type TimeState,
  type UnplacedItem,
} from '@/services/validation/timeSchemas';
import { occurrenceOn } from './recurrence';

const DAY = 1440;
const INTENSITY_DOWN: Record<RoutineDefinition['intensity'], RoutineDefinition['intensity']> = { extreme: 'intense', intense: 'moderate', moderate: 'light', light: 'light' };

export interface PlanInput {
  state: TimeState;
  profile: CharacterTimeProfile;
  ch: TimeCharacter;
  mech: EngineCharacter;
  dayIndex: number;
  /** Primeiro minuto absoluto planejável (relógio atual ou início do dia). */
  from: number;
  /** Ocupado até (segmento em andamento herdado do dia anterior/interrupção). */
  busyUntil: number;
  /** Intervalos já ocupados por segmentos pendentes (lacunas entre eles viram tempo livre). */
  occupied?: ReadonlyArray<{ start: number; end: number }>;
  executed: ReadonlySet<string>;
  /** false = só necessidades básicas e compromissos (opção do avanço). */
  keepRoutines: boolean;
}

interface Item {
  key: string;
  sourceKind: PlannedSegment['sourceKind'];
  sourceId: string;
  activity: TimeActivityDefinition;
  start: number; // minuto absoluto desejado
  duration: number;
  fixed: boolean;
  priority: Priority;
  windowStart: number;
  windowEnd: number;
  minUseful: number;
  divisible: boolean;
  conflict: RoutineDefinition['policies']['conflict'];
  secondary: boolean;
  intensity: RoutineDefinition['intensity'];
  training: PlannedSegment['training'];
  projectIds: string[];
  adaptation: string;
  label: string;
  /** Recorrência "quando houver tempo livre": só ocupa lacunas e nunca conta como perdida. */
  whenFree: boolean;
  /** Reagendamento automático desligado: só pode acontecer no próprio horário (pode encurtar, não mudar de lugar). */
  pinned: boolean;
}

interface Placed {
  start: number;
  end: number;
  item: Item;
  productivity: number;
  secondary: boolean;
}

/* ---------- Condições de execução ---------- */

export interface ConditionEnv {
  energyPct: number;
  fatigueMax: number;
  severeInjury: boolean;
  locationId: string;
  resources: ReadonlySet<string>;
  knowledge: (area: string) => number;
  academic: DayContext['academic'];
}

export function conditionEnv(mech: EngineCharacter, ctx: DayContext): ConditionEnv {
  const m = mech.mechanics;
  const eMax = energyMax(mech);
  return {
    energyPct: eMax > 0 ? (energyAvailable(m) / eMax) * 100 : 0,
    fatigueMax: Math.max(m.vitals.fatigue.physical, m.vitals.fatigue.mental, m.vitals.fatigue.magical) / 100,
    severeInjury: m.vitals.injuries.some((i) => i.severity === 'severe' || i.severity === 'critical'),
    locationId: ctx.locationId,
    resources: ctx.resources,
    // Nível aproximado da área: média teoria/prática do melhor registro (pontos).
    knowledge: (area) => m.knowledge.filter((k) => k.area === area).reduce((best, k) => Math.max(best, (k.theoryUnits + k.practiceUnits) / 2 / FIXED_SCALE), 0),
    academic: ctx.academic,
  };
}

/** Avalia condições; devolve a primeira que falhou (texto) ou null. */
export function failedCondition(conds: readonly RoutineCondition[], env: ConditionEnv): string | null {
  for (const c of conds) {
    switch (c.kind) {
      case 'min-energy-pct':
        if (env.energyPct < c.value) return `Energia abaixo de ${c.value}%`;
        break;
      case 'max-fatigue':
        if (env.fatigueMax > c.value) return `Fadiga acima de ${c.value}`;
        break;
      case 'no-severe-injury':
        if (env.severeInjury) return 'Ferimento grave';
        break;
      case 'location':
        if (!c.locationIds.includes(env.locationId)) return `Fora do local exigido (${c.locationIds.map((l) => findLocation(l)?.label ?? l).join(', ')})`;
        break;
      case 'resource':
        if (!env.resources.has(c.resource)) return `Recurso indisponível: ${c.resource}`;
        break;
      case 'knowledge':
        if (env.knowledge(c.area) < c.minLevel) return `Conhecimento insuficiente em ${c.area}`;
        break;
      case 'mentor':
        // NPCs e mentores: etapa 7. Sem registro de mentor, a condição não é satisfeita.
        return 'Mentor indisponível (NPCs: etapa 7)';
      case 'academic':
        if (c.phase === 'term' ? !(env.academic === 'term' || env.academic === 'exams') : env.academic === 'term' || env.academic === 'exams')
          return c.phase === 'term' ? 'Somente no período letivo' : 'Somente nas férias';
        break;
    }
  }
  return null;
}

export const missingResources = (activity: TimeActivityDefinition, extra: readonly string[], resources: ReadonlySet<string>): string[] =>
  [...activity.requires, ...extra].filter((r) => !resources.has(r));

export interface RoutineCheck {
  /** Primeiro problema (condição, local ou recursos) ou null. */
  problem: string | null;
  missing: string[];
  locationFail: string | null;
  /** Suspensão por ferimento grave (política da rotina; tem precedência sobre as demais). */
  injury: boolean;
}

/**
 * Avalia se a rotina pode ser executada no contexto do dia (condições, local e recursos).
 * `hasRecoveryVariant`: a ocorrência usa uma variante de recuperação — nesse caso o ferimento
 * grave não suspende a rotina (a variante existe justamente para esse período).
 */
export function checkRoutine(r: RoutineDefinition, activity: TimeActivityDefinition, env: ConditionEnv, ctx: Pick<DayContext, 'locationId' | 'resources'>, hasRecoveryVariant = false): RoutineCheck {
  const injury = r.policies.suspendOnSevereInjury && env.severeInjury && !hasRecoveryVariant;
  const failed = injury ? 'Ferimento grave' : failedCondition(r.conditions, env);
  const missing = missingResources(activity, r.requirements, ctx.resources);
  const locationFail = r.locationIds.length > 0 && !r.locationIds.includes(ctx.locationId) ? `Fora do local da rotina (${findLocation(ctx.locationId)?.label ?? ctx.locationId})` : null;
  return { problem: failed ?? locationFail ?? (missing.length ? `Recursos indisponíveis: ${missing.join(', ')}` : null), missing, locationFail, injury };
}

/* ---------- Deslocamentos ---------- */

/** Rota entre locais (com o Expresso de Hogwarts nos dias de ida/volta). null = sem rota. */
export function routeBetween(from: string, to: string, transports: readonly string[]): TravelLink[] | null {
  const direct = travelBetween(from, to, transports);
  if (direct) return direct.minutes > 0 ? [direct] : [];
  if (from === 'home' && to === 'hogwarts')
    return [
      { from: 'home', to: 'kings-cross', transport: 'muggle-transport', minutes: 60 },
      { from: 'kings-cross', to: 'hogwarts', transport: 'hogwarts-express', minutes: 480 },
    ];
  if (from === 'hogwarts' && to === 'home')
    return [
      { from: 'hogwarts', to: 'kings-cross', transport: 'hogwarts-express', minutes: 480 },
      { from: 'kings-cross', to: 'home', transport: 'muggle-transport', minutes: 60 },
    ];
  return null;
}

/** Partida padrão do Expresso: 11h (ida em 1º/set é canônica; volta adotada pelo jogo). */
export const EXPRESS_DEPARTURE = 11 * 60;

/* ---------- Automação ---------- */

/** Motivos registrados quando a Automação deixa a decisão para o jogador. */
export const AUTOMATION_OFF_REASON = {
  routines: 'Execução automática de rotinas desligada (Automação)',
  routinesThisAdvance: 'Rotinas desligadas neste avanço (só necessidades básicas e compromissos)',
  classes: 'Aula não confirmada: ida automática às aulas desligada (Automação)',
  reschedule: 'reagendamento automático desligado (Automação)',
} as const;

export const isClassActivity = (activityId: string): boolean => findTimeActivity(activityId)?.bucket === 'class';

/**
 * Compromisso que só acontece depois da confirmação do jogador: execução "perguntar" ou aula com a
 * ida automática às aulas desligada. O avanço para no horário de início para a decisão.
 */
export function needsConfirmation(a: Pick<Appointment, 'execution' | 'status' | 'activityId'>, automation: Pick<AutomationSettings, 'attendClassesAutomatically'>): boolean {
  if (a.status === 'confirmed') return false;
  return a.execution === 'ask' || (!automation.attendClassesAutomatically && isClassActivity(a.activityId));
}

/** Há esforço pendente de consolidação acima do mínimo da revisão automática? (resíduos de arredondamento não contam) */
export function hasPendingConsolidation(mech: EngineCharacter): boolean {
  let total = 0;
  for (const a of ATTRIBUTE_IDS) total += Math.max(0, mech.mechanics.attributes[a].pending);
  return total >= AutomationRules.autoReview.minPendingPoints * FIXED_SCALE;
}

/** Item com reagendamento automático desligado: a janela se reduz ao próprio horário. */
const pin = (it: Item): Item => (it.pinned ? { ...it, windowStart: Math.max(it.windowStart, it.start), windowEnd: Math.min(it.windowEnd, it.start + it.duration) } : it);

/* ---------- Planejamento ---------- */

function overlapsAny(placed: readonly Placed[], s: number, e: number): Placed | null {
  for (const p of placed) if (!p.secondary && s < p.end && p.start < e) return p;
  return null;
}

function gapsIn(placed: ReadonlyArray<Pick<Placed, 'start' | 'end' | 'secondary'>>, from: number, to: number): Array<[number, number]> {
  const occ = placed.filter((p) => !p.secondary && p.end > from && p.start < to).sort((a, b) => a.start - b.start);
  const out: Array<[number, number]> = [];
  let cur = from;
  for (const p of occ) {
    if (p.start > cur) out.push([cur, Math.min(p.start, to)]);
    cur = Math.max(cur, p.end);
    if (cur >= to) break;
  }
  if (cur < to) out.push([cur, to]);
  return out;
}

const PRIORITY_ORDER: readonly Priority[] = ['mandatory', 'very-high', 'high', 'normal', 'low', 'optional'];
export const lowerPriority = (p: Priority): Priority => PRIORITY_ORDER[Math.min(PRIORITY_ORDER.length - 1, PRIORITY_ORDER.indexOf(p) + 1)] ?? 'optional';

const sortItems = (a: Item, b: Item) =>
  PRIORITY_WEIGHT[b.priority] - PRIORITY_WEIGHT[a.priority] || Number(b.fixed) - Number(a.fixed) || a.start - b.start || (a.key < b.key ? -1 : a.key > b.key ? 1 : 0);

export interface PlanResult extends DayPlan {
  context: DayContext;
}

export function planDay(input: PlanInput): PlanResult {
  const { state, profile, ch, mech, dayIndex } = input;
  const ctx = dayContext(state, profile, ch, dayIndex);
  const dayStart = dayIndex * DAY;
  const dayEnd = dayStart + DAY;
  const from = Math.max(input.from, dayStart);
  const floor = Math.max(from, input.busyUntil);
  const env = conditionEnv(mech, ctx);
  const recovery = env.severeInjury;
  const auto = state.automation;
  const routinesOn = input.keepRoutines && auto.runRoutines;
  const items: Item[] = [];
  const unplaced: UnplacedItem[] = [];
  const skip = (key: string, sourceKind: UnplacedItem['sourceKind'], sourceId: string, reason: string, outcome: UnplacedItem['outcome']) => {
    if (!input.executed.has(key)) unplaced.push({ key, sourceKind, sourceId, reason: reason.slice(0, 160), outcome });
  };

  /* Deslocamento (mudança de local entre a noite anterior e hoje). */
  if (ctx.locationId !== ctx.previousLocationId) {
    const legs = routeBetween(ctx.previousLocationId, ctx.locationId, profile.transports);
    if (!legs) skip(`t:${dayIndex}`, 'travel', ctx.locationId, 'Sem rota configurada entre os locais', 'blocked');
    else {
      const express = legs.findIndex((l) => l.transport === 'hogwarts-express');
      let t = dayStart + EXPRESS_DEPARTURE - legs.slice(0, Math.max(0, express)).reduce((s, l) => s + l.minutes, 0);
      legs.forEach((l, i) => {
        const travel = findTimeActivity('travel');
        if (!travel) return;
        items.push({
          key: `t:${dayIndex}:${i}`, sourceKind: 'travel', sourceId: `${l.from}>${l.to}`, activity: travel, start: t, duration: l.minutes, fixed: true, priority: 'mandatory',
          windowStart: t, windowEnd: t + l.minutes, minUseful: l.minutes, divisible: false, conflict: 'skip', secondary: false, intensity: 'light', training: null,
          projectIds: [], adaptation: '', label: `${findLocation(l.from)?.label ?? l.from} → ${findLocation(l.to)?.label ?? l.to}`, whenFree: false, pinned: false,
        });
        t += l.minutes;
      });
    }
  }

  /* Rotinas (inclui necessidades básicas). */
  const mine = state.routines.filter((r) => r.characterId === ch.id);
  for (const r of mine) {
    const occ = occurrenceOn(r, ctx, { recovery });
    if (!occ.occurs) continue;
    const o = occ.occurrence;
    if (!r.basic && !routinesOn) {
      // Rotina desligada (Automação ou opção do avanço): não acontece e não conta como perdida.
      skip(o.key, 'routine', r.id, auto.runRoutines ? AUTOMATION_OFF_REASON.routinesThisAdvance : AUTOMATION_OFF_REASON.routines, 'not-today');
      continue;
    }
    let activity = findTimeActivity(r.activityId);
    if (!activity) {
      skip(o.key, r.basic ? 'need' : 'routine', r.id, 'Atividade desconhecida', 'blocked');
      continue;
    }
    if (!r.basic && activity.bucket === 'class' && !auto.attendClassesAutomatically) {
      // Sem ida automática às aulas, a ocorrência depende do jogador; sem confirmação, conta como perdida.
      skip(o.key, 'routine', r.id, AUTOMATION_OFF_REASON.classes, 'ask');
      continue;
    }
    let duration = o.duration;
    let start = o.start;
    let intensity = o.intensity;
    let adaptation = '';
    if (r.basic && activity.engine.kind === 'sleep' && r.timing.kind === 'fixed') {
      // Sono básico: acorda no horário configurado; duração pela necessidade (idade/perfil) mais
      // o sono de recuperação quando há dívida (deita mais cedo, até o limite por noite).
      const wake = (r.timing.start + r.durationMinutes) % DAY;
      // Automação → Priorizar descanso: sem ela, o sono não se estende para pagar a dívida.
      const repay = auto.prioritizeRest ? Math.min(profile.sleepDebtMinutes, NeedsRules.sleepDebt.recoveryExtraHoursPerNight * 60) : 0;
      duration = Math.round(sleepNeedHours(profile, ctx.age) * 60) + repay;
      start = (wake - duration + DAY * 2) % DAY;
      if (repay > 0) adaptation = `Sono de recuperação (+${repay} min por dívida de sono)`;
    }
    // Condições de execução.
    const { problem, missing, locationFail, injury } = checkRoutine(r, activity, env, ctx, o.variant?.context === 'recovery');
    if (problem) {
      const sub = r.policies.adaptation.substituteActivityId ? findTimeActivity(r.policies.adaptation.substituteActivityId) : undefined;
      const policy = injury ? 'suspend' : missing.length && sub ? 'substitute' : r.policies.onConditionFail;
      if (policy === 'substitute' && sub && missingResources(sub, [], ctx.resources).length === 0) {
        adaptation = `Substituída por ${sub.label.toLowerCase()} (${problem.toLowerCase()})`;
        activity = sub;
      } else if (policy === 'reduce' && !missing.length && !locationFail) {
        duration = Math.max(r.timing.kind === 'flexible' ? r.timing.minUsefulMinutes : 15, Math.round(duration / 2));
        intensity = INTENSITY_DOWN[intensity];
        adaptation = `Reduzida (${problem.toLowerCase()})`;
      } else {
        const outcome: UnplacedItem['outcome'] = policy === 'postpone' ? 'rescheduled' : policy === 'ask' ? 'ask' : 'blocked';
        skip(o.key, r.basic ? 'need' : 'routine', r.id, `${problem}${policy === 'suspend' ? ' — rotina suspensa' : ''}`, outcome);
        continue;
      }
    }
    // Adaptação por fadiga (local, transparente): a política da rotina permite e a Automação autoriza.
    if (activity.engine.kind === 'train') {
      const rest = findTimeActivity('rest');
      if (auto.prioritizeRest && rest && r.policies.adaptation.restWhenExhausted && env.fatigueMax >= RoutineRules.adaptation.restInsteadAtFatigue) {
        adaptation = `Descanso no lugar do treino (fadiga ${Math.round(env.fatigueMax)})`;
        activity = rest;
      } else if (auto.adjustIntensity && r.policies.adaptation.reduceIntensityOnFatigue && env.fatigueMax >= RoutineRules.adaptation.reduceIntensityAtFatigue && intensity !== 'light') {
        intensity = INTENSITY_DOWN[intensity];
        adaptation = `Intensidade reduzida (fadiga ${Math.round(env.fatigueMax)})`;
      }
    }
    const t = r.timing;
    // "Quando houver tempo livre": prioridade mínima, flexível no dia inteiro, nunca desloca nada.
    const whenFree = r.recurrence.pattern.kind === 'when-free';
    const fixedMinUseful = r.policies.conflict === 'shorten'
      ? Math.min(duration, Math.max(SchedulingRules.minShortenedMinutes, Math.round(duration * SchedulingRules.minShortenedFraction)))
      : duration;
    items.push({
      key: o.key, sourceKind: r.basic ? 'need' : 'routine', sourceId: r.id, activity, start: dayStart + start, duration, fixed: !whenFree && t.kind === 'fixed',
      priority: whenFree ? 'optional' : r.priority,
      windowStart: dayStart + (whenFree ? 0 : t.kind === 'flexible' ? t.windowStart : 0), windowEnd: dayStart + (whenFree ? DAY : t.kind === 'flexible' ? t.windowEnd : DAY),
      minUseful: t.kind === 'flexible' ? t.minUsefulMinutes : fixedMinUseful, divisible: t.kind === 'flexible' && t.divisible, conflict: whenFree ? 'skip' : r.policies.conflict,
      secondary: false, intensity, training: activity.engine.kind === 'train' ? { ...r.training } : null, projectIds: [...r.projectIds], adaptation,
      label: r.name, whenFree, pinned: !auto.rescheduleFlexible && !r.basic && !whenFree,
    });
    // Ocorrência adiada (recuperação do atraso), sempre flexível e de prioridade menor.
    if (r.backlogMinutes > 0 && !r.basic) {
      const lower = lowerPriority(r.priority);
      items.push({
        key: `b:${r.id}@${dayIndex}`, sourceKind: 'routine', sourceId: r.id, activity, start: dayStart + 9 * 60, duration: r.backlogMinutes, fixed: false, priority: lower,
        windowStart: dayStart + 6 * 60, windowEnd: dayStart + 22 * 60, minUseful: Math.min(r.backlogMinutes, 30), divisible: false, conflict: 'skip',
        secondary: false, intensity, training: activity.engine.kind === 'train' ? { ...r.training } : null, projectIds: [...r.projectIds],
        adaptation: 'Recuperação de ocorrência adiada', label: `${r.name} (recuperação)`, whenFree: false, pinned: false,
      });
    }
  }

  /* Compromissos da agenda. */
  for (const a of state.appointments) {
    if (a.characterId !== ch.id || a.start < dayStart || a.start >= dayEnd) continue;
    const key = `a:${a.id}`;
    if (!['planned', 'confirmed'].includes(a.status)) continue;
    if (needsConfirmation(a, auto)) {
      skip(key, 'appointment', a.id, a.execution === 'ask' ? 'Aguardando confirmação do jogador' : AUTOMATION_OFF_REASON.classes, 'ask');
      continue;
    }
    const activity = findTimeActivity(a.activityId);
    if (!activity) {
      skip(key, 'appointment', a.id, 'Atividade desconhecida', 'blocked');
      continue;
    }
    const missing = missingResources(activity, a.requirements, ctx.resources);
    if (a.locationId && a.locationId !== ctx.locationId) {
      skip(key, 'appointment', a.id, `Personagem fora do local (${findLocation(a.locationId)?.label ?? a.locationId})`, 'blocked');
      continue;
    }
    if (missing.length) {
      skip(key, 'appointment', a.id, `Recursos indisponíveis: ${missing.join(', ')}`, 'blocked');
      continue;
    }
    items.push(appointmentItem(a, activity, !auto.rescheduleFlexible));
  }

  /* Posicionamento. */
  items.sort(sortItems);
  const placed: Placed[] = [];
  for (const it of items) {
    if (input.executed.has(it.key)) continue;
    const s = it.start;
    const e = s + it.duration;
    if (it.fixed && s < floor) {
      // Horário fixo já passou (ou ocupado por atividade em andamento).
      if (e > floor && it.conflict === 'shorten' && e - floor >= it.minUseful) {
        placed.push({ start: floor, end: e, item: { ...it, adaptation: it.adaptation || 'Encurtada (horário em andamento)' }, productivity: 1, secondary: false });
      } else if (s >= from || input.busyUntil > s) skip(it.key, it.sourceKind, it.sourceId, s < from ? 'Horário já passou' : 'Conflito com atividade em andamento', 'missed');
      continue;
    }
    if (it.fixed) {
      const hit = overlapsAny(placed, s, e);
      if (!hit) {
        placed.push({ start: s, end: e, item: it, productivity: 1, secondary: false });
        continue;
      }
      if (it.secondary && hit.start <= s && hit.end >= e && multitaskCompatible(hit.item.activity, it.activity)) {
        placed.push({ start: s, end: e, item: it, productivity: SchedulingRules.secondaryProductivity, secondary: true });
        continue;
      }
      // Sem reagendamento automático, "reagendar" não move nem adia: a ocorrência é perdida.
      const noMove = it.pinned && it.conflict === 'reschedule';
      const res = (noMove ? null : resolveConflict(it, placed, floor, dayEnd)) ?? placeAsSecondary(pin(it), placed, floor);
      if (res) placed.push(res);
      else
        skip(it.key, it.sourceKind, it.sourceId, `Conflito com “${hit.item.label}”${noMove ? ` — ${AUTOMATION_OFF_REASON.reschedule}` : ''}`,
          it.conflict === 'ask' ? 'ask' : it.conflict === 'reschedule' && !noMove ? 'rescheduled' : 'missed');
      continue;
    }
    // Flexível: horário preferido dentro da janela; senão a lacuna mais próxima (se a Automação permitir).
    const target = pin(it);
    const res = placeFlexible(target, placed, floor, dayEnd) ?? placeAsSecondary(target, placed, floor);
    if (res) placed.push(res);
    else {
      const reason = it.pinned ? `${it.start + it.duration <= floor ? 'Horário preferido já passou' : 'Horário preferido ocupado'} — ${AUTOMATION_OFF_REASON.reschedule}` : 'Sem tempo livre suficiente no dia';
      skip(it.key, it.sourceKind, it.sourceId, reason, it.whenFree ? 'not-today' : it.conflict === 'ask' ? 'ask' : 'missed');
    }
  }

  /* Revisão automática (Automação → Consolidar conhecimentos): uma por dia, só em lacuna livre. */
  const reviewKey = `c:${dayIndex}`;
  const review =
    auto.consolidate && !input.executed.has(reviewKey) && hasPendingConsolidation(mech) && !placed.some((p) => p.item.activity.engine.kind === 'consolidate')
      ? findTimeActivity('review')
      : undefined;
  if (review) {
    const R = AutomationRules.autoReview;
    const busy = [...placed, ...(input.occupied ?? []).map((o) => ({ start: o.start, end: o.end, secondary: false }))];
    const gap = gapsIn(busy, Math.max(floor, dayStart + R.windowStartMinute), dayStart + R.windowEndMinute).find(([gs, ge]) => ge - gs >= R.minutes);
    if (gap) {
      placed.push({
        start: gap[0], end: gap[0] + R.minutes, productivity: 1, secondary: false,
        item: {
          key: reviewKey, sourceKind: 'automation', sourceId: 'auto-review', activity: review, start: gap[0], duration: R.minutes, fixed: false, priority: 'optional',
          windowStart: gap[0], windowEnd: gap[0] + R.minutes, minUseful: R.minutes, divisible: false, conflict: 'skip', secondary: false, intensity: 'light',
          training: { quality: R.quality, guidance: 'none', resources: 'basic', environment: 'normal', methodId: null, subject: null },
          projectIds: [], adaptation: '', label: 'Revisão automática', whenFree: false, pinned: false,
        },
      });
    }
  }

  /* Tempo livre nas lacunas. */
  const free = findTimeActivity('free-time');
  const segments: PlannedSegment[] = placed.map((p) => toSegment(p, ctx.locationId));
  if (free) {
    // Lacunas desde o início planejável (inclusive entre segmentos pendentes herdados).
    const busy = [...placed, ...(input.occupied ?? []).map((o) => ({ start: o.start, end: o.end, secondary: false }))];
    for (const [gs, ge] of gapsIn(busy, from, dayEnd)) {
      if (ge - gs < 1) continue;
      segments.push({
        key: `f:${gs}`, sourceKind: 'free', sourceId: '', activityId: free.id, start: gs, end: ge, intensity: 'light', productivity: 1, locationId: ctx.locationId,
        training: null, projectIds: [], secondary: false, adaptation: '',
      });
    }
  }
  segments.sort((a, b) => a.end - b.end || a.start - b.start || (a.key < b.key ? -1 : 1));
  return { day: dayIndex, planVersion: state.planVersion, keepRoutines: input.keepRoutines, segments, unplaced, locationId: ctx.locationId, context: ctx };
}

function appointmentItem(a: Appointment, activity: TimeActivityDefinition, pinned: boolean): Item {
  return {
    key: `a:${a.id}`, sourceKind: 'appointment', sourceId: a.id, activity, start: a.start, duration: a.durationMinutes, fixed: a.fixed, priority: a.priority,
    windowStart: a.start - (a.fixed ? 0 : 180), windowEnd: a.start + a.durationMinutes + (a.fixed ? 0 : 180), minUseful: a.fixed ? a.durationMinutes : Math.min(a.durationMinutes, 30),
    divisible: false, conflict: a.fixed ? 'skip' : 'reschedule', secondary: a.secondary, intensity: a.intensity,
    training: activity.engine.kind === 'train' ? { quality: 'adequate', guidance: activity.bucket === 'class' ? 'teacher' : 'none', resources: 'basic', environment: 'normal', methodId: null, subject: null } : null,
    projectIds: [], adaptation: '', label: a.title, whenFree: false, pinned,
  };
}

function resolveConflict(it: Item, placed: readonly Placed[], floor: number, dayEnd: number): Placed | null {
  if (it.conflict === 'skip' || it.conflict === 'ask') return null;
  if (it.conflict === 'shorten') {
    const parts = gapsIn(placed, Math.max(floor, it.start), Math.min(dayEnd + 16 * 60, it.start + it.duration)).sort((a, b) => b[1] - b[0] - (a[1] - a[0]));
    const best = parts[0];
    if (best && best[1] - best[0] >= it.minUseful) return { start: best[0], end: best[1], item: { ...it, adaptation: it.adaptation || 'Encurtada por conflito' }, productivity: 1, secondary: false };
    return null;
  }
  // reagendar no mesmo dia, o mais perto possível do horário original.
  return placeFlexible({ ...it, windowStart: floor, windowEnd: dayEnd, adaptation: it.adaptation || 'Reagendada por conflito' }, placed, floor, dayEnd);
}

function placeFlexible(it: Item, placed: readonly Placed[], floor: number, dayEnd: number): Placed | null {
  const ws = Math.max(floor, it.windowStart);
  const we = Math.min(dayEnd, it.windowEnd);
  if (we <= ws) return null;
  const gaps = gapsIn(placed, ws, we);
  const fits = gaps
    .map(([gs, ge]) => ({ gs, ge, s: Math.min(Math.max(it.start, gs), ge - it.duration) }))
    .filter((g) => g.ge - g.gs >= it.duration)
    .sort((a, b) => Math.abs(a.s - it.start) - Math.abs(b.s - it.start) || a.s - b.s);
  const best = fits[0];
  if (best) return { start: best.s, end: best.s + it.duration, item: it, productivity: 1, secondary: false };
  if (it.divisible || it.conflict === 'shorten') {
    const big = [...gaps].sort((a, b) => b[1] - b[0] - (a[1] - a[0]) || a[0] - b[0])[0];
    if (big && big[1] - big[0] >= it.minUseful) return { start: big[0], end: big[1], item: { ...it, adaptation: it.adaptation || 'Encurtada para caber no dia' }, productivity: 1, secondary: false };
  }
  return null;
}

/** Último recurso: realizar como atividade secundária dentro de uma anfitriã compatível (ex.: refeição na viagem). */
function placeAsSecondary(it: Item, placed: readonly Placed[], floor: number): Placed | null {
  if (!it.activity.canBeSecondary) return null;
  for (const host of placed) {
    if (host.secondary || !multitaskCompatible(host.item.activity, it.activity)) continue;
    const s = Math.max(host.start, floor, Math.min(Math.max(it.start, it.windowStart), host.end - it.duration));
    if (s >= host.start && s + it.duration <= host.end && s >= it.windowStart && s + it.duration <= it.windowEnd)
      return { start: s, end: s + it.duration, item: { ...it, adaptation: it.adaptation || `Junto com ${host.item.label.toLowerCase()}` }, productivity: SchedulingRules.secondaryProductivity, secondary: true };
  }
  return null;
}

function toSegment(p: Placed, locationId: string): PlannedSegment {
  return {
    key: p.item.key, sourceKind: p.item.sourceKind, sourceId: p.item.sourceId, activityId: p.item.activity.id, start: p.start, end: p.end, intensity: p.item.intensity,
    productivity: p.productivity, locationId, training: p.item.training, projectIds: p.item.projectIds, secondary: p.secondary, adaptation: p.item.adaptation.slice(0, 160),
  };
}

/* ---------- Orçamento diário e sobrecarga ---------- */

export interface DailyBudget {
  totalMinutes: number;
  byBucket: Record<string, number>;
  demandingMinutes: number;
  sleepMinutes: number;
  sleepNeedMinutes: number;
  freeMinutes: number;
  overloaded: boolean;
  warnings: string[];
}

/**
 * Orçamento de um plano: minutos por categoria DENTRO do dia (nunca mais que 24 h), sobrecarga e
 * sono insuficiente. O sono considerado é o da noite que começa neste dia (inteiro, mesmo que
 * termine no dia seguinte). Nenhum tempo é inventado.
 */
export function dailyBudget(plan: Pick<DayPlan, 'segments' | 'day'>, sleepNeedMin: number): DailyBudget {
  const dayStart = plan.day * DAY;
  const dayEnd = dayStart + DAY;
  const byBucket: Record<string, number> = {};
  let demanding = 0;
  let sleep = 0;
  let total = 0;
  for (const s of plan.segments) {
    if (s.secondary) continue;
    const a = findTimeActivity(s.activityId);
    const min = Math.max(0, Math.min(s.end, dayEnd) - Math.max(s.start, dayStart));
    total += min;
    const b = a?.bucket ?? 'other';
    byBucket[b] = (byBucket[b] ?? 0) + min;
    if (a && (a.attention === 'full' || a.physical === 2 || a.magical === 2)) demanding += min;
    if (a?.engine.kind === 'sleep' && s.start >= dayStart && s.start < dayEnd) sleep += s.end - s.start;
  }
  const warnings: string[] = [];
  const overloaded = demanding > SchedulingRules.overloadDemandingHours * 60;
  if (overloaded) warnings.push(`Sobrecarga: ${Math.round(demanding / 60)} h de atividades exigentes (limite recomendado ${SchedulingRules.overloadDemandingHours} h).`);
  if (sleep < sleepNeedMin) warnings.push(`Sono planejado (${Math.round((sleep / 60) * 10) / 10} h) abaixo da necessidade (${Math.round((sleepNeedMin / 60) * 10) / 10} h).`);
  if ((byBucket.meals ?? 0) < NeedsRules.meals.perDay * 15) warnings.push('Poucas refeições planejadas.');
  return { totalMinutes: total, byBucket, demandingMinutes: demanding, sleepMinutes: sleep, sleepNeedMinutes: sleepNeedMin, freeMinutes: byBucket.free ?? 0, overloaded, warnings };
}
