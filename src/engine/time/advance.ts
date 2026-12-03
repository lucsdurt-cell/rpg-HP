/**
 * Avanço do tempo (etapa 4) — orientado a eventos, em passos seguros e determinístico.
 *
 * O relógio só anda processando: cada JANELA vai do instante atual até o próximo ponto
 * relevante (fim do dia, alvo, acontecimento, expiração ou compromisso que pede confirmação).
 * Em cada janela os segmentos do plano do dia que terminam até o fim da janela são aplicados
 * em um único comando `time-block` (executeCommand). Segmentos em andamento ficam pendentes e
 * são aplicados inteiros ao terminar — por isso avançar 15 min × 96 ou 1 dia de uma vez produz
 * o MESMO resultado quando nada muda no meio.
 *
 * Avanços longos usam BLOCOS AGRUPADOS: uma semana representativa real + extrapolação pela
 * curva exata (sem atravessar acontecimentos, compromissos, mudanças de fase acadêmica,
 * aniversários ou estágios de projeto), com mudança máxima de 0,5% por bloco.
 *
 * Políticas (detalhada, equilibrada, acelerada, personalizada) mudam APENAS quando parar e o
 * nível de detalhe do relatório — a mecânica é idêntica.
 */
import { ATTRIBUTE_IDS, type AttributeId } from '@/types/creationEnums';
import type { GameDate } from '@/types/domain';
import { FIXED_SCALE } from '@/data/rules/mechanicsRules';
import { NeedsRules, RELEVANCE_ORDER, TimeAdvanceRules, type Relevance } from '@/data/rules/timeRules';
import { findTimeActivity } from '@/data/time/activityCatalog';
import { findLocation } from '@/data/time/locations';
import type { CharacterMechanics } from '@/services/validation/mechanicsSchemas';
import type {
  AdvanceOperation,
  CharacterTimeProfile,
  PeriodReport,
  PlannedSegment,
  RoutineDefinition,
  ScheduledEvent,
  StopCategory,
  TimeAdvanceInterruption,
  TimeAdvanceRequest,
  TimeState,
} from '@/services/validation/timeSchemas';
import type { EngineCharacter } from '@/engine/mechanics/character';
import { executeCommand } from '@/engine/mechanics/commands';
import { rankView } from '@/engine/mechanics/ranks';
import { extrapolate } from '@/engine/mechanics/simulation';
import { energyMax, energyState, healthState } from '@/engine/mechanics/vitals';
import { occurrenceOn } from '@/engine/scheduler/recurrence';
import { checkRoutine, conditionEnv, needsConfirmation, planDay } from '@/engine/scheduler/planner';
import { applyBlock, degradeQuality, type BlockResult, type TimeBlockStep } from './apply';
import { ageInYears } from './age';
import { dateOf, dayIndexOf, formatMinute, startOfNextDay } from './calendar';
import { dayContext, sleepNeedHours, type TimeCharacter } from './context';
import { busyWith, continueBlockReason, openRequiredDecision, profileOf } from './current';
import { addDuration } from './duration';
import { nextPeriodStart } from './dayPeriods';
import { dependencyStatus, EVENT_CATEGORY, isVisibleToPlayer, nextEvent, prerequisitesMet, queueBetween, shouldStop } from './events';
import {
  addBuckets,
  addContributions,
  addGains,
  addSummary,
  attrVector,
  bumpRoutine,
  emptyDayLog,
  investProject,
  newReport,
  projectBlocker,
  pushSeries,
  pushTimeline,
  reportEvent,
  reportNote,
  reportRoutine,
  routineNote,
  splitProjectMinutes,
} from './ledger';

const DAY = 1440;
const WEEK = 7 * DAY;

/** Motivo exibido quando um acontecimento oculto e crítico interrompe o avanço (sem spoilers). */
export const SECRET_EVENT_REASON = 'Acontecimento inesperado';

export interface TimeSim {
  time: TimeState;
  char: EngineCharacter;
  tc: TimeCharacter;
}

export interface BlockCommandInput {
  operationId: string;
  label: string;
  steps: TimeBlockStep[];
  repeatWeeks: number;
}

export type CommitFn = (c: EngineCharacter, cmd: BlockCommandInput, worldDate: GameDate) => { ok: true; mechanics: CharacterMechanics; result: BlockResult } | { ok: false; message: string };

/** Execução REAL: passa pelo executeCommand (validação, idempotência, eventos, integridade). */
export const committedExecutor: CommitFn = (c, cmd, worldDate) => {
  const r = executeCommand(c, { type: 'time-block', ...cmd }, { worldDate }, 'engine');
  if (!r.ok) return { ok: false, message: r.message };
  return { ok: true, mechanics: r.mechanics, result: r.result as BlockResult };
};

/** Execução de RASCUNHO (pré-visualização e semana representativa): mesma função, sem registro. */
export const scratchExecutor: CommitFn = (c, cmd, worldDate) => {
  const out = applyBlock(c, cmd.steps, cmd.repeatWeeks, cmd.operationId, { worldDate });
  return { ok: true, mechanics: out.mechanics, result: out.result };
};

export interface Notice {
  at: number;
  category: StopCategory | 'critical';
  relevance: Relevance;
  reason: string;
  eventId: string | null;
  decisionId: string | null;
  mode: ScheduledEvent['interruption'];
}

export { profileOf, busyWith, continueBlockReason, openRequiredDecision };

const setProfile = (t: TimeState, p: CharacterTimeProfile): TimeState => ({ ...t, profiles: t.profiles.map((x) => (x.characterId === p.characterId ? p : x)) });
const worldDateOf = (m: number): GameDate => dateOf(m);

/* ---------- Alvo do avanço ---------- */

export function resolveTarget(sim: TimeSim, req: Pick<TimeAdvanceRequest, 'target'> & Partial<Pick<TimeAdvanceRequest, 'keepRoutines'>>): { ok: true; at: number } | { ok: false; message: string } {
  const t = sim.time;
  const now = t.clock.now;
  const max = addDuration(now, { amount: TimeAdvanceRules.maxYearsPerRequest, unit: 'year' });
  const tg = req.target;
  let at: number | null = null;
  try {
    switch (tg.kind) {
      case 'duration':
        at = addDuration(now, { amount: tg.amount, unit: tg.unit });
        break;
      case 'until':
        at = tg.at;
        break;
      case 'next-period':
        at = nextPeriodStart(now);
        break;
      case 'tomorrow':
        at = startOfNextDay(now) + NeedsRules.defaultWakeMinute;
        break;
      case 'next-event': {
        const e = nextEvent(t, profileOf(t, sim.tc.id), sim.tc, now, addDuration(now, { amount: 10, unit: 'year' }), true);
        if (!e) return { ok: false, message: 'Nenhum acontecimento visível nos próximos 10 anos.' };
        at = e.at;
        break;
      }
      case 'next-activity': {
        const next = nextActivityStart(sim, req.keepRoutines ?? true);
        if (next === null) return { ok: false, message: 'Nenhuma atividade programada nos próximos 30 dias.' };
        at = next;
        break;
      }
      case 'next-appointment': {
        const next = nextAppointmentStart(sim);
        if (next === null) return { ok: false, message: 'Nenhum compromisso marcado à frente.' };
        at = next;
        break;
      }
      case 'next-goal':
        at = addDuration(now, { amount: tg.maxYears, unit: 'year' });
        break;
      case 'next-important':
        at = addDuration(now, { amount: 10, unit: 'year' });
        break;
    }
  } catch {
    return { ok: false, message: 'Destino fora do calendário suportado.' };
  }
  if (at === null || at <= now) return { ok: false, message: 'O destino precisa estar no futuro.' };
  if (at > max) return { ok: false, message: `Limite de ${TimeAdvanceRules.maxYearsPerRequest} anos por avanço.` };
  return { ok: true, at };
}

/** Início do próximo compromisso do personagem ainda por acontecer (planejado ou confirmado), ou null. */
export function nextAppointmentStart(sim: TimeSim): number | null {
  const now = sim.time.clock.now;
  let best: number | null = null;
  for (const a of sim.time.appointments)
    if (a.characterId === sim.tc.id && (a.status === 'planned' || a.status === 'confirmed') && a.start > now && (best === null || a.start < best)) best = a.start;
  return best;
}

/** Início da próxima atividade não livre (plano em cache, depois previsão dos dias seguintes). */
export function nextActivityStart(sim: TimeSim, keepRoutines = true): number | null {
  const t = sim.time;
  const now = t.clock.now;
  const profile = profileOf(t, sim.tc.id);
  for (let d = dayIndexOf(now); d < dayIndexOf(now) + 30; d++) {
    const plan =
      t.dayPlan && t.dayPlan.day === d && t.dayPlan.planVersion === t.planVersion && t.dayPlan.keepRoutines === keepRoutines
        ? t.dayPlan
        : planDay({ state: t, profile, ch: sim.tc, mech: sim.char, dayIndex: d, from: Math.max(now, d * DAY), busyUntil: 0, executed: new Set(t.dayLog.executed), keepRoutines });
    const s = plan.segments.filter((x) => x.sourceKind !== 'free' && x.start > now).sort((a, b) => a.start - b.start)[0];
    if (s) return s.start;
  }
  return null;
}

/* ---------- Plano do dia ---------- */

export function ensurePlan(sim: TimeSim, keepRoutines: boolean): TimeSim {
  let t = sim.time;
  const now = t.clock.now;
  const day = dayIndexOf(now);
  if (t.dayLog.day !== day) t = { ...t, dayLog: emptyDayLog(day, now) };
  // O plano em cache vale enquanto nada mudar — inclusive a opção "manter rotinas" do avanço.
  const valid = t.dayPlan && t.dayPlan.day === day && t.dayPlan.planVersion === t.planVersion && t.dayPlan.keepRoutines === keepRoutines;
  if (valid) return { ...sim, time: t };
  let pending = [...t.pendingSegments];
  if (t.dayPlan && t.dayPlan.day === day) {
    // Plano invalidado no meio do dia: atividades em andamento continuam (inteiras); o tempo
    // livre em andamento é encerrado agora (o restante será replanejado).
    const executed = new Set(t.dayLog.executed);
    for (const s of t.dayPlan.segments) {
      if (executed.has(s.key) || pending.some((p) => p.key === s.key) || !(s.start < now && s.end > now)) continue;
      pending.push(s.sourceKind === 'free' ? { ...s, end: now } : s);
    }
  }
  pending = pending.filter((p) => p.end > p.start);
  const busy = pending.filter((p) => p.sourceKind !== 'free' && !p.secondary);
  const busyUntil = busy.reduce((m, p) => Math.max(m, p.end), 0);
  const executed = new Set([...t.dayLog.executed, ...pending.map((p) => p.key)]);
  const occupied = pending.filter((p) => !p.secondary).map((p) => ({ start: p.start, end: p.end }));
  const plan = planDay({ state: t, profile: profileOf(t, sim.tc.id), ch: sim.tc, mech: sim.char, dayIndex: day, from: now, busyUntil, occupied, executed, keepRoutines });
  const { context: _ctx, ...stored } = plan;
  void _ctx;
  return { ...sim, time: { ...t, pendingSegments: pending, dayPlan: stored } };
}

/* ---------- Janela ---------- */

export interface WindowResult {
  sim: TimeSim;
  notices: Notice[];
  error: string | null;
  steps: TimeBlockStep[];
}

const bySegEnd = (a: PlannedSegment, b: PlannedSegment) => a.end - b.end || a.start - b.start || (a.key < b.key ? -1 : a.key > b.key ? 1 : 0);

function ageOn(tc: TimeCharacter, day: number): number | null {
  if (!tc.birthDate) return null;
  return ageInYears(tc.birthDate, dateOf(day * DAY));
}

/**
 * Bloqueios de projetos (dependências não concluídas, conhecimento ou recursos ausentes): um
 * projeto bloqueado não recebe esforço — o tempo da atividade continua contando para ela, mas
 * nunca vira progresso falso. O desbloqueio é automático quando a causa desaparece.
 */
function refreshProjects(sim: TimeSim): TimeSim {
  const t = sim.time;
  if (!t.projects.some((p) => p.characterId === sim.tc.id && (p.status === 'active' || p.status === 'blocked'))) return sim;
  const now = t.clock.now;
  const ctx = dayContext(t, profileOf(t, sim.tc.id), sim.tc, dayIndexOf(now));
  const env = conditionEnv(sim.char, ctx);
  const changes: string[] = [];
  const projects = t.projects.map((p) => {
    if (p.characterId !== sim.tc.id || (p.status !== 'active' && p.status !== 'blocked')) return p;
    const reason = projectBlocker(p, t.projects, env.knowledge, ctx.resources);
    if (p.status === 'active' && reason) {
      changes.push(`Projeto bloqueado: ${p.name} — ${reason}`);
      return { ...p, status: 'blocked' as const, statusReason: reason.slice(0, 200), blockers: [{ id: `b-${now}`, reason: reason.slice(0, 200), since: now }], history: [...p.history, { at: now, text: `Bloqueado: ${reason}`.slice(0, 200) }].slice(-30), version: p.version + 1 };
    }
    if (p.status === 'blocked' && !reason) {
      changes.push(`Projeto desbloqueado: ${p.name}`);
      return { ...p, status: 'active' as const, statusReason: '', blockers: [], history: [...p.history, { at: now, text: 'Desbloqueado' }].slice(-30), version: p.version + 1 };
    }
    return p;
  });
  if (!changes.length) return sim;
  let next: TimeState = { ...t, projects };
  for (const text of changes) next = pushTimeline(next, { at: now, category: 'projects', text, milestone: false });
  return { ...sim, time: next };
}

export function processWindow(sim0: TimeSim, to: number, commit: CommitFn, opts: { keepRoutines: boolean; reportId: string | null }): WindowResult {
  let sim = refreshProjects(ensurePlan(sim0, opts.keepRoutines));
  let t = sim.time;
  const now = t.clock.now;
  const day = dayIndexOf(now);
  const dayEnd = (day + 1) * DAY;
  const plan = t.dayPlan;
  if (!plan) return { sim: sim0, notices: [], error: 'Plano do dia indisponível.', steps: [] };
  const executed = new Set(t.dayLog.executed);
  const pendingKeys = new Set(t.pendingSegments.map((p) => p.key));
  // O plano nunca posiciona segmentos antes do instante em que foi criado, então todo segmento
  // não executado que TERMINA até o fim da janela é aplicado inteiro — inclusive os que já
  // estavam em andamento no início da janela (avanços curtos repetidos ≡ um avanço longo).
  const due = [
    ...t.pendingSegments.filter((s) => s.end <= to),
    ...plan.segments.filter((s) => !executed.has(s.key) && !pendingKeys.has(s.key) && s.end <= to),
  ].sort(bySegEnd);
  const all = [...t.pendingSegments, ...plan.segments];
  const secondaryHours = (host: PlannedSegment) =>
    host.secondary ? 0 : all.filter((s) => s.secondary && s.start >= host.start && s.end <= host.end).reduce((sum, s) => sum + ((s.end - s.start) / 60) * s.productivity, 0);

  let profile = profileOf(t, sim.tc.id);
  const needMin = Math.round(sleepNeedHours(profile, ageOn(sim.tc, day)) * 60);
  const penalty = NeedsRules.nutrition.restQualityPenalty[profile.nutrition];
  let debt = profile.sleepDebtMinutes;
  let lastSleepEnd = profile.lastSleepEndAt;
  let meals = 0;
  const steps: TimeBlockStep[] = [];
  for (const s of due) {
    const def = findTimeActivity(s.activityId);
    const dur = (s.end - s.start) / 60;
    const hours = s.secondary ? dur * s.productivity : Math.max(0, dur - secondaryHours(s));
    const bed = (findLocation(s.locationId)?.provides ?? []).includes('bed');
    const restQuality = def?.engine.kind === 'sleep' ? degradeQuality(bed ? 'good' : 'poor', penalty) : degradeQuality('adequate', penalty);
    steps.push({
      kind: 'segment', key: s.key, activityId: s.activityId, hours: Math.min(24, hours), passHours: Math.min(24, hours), intensity: s.intensity, restQuality,
      training: s.training ? { ...s.training } : null,
    });
    if (def?.engine.kind === 'sleep') {
      const mins = s.end - s.start;
      if (mins >= 180) {
        debt = Math.max(0, Math.min(NeedsRules.sleepDebt.max * 60, debt + needMin - mins));
        lastSleepEnd = s.end;
      } else debt = Math.max(0, debt - mins);
    }
    if (def?.engine.kind === 'meal') meals += 1;
  }
  const isDayEnd = to === dayEnd;
  let nutrition = profile.nutrition;
  let missedMeals = profile.missedMeals;
  if (isDayEnd) {
    // Noite sem sono principal: a necessidade do dia vira dívida.
    while (to - lastSleepEnd > 26 * 60) {
      debt = Math.min(NeedsRules.sleepDebt.max * 60, debt + needMin);
      lastSleepEnd += DAY;
    }
    const expected = Math.round((NeedsRules.meals.perDay * (to - t.dayLog.coveredFrom)) / DAY);
    const missed = Math.max(0, expected - (t.dayLog.meals + meals));
    missedMeals = missed > 0 ? Math.min(1000, missedMeals + missed) : Math.max(0, missedMeals - NeedsRules.nutrition.recoveryPerFedDay);
    nutrition = missedMeals >= NeedsRules.nutrition.starvingAfterMissedMeals ? 'starving' : missedMeals >= NeedsRules.nutrition.underfedAfterMissedMeals ? 'underfed' : 'fed';
    steps.push({ kind: 'day-end', day, sleepDebtMinutes: debt, nutrition });
  }

  const before = sim.char;
  let mechanics = before.mechanics;
  let result: BlockResult = { steps: [], repeatWeeks: 1, trainedMinutes: 0 };
  if (steps.length) {
    const out = commit(before, { operationId: `tb-${t.seq}`, label: `Calendário: ${formatMinute(now)} → ${formatMinute(to)}`.slice(0, 120), steps, repeatWeeks: 1 }, worldDateOf(now));
    if (!out.ok) return { sim: sim0, notices: [], error: out.message, steps };
    mechanics = out.mechanics;
    result = out.result;
  }
  const char: EngineCharacter = { ...before, mechanics };
  const notices: Notice[] = [];
  let report = opts.reportId ? t.reports.find((r) => r.id === opts.reportId) ?? null : null;

  /* Contabilidade por segmento. */
  const dayLog = { ...t.dayLog, executed: [...t.dayLog.executed] };
  let routines = [...t.routines];
  let appointments = [...t.appointments];
  let projects = [...t.projects];
  due.forEach((s, i) => {
    const r = result.steps[i];
    const def = findTimeActivity(s.activityId);
    const minutes = s.end - s.start;
    const failed = r?.failed ?? null;
    dayLog.executed.push(s.key);
    if (!s.secondary) dayLog.minutesByBucket = addBuckets(dayLog.minutesByBucket, { [def?.bucket ?? 'other']: minutes });
    if (r) dayLog.gainsUnits = addGains(dayLog.gainsUnits, r.gains);
    if (def?.engine.kind === 'sleep') dayLog.sleepMinutes += minutes;
    if (def?.engine.kind === 'meal') dayLog.meals += 1;
    if (report) {
      if (r) report = addContributions(report, s.activityId, r.gains);
      if (!s.secondary) report = { ...report, minutesByBucket: addBuckets(report.minutesByBucket, { [def?.bucket ?? 'other']: minutes }) };
      if (s.adaptation) report = reportNote(report, 'adaptations', s.start, `${def?.label ?? s.activityId}: ${s.adaptation}`);
    }
    if (s.sourceKind === 'routine' || s.sourceKind === 'need') {
      routines = routines.map((rt) => {
        if (rt.id !== s.sourceId) return rt;
        const backlog = s.key.startsWith('b:');
        const next = bumpRoutine(
          rt.status === 'blocked' && !failed
            ? { ...rt, backlogMinutes: backlog ? 0 : rt.backlogMinutes, status: 'active', statusReason: '', statusSince: s.start, statusBy: 'engine' }
            : { ...rt, backlogMinutes: backlog ? 0 : rt.backlogMinutes },
          failed ? { planned: backlog ? 0 : 1, missed: 1 } : { planned: backlog ? 0 : 1, done: 1, minutes },
          s.end,
          failed ? `Não realizada (${failed})` : s.adaptation ? `Realizada com adaptação: ${s.adaptation}` : 'Realizada',
        );
        return next;
      });
      if (report) report = reportRoutine(report, s.sourceId, failed ? { planned: s.key.startsWith('b:') ? 0 : 1, missed: 1 } : { planned: s.key.startsWith('b:') ? 0 : 1, done: 1, minutes });
      if (failed && report) report = reportNote(report, 'missed', s.start, `${def?.label ?? s.activityId}: não realizada (${failed})`);
    }
    if (s.sourceKind === 'appointment') appointments = appointments.map((a) => (a.id === s.sourceId ? { ...a, status: failed ? 'missed' : 'done', statusReason: failed ?? '', version: a.version + 1 } : a));
    for (const [pid, mins] of failed ? [] : splitProjectMinutes(s, projects)) {
      const p = projects.find((x) => x.id === pid);
      if (!p) continue;
      const res = investProject(p, mins, s.end);
      projects = projects.map((x) => (x.id === pid ? res.project : x));
      if (report) {
        const row = report.projects[pid] ?? { minutes: 0, statusBefore: p.status, statusAfter: p.status };
        report = { ...report, projects: { ...report.projects, [pid]: { ...row, minutes: row.minutes + mins, statusAfter: res.project.status } } };
      }
      for (const st of res.stagesDone) notices.push({ at: s.end, category: 'projects', relevance: 'relevant', reason: `${p.name}: estágio “${st}” concluído`, eventId: null, decisionId: null, mode: 'policy' });
      if (res.completed) notices.push({ at: s.end, category: 'projects', relevance: 'important', reason: `Projeto concluído: ${p.name}`, eventId: null, decisionId: null, mode: 'policy' });
    }
  });

  profile = { ...profile, sleepDebtMinutes: debt, lastSleepEndAt: lastSleepEnd, nutrition, missedMeals };
  t = setProfile({ ...t, dayLog, routines, appointments, projects, pendingSegments: t.pendingSegments.filter((p) => p.end > to), clock: { ...t.clock, now: to }, seq: t.seq + 1 }, profile);
  if (report) {
    const rank = rankView(char);
    report = {
      ...report, end: to, attrEnd: attrVector(mechanics), rankAfter: rank.consolidated,
      vitalsEnd: { energy: mechanics.vitals.energyCenti / 100, fatigue: Math.max(mechanics.vitals.fatigue.physical, mechanics.vitals.fatigue.mental, mechanics.vitals.fatigue.magical) / 100 },
    };
    t = { ...t, reports: t.reports.map((r) => (r.id === report?.id ? report : r)) };
  }
  sim = { ...sim, time: t, char };

  /* Objetivos, riscos e rank. */
  const objectives = checkObjectives(sim, to);
  sim = objectives.sim;
  notices.push(...objectives.notices);
  notices.push(...riskNotices(before, char, to));
  const rb = rankView(before);
  const ra = rankView(char);
  if (ra.numeric !== rb.numeric || ra.consolidated !== rb.consolidated) {
    const text = ra.consolidated !== rb.consolidated ? `Rank consolidado: ${rb.consolidated} → ${ra.consolidated}` : `Faixa numérica: ${rb.numeric} → ${ra.numeric}`;
    notices.push({ at: to, category: 'rank', relevance: 'important', reason: text, eventId: null, decisionId: null, mode: 'policy' });
    sim = { ...sim, time: pushTimeline(sim.time, { at: to, category: 'rank', text, milestone: true }) };
  }

  if (isDayEnd) sim = closeDay(sim, opts.reportId);
  return { sim, notices, error: null, steps };
}

/**
 * Valor atual medido para um objetivo de rotina (mesma régua usada para decidir se foi
 * alcançado): atributo e conhecimento em pontos, horas dedicadas, etapas de projeto concluídas.
 */
export function objectiveValue(sim: Pick<TimeSim, 'time' | 'char'>, r: RoutineDefinition, o: RoutineDefinition['objectives'][number]): number {
  const m = sim.char.mechanics;
  if (o.kind === 'attribute') return (m.attributes[o.target as AttributeId]?.units ?? 0) / FIXED_SCALE;
  if (o.kind === 'hours') return r.stats.minutes / 60;
  if (o.kind === 'knowledge') return m.knowledge.filter((k) => k.area === o.target).reduce((b, k) => Math.max(b, (k.theoryUnits + k.practiceUnits) / 2 / FIXED_SCALE), 0);
  return sim.time.projects.find((p) => p.id === o.target)?.stages.filter((s) => s.done).length ?? 0;
}

function checkObjectives(sim: TimeSim, at: number): { sim: TimeSim; notices: Notice[] } {
  const notices: Notice[] = [];
  let changed = false;
  const routines = sim.time.routines.map((r) => {
    if (!r.objectives.some((o) => !o.reached)) return r;
    let status = r.status;
    let intensity = r.intensity;
    let statusReason = r.statusReason;
    const objectives = r.objectives.map((o) => {
      if (o.reached) return o;
      const value = objectiveValue(sim, r, o);
      if (value < o.value) return o;
      changed = true;
      notices.push({ at, category: 'goals', relevance: 'important', reason: `Objetivo alcançado — ${r.name}: ${o.label}`, eventId: null, decisionId: null, mode: o.onReached === 'ask' ? 'always' : 'policy' });
      if (o.onReached === 'end') {
        status = 'completed';
        statusReason = `Objetivo alcançado: ${o.label}`;
      } else if (o.onReached === 'reduce') intensity = intensity === 'extreme' ? 'intense' : intensity === 'intense' ? 'moderate' : 'light';
      return { ...o, reached: true, reachedAt: at };
    });
    let next: RoutineDefinition = {
      ...r, objectives, status, intensity, statusReason: statusReason.slice(0, 200), statusSince: status !== r.status ? at : r.statusSince,
      statusBy: status !== r.status ? ('engine' as const) : r.statusBy, version: r.version + 1,
    };
    for (const o of objectives) if (o.reached && o.reachedAt === at && !r.objectives.find((x) => x.id === o.id)?.reached) next = routineNote(next, at, `Objetivo alcançado: ${o.label}${status === 'completed' && r.status !== 'completed' ? ' — rotina concluída' : ''}`);
    return next;
  });
  if (!changed) return { sim, notices };
  let t: TimeState = { ...sim.time, routines, planVersion: sim.time.planVersion + 1 };
  for (const n of notices) t = pushTimeline(t, { at, category: 'routine-change', text: n.reason, milestone: true });
  return { sim: { ...sim, time: t }, notices };
}

function riskNotices(before: EngineCharacter, after: EngineCharacter, at: number): Notice[] {
  const out: Notice[] = [];
  const hs = healthState(after);
  if ((hs === 'critical' || hs === 'incapacitated') && healthState(before) !== hs)
    out.push({ at, category: 'critical', relevance: 'critical', reason: `Saúde em estado ${hs === 'critical' ? 'crítico' : 'de incapacitação'}`, eventId: null, decisionId: null, mode: 'always' });
  const severe = (c: EngineCharacter) => c.mechanics.vitals.injuries.filter((i) => i.severity === 'severe' || i.severity === 'critical').length;
  if (severe(after) > severe(before)) out.push({ at, category: 'critical', relevance: 'critical', reason: 'Ferimento grave', eventId: null, decisionId: null, mode: 'always' });
  if (energyState(after) === 'exhausted' && energyState(before) !== 'exhausted' && energyMax(after) > 0)
    out.push({ at, category: 'risk', relevance: 'important', reason: 'Energia esgotada', eventId: null, decisionId: null, mode: 'policy' });
  return out;
}

/** Fecha o dia: perdas/bloqueios/reagendamentos, retomadas automáticas, resumo e pendências. */
function closeDay(sim: TimeSim, reportId: string | null): TimeSim {
  let t = sim.time;
  const plan = t.dayPlan;
  const day = t.dayLog.day;
  const end = (day + 1) * DAY;
  const executed = new Set(t.dayLog.executed);
  let report = reportId ? t.reports.find((r) => r.id === reportId) ?? null : null;
  let routines = [...t.routines];
  let appointments = [...t.appointments];
  const dayRoutines: Record<string, { done: number; missed: number; rescheduled: number; minutes: number }> = {};
  const exceptions: string[] = [];
  for (const k of t.dayLog.executed) {
    // Ocorrência normal (r:) ou recuperação de uma adiada (b:): a recuperação conta como realizada,
    // sem nova "planejada" (a adiada já foi planejada uma vez) — nada é contado em dobro.
    const m = /^[rb]:(.+)@\d+$/.exec(k);
    if (m?.[1]) {
      const row = dayRoutines[m[1]] ?? { done: 0, missed: 0, rescheduled: 0, minutes: 0 };
      const seg = plan?.segments.find((s) => s.key === k) ?? t.pendingSegments.find((s) => s.key === k);
      dayRoutines[m[1]] = { ...row, done: row.done + 1, minutes: row.minutes + (seg ? seg.end - seg.start : 0) };
    }
  }
  for (const u of plan?.unplaced ?? []) {
    if (executed.has(u.key) || u.outcome === 'not-today') continue;
    const at = day * DAY;
    if (u.sourceKind === 'routine' || u.sourceKind === 'need') {
      const r = routines.find((x) => x.id === u.sourceId);
      if (!r) continue;
      const row = dayRoutines[r.id] ?? { done: 0, missed: 0, rescheduled: 0, minutes: 0 };
      const isBacklog = u.key.startsWith('b:');
      if (u.outcome === 'rescheduled' && !r.basic && !isBacklog) {
        const dur = Math.min(16 * 60, r.durationMinutes);
        routines = routines.map((x) => (x.id === r.id ? bumpRoutine({ ...x, backlogMinutes: dur }, { planned: 1, rescheduled: 1 }, at, `Adiada: ${u.reason}`) : x));
        dayRoutines[r.id] = { ...row, rescheduled: row.rescheduled + 1 };
        if (report) report = reportRoutine(reportNote(report, 'rescheduled', at, `${r.name}: ${u.reason}`), r.id, { planned: 1, rescheduled: 1 });
      } else if (u.outcome === 'blocked') {
        const injury = r.policies.suspendOnSevereInjury && u.reason.startsWith('Ferimento grave');
        const nextStatus = injury || r.policies.onConditionFail === 'suspend' ? 'suspended' : r.policies.onConditionFail === 'block' ? 'blocked' : r.status;
        routines = routines.map((x) =>
          x.id === r.id
            ? bumpRoutine(
                x.status === 'active' || x.status === 'blocked'
                  ? nextStatus !== x.status
                    ? routineNote(
                        { ...x, status: nextStatus, statusReason: u.reason, statusSince: at, statusBy: 'engine' },
                        at,
                        `${nextStatus === 'suspended' ? 'Suspensa' : 'Bloqueada'} pelo motor: ${u.reason} (retoma sozinha quando a causa desaparecer)`,
                      )
                    : x
                  : x,
                { planned: 1, blocked: 1 },
                at,
                `Bloqueada: ${u.reason}`,
              )
            : x,
        );
        dayRoutines[r.id] = { ...row, missed: row.missed + 1 };
        if (report) report = reportRoutine(reportNote(report, 'missed', at, `${r.name}: bloqueada (${u.reason})`), r.id, { planned: 1, blocked: 1 });
        exceptions.push(`${r.name}: ${u.reason}`);
      } else {
        routines = routines.map((x) => (x.id === r.id ? bumpRoutine(isBacklog ? { ...x, backlogMinutes: 0 } : x, { planned: isBacklog ? 0 : 1, missed: 1 }, at, `Perdida: ${u.reason}`) : x));
        dayRoutines[r.id] = { ...row, missed: row.missed + 1 };
        if (report) report = reportRoutine(reportNote(report, 'missed', at, `${r.name}: ${u.reason}`), r.id, { planned: isBacklog ? 0 : 1, missed: 1 });
        exceptions.push(`${r.name}: ${u.reason}`);
      }
    } else if (u.sourceKind === 'appointment') {
      appointments = appointments.map((a) => (a.id === u.sourceId && (a.status === 'planned' || a.status === 'confirmed') ? { ...a, status: u.outcome === 'blocked' ? 'blocked' : 'missed', statusReason: u.reason, version: a.version + 1 } : a));
      if (report) report = reportNote(report, 'missed', at, `Compromisso: ${u.reason}`);
      exceptions.push(`Compromisso: ${u.reason}`);
    } else if (report) report = reportNote(report, 'missed', at, u.reason);
  }
  // Retomada automática: suspensas PELO MOTOR voltam quando a causa desaparece (ferimento sarou,
  // condição/local/recurso atendidos no dia seguinte). Pausadas, suspensas pelo jogador,
  // concluídas e ABANDONADAS nunca são retomadas automaticamente.
  const resumed: string[] = [];
  if (routines.some((r) => r.status === 'suspended' && r.statusBy === 'engine')) {
    const nextCtx = dayContext(t, profileOf(t, sim.tc.id), sim.tc, day + 1);
    const nextEnv = conditionEnv(sim.char, nextCtx);
    routines = routines.map((r) => {
      if (r.status !== 'suspended' || r.statusBy !== 'engine') return r;
      const activity = findTimeActivity(r.activityId);
      if (!activity || checkRoutine(r, activity, nextEnv, nextCtx).problem) return r;
      resumed.push(r.name);
      return routineNote({ ...r, status: 'active', statusReason: '', statusSince: end, statusBy: 'engine', version: r.version + 1 }, end, `Retomada automaticamente (causa resolvida: ${r.statusReason || 'condição atendida'})`);
    });
  }
  // Segmentos que terminam depois da meia-noite (atravessam o dia ou foram encurtados para a
  // madrugada seguinte) continuam pendentes e são aplicados inteiros ao terminar.
  const carry = (plan?.segments ?? []).filter((s) => !executed.has(s.key) && s.end > end && !t.pendingSegments.some((p) => p.key === s.key));
  t = {
    ...t,
    routines,
    appointments,
    reports: report ? t.reports.map((r) => (r.id === report?.id ? report : r)) : t.reports,
    pendingSegments: [...t.pendingSegments, ...carry].slice(-40),
  };
  for (const name of resumed) t = pushTimeline(t, { at: end, category: 'routine-change', text: `Rotina retomada automaticamente: ${name}`, milestone: false });
  t = addSummary(t, {
    id: `d-${day}`, scale: 'day', start: day * DAY, end, minutesByBucket: t.dayLog.minutesByBucket, gainsUnits: t.dayLog.gainsUnits, routines: dayRoutines,
    events: t.dayLog.events, exceptions: exceptions.slice(0, 10).map((e) => e.slice(0, 160)),
  });
  if (dateOf(end).day === 1) t = pushSeries(t, end, sim.char.mechanics);
  t = { ...t, dayLog: emptyDayLog(day + 1, end), dayPlan: null };
  return { ...sim, time: t };
}

/* ---------- Acontecimentos ---------- */

/** Expira decisões não resolvidas cujo prazo acabou até `at`. */
function expireAt(t: TimeState, at: number): TimeState {
  let changed = false;
  const events = t.events.map((e) => {
    if (e.status !== 'awaiting-decision' || e.expiresAfterMinutes === null || e.at + e.expiresAfterMinutes > at) return e;
    changed = true;
    return { ...e, status: 'expired' as const, statusReason: 'Prazo de decisão encerrado' };
  });
  if (!changed) return t;
  const newly = events.filter((e, i) => e.status === 'expired' && t.events[i]?.status !== 'expired');
  const expiredIds = new Set(newly.map((e) => e.id));
  const decisions = t.decisions.map((d) => (d.status === 'open' && expiredIds.has(d.eventId) ? { ...d, status: 'resolved' as const, choiceId: null, resolvedAt: at } : d));
  let next: TimeState = { ...t, events, decisions };
  for (const e of newly) {
    if (e.visibility === 'hidden' || e.visibility === 'admin') continue;
    const title = e.visibility === 'partial' ? e.publicTitle || 'Acontecimento' : e.title;
    next = pushTimeline(next, { at, category: 'event', text: `Prazo encerrado sem escolha: ${title}`, milestone: false });
  }
  return next;
}

function processEventsAt(sim: TimeSim, at: number, reportId: string | null): { sim: TimeSim; notices: Notice[] } {
  let t = expireAt(sim.time, at);
  const notices: Notice[] = [];
  const profile = profileOf(t, sim.tc.id);
  const queue = queueBetween(t, profile, sim.tc, at - 1, at).filter((e) => e.at === at);
  let report = reportId ? t.reports.find((r) => r.id === reportId) ?? null : null;
  for (const q of queue) {
    // §45: acontecimento oculto/administrativo nunca expõe título nem identificador. Só interrompe se
    // for crítico (regra fixa), com motivo genérico; uma decisão mostra apenas a própria pergunta.
    const occurredNotice = (e: ScheduledEvent & { virtual?: boolean }): Notice => {
      const secret = !e.virtual && !isVisibleToPlayer(e);
      const reason = secret ? (e.effect.kind === 'decision' ? e.effect.prompt : SECRET_EVENT_REASON) : e.visibility === 'partial' ? e.publicTitle || 'Acontecimento' : e.title;
      return { at, category: EVENT_CATEGORY[e.kind], relevance: e.relevance, reason, eventId: e.virtual || secret ? null : e.id, decisionId: null, mode: e.interruption };
    };
    if (q.virtual) {
      notices.push(occurredNotice(q));
      t = pushTimeline(t, { at, category: q.kind === 'birthday' ? 'birthday' : 'event', text: q.title, milestone: q.kind === 'birthday' || q.kind === 'term-start' });
      if (report) report = reportEvent(report, at, q.title, q.relevance);
      t = { ...t, dayLog: { ...t.dayLog, events: t.dayLog.events + 1 } };
      continue;
    }
    const e = t.events.find((x) => x.id === q.id);
    if (!e || e.status !== 'scheduled') continue;
    const dep = dependencyStatus(e, t.events);
    if (dep.kind === 'wait') {
      // Reprograma para quando a dependência ocorrer (nunca antes dela).
      const until = dep.until > at ? dep.until : at + 1;
      t = { ...t, events: t.events.map((x) => (x.id === e.id ? { ...x, at: until, statusReason: `Aguardando ${dep.on}` } : x)) };
      continue;
    }
    const pre =
      dep.kind === 'cancel'
        ? dep.reason
        : prerequisitesMet(e.prerequisites, {
            flags: t.flags, events: t.events, alive: () => true,
            knowledge: (_c, area) => sim.char.mechanics.knowledge.filter((k) => k.area === area).reduce((b, k) => Math.max(b, (k.theoryUnits + k.practiceUnits) / 2 / FIXED_SCALE), 0),
          });
    if (pre) {
      t = { ...t, events: t.events.map((x) => (x.id === e.id ? { ...x, status: 'cancelled' as const, statusReason: pre.slice(0, 200) } : x)) };
      t = pushTimeline(t, { at, category: 'event', text: `Acontecimento cancelado: ${e.visibility === 'hidden' ? 'oculto' : e.title} (${pre})`, milestone: false });
      continue;
    }
    if (e.effect.kind === 'decision') {
      const decisionId = `dec-${e.id}`.slice(0, 96);
      t = {
        ...t,
        events: t.events.map((x) => (x.id === e.id ? { ...x, status: 'awaiting-decision' as const } : x)),
        decisions: [
          ...t.decisions.filter((d) => d.id !== decisionId),
          { id: decisionId, eventId: e.id, prompt: e.effect.prompt, options: e.effect.options, required: e.effect.required, createdAt: at, status: 'open' as const, choiceId: null, resolvedAt: null },
        ].slice(-50),
      };
      notices.push({ ...occurredNotice(e), decisionId, relevance: e.effect.required ? (RELEVANCE_ORDER[e.relevance] >= RELEVANCE_ORDER.important ? e.relevance : 'important') : e.relevance, mode: e.effect.required ? 'always' : e.interruption });
      if (report) report = { ...report, pendingDecisions: [...report.pendingDecisions, decisionId].slice(-10) };
    } else {
      const flags = e.effect.kind === 'set-flags' ? { ...t.flags, ...e.effect.flags } : t.flags;
      t = { ...t, flags, events: t.events.map((x) => (x.id === e.id ? { ...x, status: 'occurred' as const } : x)) };
      // Oculto não crítico: acontece (efeitos aplicados) sem avisar nem parar o avanço — nem mesmo
      // "até o próximo acontecimento importante" pode revelar que algo secreto ocorreu.
      if (isVisibleToPlayer(e) || e.relevance === 'critical') notices.push(occurredNotice(e));
    }
    if (e.visibility !== 'hidden' && e.visibility !== 'admin') {
      const title = e.visibility === 'partial' ? e.publicTitle || 'Acontecimento' : e.title;
      t = pushTimeline(t, { at, category: 'event', text: title, milestone: e.relevance === 'important' || e.relevance === 'critical' });
      if (report) report = reportEvent(report, at, title, e.relevance);
    }
    t = { ...t, dayLog: { ...t.dayLog, events: t.dayLog.events + 1 } };
  }
  // Compromissos que pedem confirmação (ou com interrupção relevante) começam neste instante.
  for (const a of t.appointments) {
    if (a.characterId !== sim.tc.id || a.start !== at || !['planned', 'confirmed'].includes(a.status)) continue;
    if (needsConfirmation(a, t.automation))
      notices.push({ at, category: 'appointments', relevance: RELEVANCE_ORDER[a.interruption] >= RELEVANCE_ORDER.relevant ? a.interruption : 'relevant', reason: `Compromisso aguarda confirmação: ${a.title}`, eventId: null, decisionId: null, mode: 'always' });
    else if (RELEVANCE_ORDER[a.interruption] >= RELEVANCE_ORDER.relevant) notices.push({ at, category: 'appointments', relevance: a.interruption, reason: `Compromisso: ${a.title}`, eventId: null, decisionId: null, mode: 'policy' });
  }
  if (report) t = { ...t, reports: t.reports.map((r) => (r.id === report?.id ? report : r)) };
  return { sim: { ...sim, time: t }, notices };
}

/** Próximo instante que encerra a janela (acontecimento, expiração ou compromisso relevante). */
function nextInstant(sim: TimeSim, from: number, limit: number): number | null {
  const t = sim.time;
  let best: number | null = null;
  const take = (m: number) => {
    if (m > from && m <= limit && (best === null || m < best)) best = m;
  };
  const q = queueBetween(t, profileOf(t, sim.tc.id), sim.tc, from, limit)[0];
  if (q) take(q.at);
  for (const e of t.events) if (e.status === 'awaiting-decision' && e.expiresAfterMinutes !== null) take(e.at + e.expiresAfterMinutes);
  for (const a of t.appointments)
    if (a.characterId === sim.tc.id && ['planned', 'confirmed'].includes(a.status) && (a.execution === 'ask' || needsConfirmation(a, t.automation) || RELEVANCE_ORDER[a.interruption] >= RELEVANCE_ORDER.relevant)) take(a.start);
  // Marcos previsíveis pelo plano do dia: a sessão que completa um objetivo de horas ou um
  // estágio de projeto encerra a janela, para que a parada aconteça no instante exato (e não
  // à meia-noite). Objetivos de atributo dependem do motor e são verificados no fim da janela.
  const plan = t.dayPlan;
  if (plan && plan.day === dayIndexOf(from) && plan.planVersion === t.planVersion) {
    const executed = new Set(t.dayLog.executed);
    const seen = new Set<string>();
    const segs = [...t.pendingSegments, ...plan.segments]
      .filter((s) => {
        if (seen.has(s.key) || executed.has(s.key) || s.sourceKind === 'free' || s.end <= from || s.end > limit) return false;
        seen.add(s.key);
        return true;
      })
      .sort(bySegEnd);
    const minutes = new Map<string, number>();
    for (const r of t.routines) if (r.characterId === sim.tc.id && r.objectives.some((o) => !o.reached && o.kind === 'hours')) minutes.set(r.id, r.stats.minutes);
    let projects = t.projects;
    for (const s of segs) {
      if (best !== null && s.end >= best) break;
      const acc = minutes.get(s.sourceId);
      if (acc !== undefined) {
        const total = acc + (s.end - s.start);
        minutes.set(s.sourceId, total);
        if (t.routines.some((r) => r.id === s.sourceId && r.objectives.some((o) => !o.reached && o.kind === 'hours' && total >= o.value * 60))) take(s.end);
      }
      for (const [pid, mins] of splitProjectMinutes(s, projects)) {
        const p = projects.find((x) => x.id === pid);
        if (!p) continue;
        const res = investProject(p, mins, s.end);
        projects = projects.map((x) => (x.id === pid ? res.project : x));
        if (res.stagesDone.length || res.completed) take(s.end);
      }
    }
  }
  return best;
}

/* ---------- Operação de avanço ---------- */

export function startAdvance(sim: TimeSim, request: TimeAdvanceRequest): { ok: true; sim: TimeSim } | { ok: false; code: string; message: string } {
  const t = sim.time;
  if (t.processed.includes(request.operationId)) return { ok: false, code: 'duplicate-operation', message: 'Este avanço já foi processado.' };
  if (t.advance?.status === 'running') return { ok: false, code: 'advance-running', message: 'Já existe um avanço em andamento.' };
  if (t.advance?.status === 'interrupted' && t.advance.interruption?.canContinue) {
    // Um novo avanço substitui o interrompido (o relatório parcial é preservado).
  }
  const dec = openRequiredDecision(t);
  if (dec) return { ok: false, code: 'decision-required', message: `Decisão obrigatória pendente: ${dec.prompt}` };
  const target = resolveTarget(sim, request);
  if (!target.ok) return { ok: false, code: 'invalid-target', message: target.message };
  const reportId = `rep-${request.operationId}`.slice(0, 96);
  const m = sim.char.mechanics;
  const report = newReport(reportId, request.operationId, t.clock.now, target.at, m, rankView(sim.char).consolidated, {
    energy: m.vitals.energyCenti / 100, fatigue: Math.max(m.vitals.fatigue.physical, m.vitals.fatigue.mental, m.vitals.fatigue.magical) / 100,
  }, { policy: request.policy, detail: request.report });
  const op: AdvanceOperation = {
    id: request.operationId, request, startedAt: t.clock.now, target: target.at, processedUntil: t.clock.now, status: 'running', interruption: null, blocksConfirmed: 0, reportId,
  };
  return {
    ok: true,
    sim: { ...sim, time: { ...t, advance: op, reports: [...t.reports, report].slice(-30), processed: [...t.processed, request.operationId].slice(-300), seq: t.seq + 1 } },
  };
}

export function continueAdvance(sim: TimeSim): { ok: true; sim: TimeSim } | { ok: false; message: string } {
  const op = sim.time.advance;
  const blocked = continueBlockReason(sim.time);
  if (!op || blocked) return { ok: false, message: blocked ?? 'Nenhum avanço interrompido.' };
  return { ok: true, sim: { ...sim, time: { ...sim.time, advance: { ...op, status: 'running', interruption: null } } } };
}

function interrupt(sim: TimeSim, n: Omit<TimeAdvanceInterruption, 'canContinue'>, canContinue: boolean): TimeSim {
  const t = sim.time;
  const op = t.advance;
  if (!op) return sim;
  const interruption: TimeAdvanceInterruption = { ...n, reason: n.reason.slice(0, 240), canContinue };
  let next: TimeState = { ...t, advance: { ...op, status: 'interrupted', processedUntil: t.clock.now, interruption } };
  next = pushTimeline(next, { at: t.clock.now, category: 'advance', text: `Avanço interrompido: ${interruption.reason}`, milestone: n.relevance === 'critical' });
  return { ...sim, time: next };
}

export function cancelAdvance(sim: TimeSim): TimeSim {
  const op = sim.time.advance;
  if (!op || (op.status !== 'running' && op.status !== 'interrupted')) return sim;
  const t = sim.time;
  const interruption: TimeAdvanceInterruption = { at: t.clock.now, category: 'cancelled', reason: 'Cancelado pelo jogador (todo o tempo processado foi preservado)', eventId: null, decisionId: null, relevance: 'informative', canContinue: false };
  let next: TimeState = { ...t, advance: { ...op, status: 'cancelled', processedUntil: t.clock.now, interruption } };
  next = pushTimeline(next, { at: t.clock.now, category: 'advance', text: 'Avanço cancelado pelo jogador', milestone: false });
  return { ...sim, time: next };
}

/** Ao reabrir a campanha: um avanço "em execução" salvo vira interrompido (navegador fechado). */
export function recoverAfterReload(t: TimeState): TimeState {
  if (t.advance?.status !== 'running') return t;
  return {
    ...t,
    advance: {
      ...t.advance, status: 'interrupted', processedUntil: t.clock.now,
      interruption: { at: t.clock.now, category: 'browser-closed', reason: 'O avanço foi interrompido (navegador fechado ou recarregado). Todo o tempo até aqui foi salvo.', eventId: null, decisionId: null, relevance: 'informative', canContinue: true },
    },
  };
}

/** Conclui o avanço (destino alcançado). `note`: o que encerrou o avanço, quando não foi a data. */
function finish(sim: TimeSim, note: string | null = null): TimeSim {
  const t = sim.time;
  const op = t.advance;
  if (!op) return sim;
  let next: TimeState = {
    ...t,
    advance: { ...op, status: 'completed', processedUntil: t.clock.now, interruption: null },
    reports: t.reports.map((r) => (r.id === op.reportId ? { ...r, status: 'complete' as const } : r)),
  };
  const days = Math.round(((t.clock.now - op.startedAt) / DAY) * 10) / 10;
  next = pushTimeline(next, { at: t.clock.now, category: 'advance', text: `Tempo avançado: ${days.toLocaleString('pt-BR')} dia(s)${note ? ` — ${note}` : ''}`, milestone: false });
  return { ...sim, time: next };
}

export interface StepOutcome {
  sim: TimeSim;
  done: boolean;
  /** 0–1: fração do intervalo processada. */
  progress: number;
  error: string | null;
}

const STOP_OVERRIDE: Partial<Record<TimeAdvanceRequest['target']['kind'], (n: Notice) => boolean>> = {
  'next-goal': (n) => n.category === 'goals',
  'next-important': (n) => RELEVANCE_ORDER[n.relevance] >= RELEVANCE_ORDER.important,
};

/**
 * Processa janelas até o alvo, uma interrupção, ou o orçamento de dias (ponto seguro para
 * cancelar, mostrar progresso e salvar).
 */
export function stepAdvance(sim0: TimeSim, commit: CommitFn = committedExecutor, budgetDays: number = TimeAdvanceRules.yieldEveryDays): StepOutcome {
  let sim = sim0;
  const op0 = sim.time.advance;
  if (!op0 || op0.status !== 'running') return { sim, done: true, progress: 1, error: null };
  const startNow = sim.time.clock.now;
  const total = Math.max(1, op0.target - op0.startedAt);
  const prog = () => Math.min(1, (sim.time.clock.now - op0.startedAt) / total);
  const req = op0.request;
  while (sim.time.clock.now - startNow < budgetDays * DAY) {
    const op = sim.time.advance;
    if (!op || op.status !== 'running') return { sim, done: true, progress: prog(), error: null };
    const now = sim.time.clock.now;
    if (now >= op.target) return { sim: finish(sim), done: true, progress: 1, error: null };
    const dec = openRequiredDecision(sim.time);
    if (dec) {
      // Pode continuar depois que o jogador decidir (a decisão aberta é verificada no estado atual).
      sim = interrupt(sim, { at: now, category: 'events', reason: `Decisão obrigatória: ${dec.prompt}`, eventId: dec.eventId, decisionId: dec.id, relevance: 'important' }, true);
      return { sim, done: false, progress: prog(), error: null };
    }
    const batched = tryBatch(sim, commit, op);
    if (batched) {
      const until = batched.time.clock.now;
      const adv = batched.time.advance;
      sim = {
        ...batched,
        time: {
          ...batched.time,
          advance: adv ? { ...adv, processedUntil: until, blocksConfirmed: adv.blocksConfirmed + 1 } : null,
          reports: batched.time.reports.map((r) => (r.id === op.reportId ? { ...r, blocks: r.blocks + 1 } : r)),
        },
      };
      continue;
    }
    const dayEnd = startOfNextDay(now);
    const limit = Math.min(dayEnd, op.target);
    // Plano do dia antes de escolher o fim da janela (marcos previsíveis dependem dele).
    sim = ensurePlan(sim, req.keepRoutines);
    const to = nextInstant(sim, now, limit) ?? limit;
    const w = processWindow(sim, to, commit, { keepRoutines: req.keepRoutines, reportId: op.reportId });
    if (w.error) {
      sim = interrupt(sim, { at: now, category: 'error', reason: `Erro no processamento: ${w.error}`, eventId: null, decisionId: null, relevance: 'critical' }, false);
      return { sim, done: false, progress: prog(), error: w.error };
    }
    sim = w.sim;
    const ev = processEventsAt(sim, to, op.reportId);
    sim = ev.sim;
    sim = { ...sim, time: { ...sim.time, advance: sim.time.advance ? { ...sim.time.advance, processedUntil: to, blocksConfirmed: sim.time.advance.blocksConfirmed + 1 } : null } };
    // Marcos da janela (estágios, objetivos, rank, riscos) entram no relatório; os acontecimentos
    // já foram registrados por processEventsAt.
    sim = {
      ...sim,
      time: {
        ...sim.time,
        reports: sim.time.reports.map((r) => (r.id === op.reportId ? w.notices.reduce((acc, n) => reportEvent(acc, n.at, n.reason, n.relevance), { ...r, blocks: r.blocks + 1 }) : r)),
      },
    };
    const notices = [...w.notices, ...ev.notices].sort((a, b) => RELEVANCE_ORDER[b.relevance] - RELEVANCE_ORDER[a.relevance] || a.at - b.at);
    const override = STOP_OVERRIDE[req.target.kind];
    const stop = notices.find((n) => (override?.(n) ?? false) || shouldStop(n.relevance, n.category, n.mode, req));
    if (stop) {
      const decisionOpen = !!openRequiredDecision(sim.time);
      // Destino alcançado: a data pedida, ou o próprio alvo de "até o próximo objetivo/importante"
      // (críticos continuam sendo interrupções). Decisões abertas seguem visíveis e bloqueiam novos avanços.
      const reached = sim.time.clock.now >= op.target || (!!override?.(stop) && stop.relevance !== 'critical' && !decisionOpen);
      if (reached) return { sim: finish(sim, stop.reason), done: true, progress: 1, error: null };
      sim = interrupt(sim, { at: stop.at, category: stop.category, reason: stop.reason, eventId: stop.eventId, decisionId: stop.decisionId, relevance: stop.relevance }, true);
      return { sim, done: false, progress: prog(), error: null };
    }
  }
  return { sim, done: false, progress: prog(), error: null };
}

/** Executa um avanço inteiro (testes, avanços curtos e o worker). */
export function runAdvance(sim0: TimeSim, request: TimeAdvanceRequest, commit: CommitFn = committedExecutor, maxSteps = 1_000_000): { ok: boolean; sim: TimeSim; message: string } {
  const st = startAdvance(sim0, request);
  if (!st.ok) return { ok: false, sim: sim0, message: st.message };
  let sim = st.sim;
  for (let i = 0; i < maxSteps; i++) {
    const out = stepAdvance(sim, commit);
    sim = out.sim;
    if (out.error) return { ok: false, sim, message: out.error };
    if (out.done || sim.time.advance?.status !== 'running') break;
  }
  return { ok: true, sim, message: '' };
}

/* ---------- Blocos agrupados ---------- */

function daySignature(sim: TimeSim, day: number, seasonal: boolean): string {
  const t = sim.time;
  const profile = profileOf(t, sim.tc.id);
  const ctx = dayContext(t, profile, sim.tc, day);
  const occ: string[] = [];
  for (const r of t.routines) {
    if (r.characterId !== sim.tc.id) continue;
    const o = occurrenceOn(r, ctx, { recovery: false });
    if (o.occurs) occ.push(`${r.id}/${o.occurrence.variant?.id ?? ''}/${o.occurrence.start}/${o.occurrence.duration}`);
  }
  return [ctx.locationId, ctx.previousLocationId, ctx.academic ?? '-', ctx.weekday, seasonal ? ctx.season : '', ctx.age ?? '', occ.join(',')].join('|');
}

/** Aviso que exige processamento em detalhe (pode parar o avanço ou registrar um marco). */
const blocksBatch = (n: Notice) => RELEVANCE_ORDER[n.relevance] >= RELEVANCE_ORDER.relevant || n.mode === 'always';

/** Estado transitório que a extrapolação não reproduz: ferimentos ou modificadores temporários. */
const hasTransientState = (c: EngineCharacter) =>
  c.mechanics.vitals.injuries.length > 0 || c.mechanics.modifiers.some((m) => !m.id.startsWith('need:') && m.remainingHours !== null);

const sameRank = (a: EngineCharacter, b: EngineCharacter) => {
  const ra = rankView(a);
  const rb = rankView(b);
  return ra.numeric === rb.numeric && ra.consolidated === rb.consolidated;
};

/**
 * Bloco agrupado a partir da meia-noite. Processa uma semana representativa em rascunho, dia a
 * dia, e então:
 *  - se algum dia gerou aviso relevante (ou erro), registra de verdade apenas os dias anteriores
 *    (o dia do aviso é processado em detalhe pelo chamador);
 *  - se a semana é regular e estacionária, registra W semanas (extrapolação exata, W ≥ 2);
 *  - caso contrário, registra a própria semana como um bloco real (nenhum trabalho é descartado).
 * Devolve null quando não há nada a agrupar (o chamador processa uma janela em detalhe).
 */
function tryBatch(sim: TimeSim, commit: CommitFn, op: AdvanceOperation): TimeSim | null {
  const t = sim.time;
  const now = t.clock.now;
  if (now % DAY !== 0 || t.dayPlan !== null) return null;
  if (op.target - now < 2 * WEEK) return null;
  if (t.decisions.some((d) => d.status === 'open')) return null;
  if (t.pendingSegments.some((p) => p.sourceKind === 'appointment' || p.sourceKind === 'travel')) return null;
  const horizon = Math.min(op.target, now + TimeAdvanceRules.maxBatchWeeks * WEEK);
  let limit = horizon;
  const ni = nextInstant(sim, now, horizon);
  if (ni !== null) limit = Math.min(limit, ni);
  for (const a of t.appointments) if (a.characterId === sim.tc.id && ['planned', 'confirmed'].includes(a.status) && a.start >= now && a.start < limit) limit = a.start;
  // A data limite precisa ficar FORA do bloco (processada em detalhe).
  const weeksAvail = Math.floor((limit - now - 1) / WEEK);
  if (weeksAvail < 1) return null;
  const day0 = now / DAY;
  const seasonal = t.routines.some((r) => r.recurrence.seasons.length > 0);
  const sig0 = Array.from({ length: 7 }, (_, j) => daySignature(sim, day0 + j, seasonal));
  let W = 1;
  for (let k = 1; k < weeksAvail; k++) {
    let same = true;
    for (let j = 0; j < 7 && same; j++) same = daySignature(sim, day0 + 7 * k + j, seasonal) === sig0[j];
    if (!same) break;
    W = k + 1;
  }

  // Semana representativa em rascunho, dia a dia (mesmas funções; nada é registrado aqui).
  let sc = sim;
  const steps: TimeBlockStep[] = [];
  let days = 0;
  for (let j = 0; j < 7; j++) {
    const w = processWindow(sc, (day0 + j + 1) * DAY, scratchExecutor, { keepRoutines: op.request.keepRoutines, reportId: op.reportId });
    if (w.error || w.notices.some(blocksBatch) || steps.length + w.steps.length > 1_500) break;
    steps.push(...w.steps);
    sc = w.sim;
    days += 1;
  }
  if (days === 0) return null;

  if (days === 7 && W >= 2) {
    // Tolerância: mudança relativa máxima por bloco.
    let rate = 0;
    for (const a of ATTRIBUTE_IDS) {
      const u0 = sim.char.mechanics.attributes[a].units;
      const u1 = sc.char.mechanics.attributes[a].units;
      rate = Math.max(rate, (u1 - u0) / Math.max(FIXED_SCALE, u0));
    }
    if (rate > 0) W = Math.min(W, Math.floor(TimeAdvanceRules.batchTolerance / rate));
    // Estado estacionário de necessidades (dívida de sono e alimentação não podem estar mudando).
    const p0 = profileOf(sim.time, sim.tc.id);
    const p1 = profileOf(sc.time, sim.tc.id);
    if (Math.abs(p1.sleepDebtMinutes - p0.sleepDebtMinutes) > 30 || p1.nutrition !== p0.nutrition || p1.missedMeals !== p0.missedMeals) W = 1;
    if (hasTransientState(sim.char) || hasTransientState(sc.char)) W = 1;
    // Objetivos de horas e estágios de projeto não podem ser atravessados dentro do bloco.
    for (const r1 of sc.time.routines) {
      const r0 = sim.time.routines.find((r) => r.id === r1.id);
      const perWeek = r1.stats.minutes - (r0?.stats.minutes ?? 0);
      if (perWeek <= 0) continue;
      for (const o of r1.objectives) if (!o.reached && o.kind === 'hours') W = Math.min(W, Math.max(1, Math.floor((o.value * 60 - r1.stats.minutes) / perWeek)));
    }
    for (const p1x of sc.time.projects) {
      const p0x = sim.time.projects.find((p) => p.id === p1x.id);
      const perWeek = p1x.investedMinutes - (p0x?.investedMinutes ?? 0);
      const stage = p1x.stages.find((s) => !s.done);
      if (perWeek <= 0 || !stage || stage.requiredMinutes === null) continue;
      W = Math.min(W, Math.max(1, Math.floor((stage.requiredMinutes - stage.investedMinutes) / perWeek)));
    }
    // Mudança de rank nunca acontece "dentro" de um bloco: maior W sem mudança (busca binária).
    if (W >= 2 && !sameRank(sim.char, extrapolate(sim.char, sc.char, W))) {
      let lo = 1;
      let hi = W - 1;
      while (lo < hi) {
        const mid = Math.ceil((lo + hi) / 2);
        if (sameRank(sim.char, extrapolate(sim.char, sc.char, mid))) lo = mid;
        else hi = mid - 1;
      }
      W = lo;
    }
    if (W >= 2) {
      const real = commit(sim.char, { operationId: `tb-${t.seq}-w${W}`, label: `Calendário (agrupado): ${W} semanas a partir de ${formatMinute(now)}`.slice(0, 120), steps, repeatWeeks: W }, worldDateOf(now));
      if (!real.ok) return null;
      return { ...sc, char: { ...sim.char, mechanics: real.mechanics }, time: extendBlock(sim, sc, W, real.mechanics, op.reportId) };
    }
  }

  // Dias regulares registrados de verdade em um único bloco (equivalente ao processamento diário).
  const real = commit(sim.char, { operationId: `tb-${t.seq}-d${days}`, label: `Calendário: ${days} dia(s) a partir de ${formatMinute(now)}`.slice(0, 120), steps, repeatWeeks: 1 }, worldDateOf(now));
  if (!real.ok) return null;
  return { ...sc, char: { ...sim.char, mechanics: real.mechanics } };
}

/** Estende o estado temporal da semana representativa por mais (W − 1) semanas. */
function extendBlock(s0: TimeSim, s1: TimeSim, W: number, mechW: CharacterMechanics, reportId: string): TimeState {
  const k = W - 1;
  const delta = k * WEEK;
  const t0 = s0.time;
  let t = s1.time;
  const start1 = t.clock.now;
  const end = start1 + delta;
  // Rotinas: contadores × semanas adicionais.
  const routines = t.routines.map((r1) => {
    const r0 = t0.routines.find((r) => r.id === r1.id);
    if (!r0) return r1;
    const st = { ...r1.stats };
    for (const key of ['planned', 'done', 'missed', 'rescheduled', 'blocked', 'minutes'] as const) st[key] = r1.stats[key] + (r1.stats[key] - r0.stats[key]) * k;
    return { ...r1, stats: { ...st, lastAt: r1.stats.lastAt === null ? null : r1.stats.lastAt + delta } };
  });
  // Projetos: minutos × semanas adicionais (o bloco nunca atravessa um estágio).
  const projects = t.projects.map((p1) => {
    const p0 = t0.projects.find((p) => p.id === p1.id);
    const perWeek = p1.investedMinutes - (p0?.investedMinutes ?? 0);
    return perWeek > 0 ? investProject(p1, perWeek * k, end).project : p1;
  });
  // Relatório: tempos/rotinas × semanas; contribuições proporcionais ao ganho REAL extrapolado.
  const r0 = t0.reports.find((r) => r.id === reportId);
  const r1 = t.reports.find((r) => r.id === reportId);
  let reports = t.reports;
  if (r0 && r1) {
    let rep: PeriodReport = { ...r1, minutesByBucket: addBuckets(r1.minutesByBucket, diffRecord(r1.minutesByBucket, r0.minutesByBucket), k), batchedWeeks: r1.batchedWeeks + W, end };
    const routinesRows = { ...rep.routines };
    for (const [id, row1] of Object.entries(r1.routines)) {
      const row0 = r0.routines[id] ?? { planned: 0, done: 0, missed: 0, rescheduled: 0, blocked: 0, minutes: 0 };
      routinesRows[id] = {
        planned: row1.planned + (row1.planned - row0.planned) * k, done: row1.done + (row1.done - row0.done) * k, missed: row1.missed + (row1.missed - row0.missed) * k,
        rescheduled: row1.rescheduled + (row1.rescheduled - row0.rescheduled) * k, blocked: row1.blocked + (row1.blocked - row0.blocked) * k, minutes: row1.minutes + (row1.minutes - row0.minutes) * k,
      };
    }
    rep = { ...rep, routines: routinesRows };
    const contributions = { ...r0.contributions };
    for (const a of ATTRIBUTE_IDS) {
      const realGain = mechW.attributes[a].units - s0.char.mechanics.attributes[a].units;
      const week = r1.contributions[a] ?? {};
      const base = r0.contributions[a] ?? {};
      const shares = Object.entries(week).map(([act, v]) => [act, v - (base[act] ?? 0)] as const).filter(([, v]) => v > 0);
      const sum = shares.reduce((x, [, v]) => x + v, 0);
      if (sum <= 0 || realGain <= 0) continue;
      // Distribuição exata pelo maior resto: a soma das contribuições é IGUAL ao ganho real.
      const parts = shares.map(([act, v]) => {
        const exact = (realGain * v) / sum;
        return { act, whole: Math.floor(exact), rest: exact - Math.floor(exact) };
      });
      let left = realGain - parts.reduce((x, p) => x + p.whole, 0);
      parts.sort((p, q) => q.rest - p.rest || (p.act < q.act ? -1 : p.act > q.act ? 1 : 0));
      const row = { ...base };
      for (const p of parts) {
        const extra = left > 0 ? 1 : 0;
        left -= extra;
        row[p.act] = (row[p.act] ?? 0) + p.whole + extra;
      }
      contributions[a] = row;
    }
    rep = { ...rep, contributions, attrEnd: attrVector(mechW) };
    reports = t.reports.map((r) => (r.id === reportId ? rep : r));
  }
  const p1 = profileOf(t, s1.tc.id);
  t = setProfile({ ...t, routines, projects, reports }, { ...p1, lastSleepEndAt: p1.lastSleepEndAt + delta });
  // Resumo do bloco (escala mensal; compactado com os demais).
  const lastWeek = t.summaries.filter((s) => s.scale === 'day' && s.start >= t0.clock.now);
  let minutesByBucket = {};
  let gainsUnits = {};
  const rRows: Record<string, { done: number; missed: number; rescheduled: number; minutes: number }> = {};
  for (const s of lastWeek) {
    minutesByBucket = addBuckets(minutesByBucket, s.minutesByBucket, k);
    for (const [id, v] of Object.entries(s.routines)) {
      const row = rRows[id] ?? { done: 0, missed: 0, rescheduled: 0, minutes: 0 };
      rRows[id] = { done: row.done + v.done * k, missed: row.missed + v.missed * k, rescheduled: row.rescheduled + v.rescheduled * k, minutes: row.minutes + v.minutes * k };
    }
  }
  for (const a of ATTRIBUTE_IDS) {
    const g = mechW.attributes[a].units - s1.char.mechanics.attributes[a].units;
    if (g) gainsUnits = { ...gainsUnits, [a]: g };
  }
  t = addSummary(t, { id: `b-${start1}`, scale: 'month', start: start1, end, minutesByBucket, gainsUnits, routines: rRows, events: 0, exceptions: [] });
  t = {
    ...t,
    clock: { ...t.clock, now: end },
    pendingSegments: t.pendingSegments.map((p) => ({ ...p, start: p.start + delta, end: p.end + delta })),
    dayLog: { ...t.dayLog, day: t.dayLog.day + 7 * k, coveredFrom: t.dayLog.coveredFrom + delta },
    dayPlan: null,
  };
  if (dateOf(start1).month !== dateOf(end).month || dateOf(start1).year !== dateOf(end).year) t = pushSeries(t, end, mechW);
  t = pushTimeline(t, { at: start1, until: end, category: 'development', text: `Rotina regular mantida por ${W} semanas (processamento agrupado)`, milestone: false });
  return t;
}

const diffRecord = <K extends string>(a: Partial<Record<K, number>>, b: Partial<Record<K, number>>): Partial<Record<K, number>> => {
  const out: Partial<Record<K, number>> = {};
  for (const [k, v] of Object.entries(a) as Array<[K, number]>) {
    const d = v - (b[k] ?? 0);
    if (d) out[k] = d;
  }
  return out;
};

/* ---------- Ações diretas que consomem tempo ---------- */
// `busyWith` (atividade em andamento) mora em ./current (consulta leve) e é reexportado acima.

/**
 * Ocupa o relógio com uma ação direta do motor (treino/descanso já aplicados por executeCommand):
 * cria um compromisso fixo no instante atual e avança exatamente a duração, processando o resto
 * do mundo normalmente (sem relatório próprio). O efeito mecânico não é aplicado de novo.
 */
export function occupyNow(sim: TimeSim, minutes: number, kind: 'training' | 'rest', label: string): TimeSim {
  return occupyWith(sim, minutes, kind === 'training' ? 'direct-training' : 'direct-rest', kind === 'training' ? 'training' : 'personal', label);
}

/**
 * Ocupa o relógio a partir de agora com uma atividade do catálogo (etapa 6: ações narrativas com
 * duração). Diferente de `occupyNow`, os efeitos mecânicos da atividade (estudo, descanso, refeição…)
 * são aplicados pelo próprio motor temporal via `time-block`, como em qualquer avanço.
 */
export function occupyWith(sim: TimeSim, minutes: number, activityId: string, category: 'training' | 'personal' | 'study' | 'social' | 'travel', label: string): TimeSim {
  const t = sim.time;
  const now = t.clock.now;
  const id = `ap-x${t.seq + 1}`;
  const appt = {
    id, characterId: sim.tc.id, title: label.slice(0, 100) || 'Ação direta', category,
    activityId, start: now, durationMinutes: Math.max(5, Math.min(24 * 60, Math.round(minutes))), locationId: null,
    priority: 'mandatory' as const, participants: [], requirements: [], status: 'confirmed' as const, statusReason: '', origin: 'engine' as const, fixed: true, secondary: false,
    execution: 'auto' as const, interruption: 'routine' as const, intensity: 'moderate' as const, notes: '', version: 1,
  };
  const base: TimeSim = { ...sim, time: { ...t, appointments: [...t.appointments, appt].slice(-400), planVersion: t.planVersion + 1, seq: t.seq + 1 } };
  const st = startAdvance(base, { operationId: `occ-${t.seq + 1}`, target: { kind: 'until', at: now + appt.durationMinutes }, policy: 'accelerated', stopOn: [], keepRoutines: true, report: 'summary' });
  if (!st.ok) return sim;
  let out: TimeSim = { ...st.sim, time: { ...st.sim.time, reports: st.sim.time.reports.filter((r) => r.advanceId !== `occ-${t.seq + 1}`) } };
  for (let i = 0; i < 100; i++) {
    const step = stepAdvance(out, committedExecutor);
    out = step.sim;
    if (step.done || out.time.advance?.status !== 'running') break;
  }
  return out;
}
