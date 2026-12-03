/**
 * Avanço do tempo na interface (etapa 4): opções rápidas e inteligentes, PRÉVIA do destino
 * (resolvida pelo próprio motor, com confirmação acima de 30 dias), estado do avanço atual,
 * interrupção e decisões pendentes. Nada aqui avança o relógio.
 */
import { RELEVANCE_ORDER, TimeAdvanceRules } from '@/data/rules/timeRules';
import { findTimeActivity } from '@/data/time/activityCatalog';
import { dailyBudget, needsConfirmation, planDay } from '@/engine/scheduler/planner';
import {
  ADVANCE_POLICY_IDS,
  STOP_CATEGORY_IDS,
  type AdvanceTarget,
  type AutomationSettings,
  type Bucket,
  type StopCategory,
  type TimeAdvanceRequest,
  type TimeState,
} from '@/services/validation/timeSchemas';
import { continueBlockReason, ensurePlan, openRequiredDecision, profileOf, resolveTarget, type TimeSim } from '../advance';
import { dateOf, dayIndexOf, diffDays, formatMinute } from '../calendar';
import { formatDurationMinutes, UNIT_LABEL } from '../duration';
import { displayTitle, EVENT_CATEGORY, isVisibleToPlayer, queueBetween, shouldStop } from '../events';
import {
  ADVANCE_STATUS_LABEL,
  AUTOMATION_LABEL,
  BUCKET_LABEL,
  describeTarget,
  hoursText,
  INTERRUPTION_CATEGORY_LABEL,
  POLICY_DESCRIPTION,
  POLICY_LABEL,
  RELEVANCE_LABEL,
  STOP_CATEGORY_LABEL,
} from './labels';

export interface AdvanceOptionView {
  id: string;
  label: string;
  description: string;
  target: AdvanceTarget;
}

export const QUICK_ADVANCES: readonly AdvanceOptionView[] = TimeAdvanceRules.quickOptions.map((o) => ({
  id: o.id,
  label: `${o.amount.toLocaleString('pt-BR')} ${UNIT_LABEL[o.unit][o.amount === 1 ? 0 : 1]}`,
  description: `Avançar ${o.amount.toLocaleString('pt-BR')} ${UNIT_LABEL[o.unit][o.amount === 1 ? 0 : 1]}`,
  target: { kind: 'duration', amount: o.amount, unit: o.unit },
}));

export const SMART_ADVANCES: readonly AdvanceOptionView[] = [
  { id: 'next-period', label: 'Próximo período', description: 'Até o início do próximo período do dia (manhã, tarde, noite…).', target: { kind: 'next-period' } },
  { id: 'tomorrow', label: 'Amanhã cedo', description: 'Até amanhã no horário padrão de despertar.', target: { kind: 'tomorrow' } },
  { id: 'next-activity', label: 'Próxima atividade', description: 'Até o início da próxima atividade programada.', target: { kind: 'next-activity' } },
  { id: 'next-appointment', label: 'Próximo compromisso', description: `Até o horário de início do próximo compromisso marcado (no máximo ${TimeAdvanceRules.maxYearsPerRequest} anos).`, target: { kind: 'next-appointment' } },
  { id: 'next-event', label: 'Próximo acontecimento', description: 'Até o próximo acontecimento conhecido (aniversários, início das aulas, exames, lembretes).', target: { kind: 'next-event' } },
  { id: 'next-important', label: 'Próximo acontecimento importante', description: 'Avança até algo importante acontecer (no máximo 10 anos).', target: { kind: 'next-important' } },
  { id: 'next-goal', label: 'Próximo objetivo', description: 'Avança até uma rotina alcançar um objetivo (no máximo o limite escolhido).', target: { kind: 'next-goal', maxYears: 5 } },
];

export const CUSTOM_UNITS = (['minute', 'hour', 'day', 'week', 'month', 'year', 'decade', 'century'] as const).map((u) => ({ value: u, label: UNIT_LABEL[u][1] }));

/** PLANEJAMENTO: o que já está marcado e é conhecido pelo personagem (nada oculto entra aqui). */
export interface AdvancePreviewPlan {
  /** Rotinas ativas (sem as necessidades básicas). */
  routines: number;
  /** As rotinas rodam neste avanço (opção do avanço e Automação). */
  routinesRun: boolean;
  /** Compromissos marcados (planejados/confirmados) que começam antes do destino. */
  appointments: number;
  projects: number;
  /** Acontecimentos e compromissos CONHECIDOS que interromperiam com as opções escolhidas. */
  interruptions: number;
  /** Os primeiros, com data (sem nada oculto). */
  interruptionSamples: string[];
}

/** ESTIMATIVA: horas por categoria a partir de dias planejados com o estado atual (nunca ganhos). */
export interface AdvancePreviewEstimate {
  rows: Array<{ bucket: Bucket; label: string; hours: string }>;
  /** Como a estimativa foi feita (amostra de dias do planejador). */
  basis: string;
}

export type AdvancePreview =
  | {
      ok: true;
      at: number;
      atLabel: string;
      duration: string;
      days: number;
      needsConfirm: boolean;
      upperBound: boolean;
      targetLabel: string;
      blocked: string | null;
      plan: AdvancePreviewPlan;
      estimate: AdvancePreviewEstimate;
    }
  | { ok: false; message: string };

export interface PreviewOptions {
  /** Opção "manter as rotinas" do avanço: sem rotinas, "próxima atividade" ignora as rotinas. */
  keepRoutines?: boolean;
  policy?: TimeAdvanceRequest['policy'];
  stopOn?: readonly StopCategory[];
}

/** Dias planejados para a estimativa (espalhados pelo intervalo: férias, aulas e estações entram). */
export const PREVIEW_SAMPLE_DAYS = 42;
/** Categorias mostradas na estimativa (necessidades e "outros" ficam de fora). */
const ESTIMATE_BUCKETS: readonly Bucket[] = ['class', 'study', 'training', 'research', 'work', 'social', 'rest', 'travel', 'sleep', 'free'];

const estimateHours = (min: number) => (min >= 600 ? `${Math.round(min / 60).toLocaleString('pt-BR')} h` : hoursText(min));

function previewPlan(sim: TimeSim, target: AdvanceTarget, at: number, opts: Required<PreviewOptions>): AdvancePreviewPlan {
  const t = sim.time;
  const now = t.clock.now;
  const id = sim.tc.id;
  const policy = { policy: opts.policy, stopOn: [...opts.stopOn] };
  const samples: Array<{ at: number; text: string }> = [];
  let interruptions = 0;
  // Destinos "até algo acontecer" terminam naquilo que procuram: isso não é interrupção.
  const endsAtIt = (relevance: keyof typeof RELEVANCE_ORDER) => target.kind === 'next-important' && RELEVANCE_ORDER[relevance] >= RELEVANCE_ORDER.important;
  const count = (when: number, text: string) => {
    interruptions++;
    samples.push({ at: when, text: `${formatMinute(when)} — ${text}` });
  };
  // Só o que o personagem conhece: ocultos e administrativos nunca entram na prévia (§45, §53).
  for (const e of queueBetween(t, profileOf(t, id), sim.tc, now, at - 1)) {
    if (!isVisibleToPlayer(e)) continue;
    const required = e.effect.kind === 'decision' && e.effect.required;
    const relevance = required && RELEVANCE_ORDER[e.relevance] < RELEVANCE_ORDER.important ? 'important' : e.relevance;
    if (endsAtIt(relevance) && relevance !== 'critical') continue;
    if (shouldStop(relevance, EVENT_CATEGORY[e.kind], required ? 'always' : e.interruption, policy)) count(e.at, displayTitle(e) ?? 'Acontecimento');
  }
  let appointments = 0;
  for (const a of t.appointments) {
    if (a.characterId !== id || !['planned', 'confirmed'].includes(a.status) || a.start < now || a.start >= at) continue;
    appointments++;
    if (needsConfirmation(a, t.automation)) count(a.start, `${a.title} (aguarda confirmação)`);
    else if (RELEVANCE_ORDER[a.interruption] >= RELEVANCE_ORDER.relevant && shouldStop(a.interruption, 'appointments', 'policy', policy)) count(a.start, a.title);
  }
  return {
    routines: t.routines.filter((r) => r.characterId === id && !r.basic && r.status === 'active').length,
    routinesRun: opts.keepRoutines && t.automation.runRoutines,
    appointments,
    projects: t.projects.filter((p) => p.characterId === id && p.status === 'active').length,
    interruptions,
    interruptionSamples: samples.sort((x, y) => x.at - y.at).slice(0, 3).map((s) => s.text),
  };
}

/**
 * Estimativa de horas por categoria (§53): o plano real do restante de hoje e uma amostra de dias
 * futuros planejados pelo MESMO planejador com o estado atual, escalada para o intervalo. É uma
 * estimativa: fadiga, ferimentos, acontecimentos e mudanças de rotina alteram o resultado real.
 */
function previewEstimate(sim: TimeSim, at: number, keepRoutines: boolean): AdvancePreviewEstimate {
  const t = sim.time;
  const now = t.clock.now;
  const today = dayIndexOf(now);
  const todayEnd = (today + 1) * 1440;
  const total: Record<string, number> = {};
  const add = (bucket: string, min: number) => {
    total[bucket] = (total[bucket] ?? 0) + min;
  };
  // Hoje: plano real, recortado ao intervalo [agora, destino).
  const cur = ensurePlan(sim, keepRoutines).time;
  const seen = new Set<string>();
  for (const s of [...cur.pendingSegments, ...(cur.dayPlan?.segments ?? [])]) {
    if (seen.has(s.key) || s.secondary) continue;
    seen.add(s.key);
    const min = Math.max(0, Math.min(s.end, at, todayEnd) - Math.max(s.start, now));
    if (min > 0) add(bucketOfSegment(s.activityId), min);
  }
  // Dias seguintes: amostra espalhada pelo intervalo, escalada para os minutos restantes.
  const rest = Math.max(0, at - Math.max(now, todayEnd));
  const firstDay = today + 1;
  const span = Math.ceil(rest / 1440);
  const n = Math.min(span, PREVIEW_SAMPLE_DAYS);
  if (n > 0) {
    const profile = profileOf(t, sim.tc.id);
    const sampled: Record<string, number> = {};
    for (let k = 0; k < n; k++) {
      const day = firstDay + Math.floor(((k + 0.5) * span) / n);
      const plan = planDay({ state: t, profile, ch: sim.tc, mech: sim.char, dayIndex: day, from: day * 1440, busyUntil: 0, executed: new Set(), keepRoutines });
      for (const [b, min] of Object.entries(dailyBudget(plan, 0).byBucket)) sampled[b] = (sampled[b] ?? 0) + min;
    }
    const scale = rest / (n * 1440);
    for (const [b, min] of Object.entries(sampled)) add(b, min * scale);
  }
  return {
    rows: ESTIMATE_BUCKETS.filter((b) => (total[b] ?? 0) >= 1).map((b) => ({ bucket: b, label: BUCKET_LABEL[b], hours: estimateHours(total[b] ?? 0) })),
    basis:
      n === 0
        ? 'Plano real do restante de hoje.'
        : `Plano real de hoje e ${n} ${n === 1 ? 'dia planejado' : 'dias planejados'} com o estado atual${n < span ? `, espalhados pelos ${span.toLocaleString('pt-BR')} dias do período` : ''}.`,
  };
}

/** Mesma classificação do orçamento diário do planejador. */
const bucketOfSegment = (activityId: string): string => findTimeActivity(activityId)?.bucket ?? 'other';

/**
 * Prévia do avanço (§53), calculada pelo motor: o destino (mesma resolução usada ao iniciar), o
 * PLANEJAMENTO conhecido (rotinas, compromissos, projetos, interrupções possíveis) e uma ESTIMATIVA
 * de horas por categoria. Resultados confirmados só existem no relatório, depois do avanço; ganhos
 * de atributos nunca são previstos. Nada oculto é revelado.
 */
export function previewAdvance(sim: TimeSim, target: AdvanceTarget, options: PreviewOptions = {}): AdvancePreview {
  const opts: Required<PreviewOptions> = {
    keepRoutines: options.keepRoutines ?? true,
    policy: options.policy ?? sim.time.automation.defaultPolicy,
    stopOn: options.stopOn ?? sim.time.automation.stopOn,
  };
  const r = resolveTarget(sim, { target, keepRoutines: opts.keepRoutines });
  if (!r.ok) return { ok: false, message: r.message };
  const now = sim.time.clock.now;
  const days = diffDays(dateOf(now), dateOf(r.at));
  const dec = openRequiredDecision(sim.time);
  const upperBound = target.kind === 'next-goal' || target.kind === 'next-important';
  return {
    ok: true,
    at: r.at,
    atLabel: formatMinute(r.at),
    duration: formatDurationMinutes(r.at - now),
    days,
    needsConfirm: (r.at - now) / 1440 > TimeAdvanceRules.confirmAboveDays,
    upperBound,
    targetLabel: describeTarget(target),
    blocked: sim.time.advance?.status === 'running' ? 'Já existe um avanço em andamento.' : dec ? `Decisão obrigatória pendente: ${dec.prompt}` : null,
    plan: previewPlan(sim, target, r.at, opts),
    estimate: previewEstimate(sim, r.at, opts.keepRoutines),
  };
}

export interface AdvanceStatusView {
  id: string;
  status: 'running' | 'interrupted' | 'completed' | 'cancelled';
  statusLabel: string;
  targetLabel: string;
  target: string;
  started: string;
  processed: string;
  /** Tempo do mundo já vivido neste avanço. */
  elapsed: string;
  /** Quanto falta até o destino original (só enquanto o avanço pode continuar). */
  remaining: string | null;
  policy: string;
  progress: number;
  interruption: { at: string; category: string; reason: string; relevance: string; canContinue: boolean } | null;
  canContinue: boolean;
  continueBlocked: string | null;
  canCancel: boolean;
  reportId: string;
}

export function advanceStatusView(sim: TimeSim): AdvanceStatusView | null {
  const t = sim.time;
  const op = t.advance;
  if (!op) return null;
  const total = Math.max(1, op.target - op.startedAt);
  const i = op.interruption;
  // Mesma regra do motor: decisões resolvidas liberam a continuação.
  const continueBlocked = op.status === 'interrupted' ? continueBlockReason(t) : null;
  const canContinue = op.status === 'interrupted' && continueBlocked === null;
  return {
    id: op.id,
    status: op.status,
    statusLabel: ADVANCE_STATUS_LABEL[op.status],
    targetLabel: describeTarget(op.request.target),
    target: formatMinute(op.target),
    started: formatMinute(op.startedAt),
    processed: formatMinute(op.processedUntil),
    elapsed: formatDurationMinutes(Math.max(0, t.clock.now - op.startedAt)),
    remaining: op.status === 'interrupted' || op.status === 'running' ? formatDurationMinutes(Math.max(0, op.target - t.clock.now)) : null,
    policy: POLICY_LABEL[op.request.policy],
    progress: Math.max(0, Math.min(1, (t.clock.now - op.startedAt) / total)),
    interruption: i ? { at: formatMinute(i.at), category: INTERRUPTION_CATEGORY_LABEL[i.category], reason: i.reason, relevance: RELEVANCE_LABEL[i.relevance], canContinue: i.canContinue } : null,
    canContinue,
    continueBlocked,
    canCancel: op.status === 'interrupted',
    reportId: op.reportId,
  };
}

export interface AdvanceProgressView {
  /** Data inicial do avanço. */
  started: string;
  /** Data de destino (ou limite máximo, para destinos "até algo acontecer"). */
  target: string;
  targetLabel: string;
  upperBound: boolean;
  /** Data atualmente processada (último ponto de controle confirmado). */
  processed: string;
  /** Percentual TEMPORAL (tempo do mundo processado ÷ tempo pedido), 0–100. */
  percent: number;
  state: string;
}

/**
 * Progresso de um avanço em execução (§55), lido do estado ao vivo, que é atualizado a cada ponto
 * de controle. O percentual é do tempo do mundo — nunca uma estimativa de tempo real restante.
 */
export function advanceProgressView(t: TimeState, cancelRequested: boolean): AdvanceProgressView | null {
  const op = t.advance;
  if (!op || op.status !== 'running') return null;
  const total = Math.max(1, op.target - op.startedAt);
  const kind = op.request.target.kind;
  return {
    started: formatMinute(op.startedAt),
    target: formatMinute(op.target),
    targetLabel: describeTarget(op.request.target),
    upperBound: kind === 'next-goal' || kind === 'next-important',
    processed: formatMinute(t.clock.now),
    percent: Math.max(0, Math.min(100, Math.floor(((t.clock.now - op.startedAt) / total) * 100))),
    state: cancelRequested ? 'Cancelando no próximo ponto seguro' : 'Processando',
  };
}

export interface DecisionView {
  id: string;
  prompt: string;
  required: boolean;
  createdAt: string;
  event: string | null;
  options: Array<{ id: string; label: string; irreversible: boolean; note: string }>;
}

export function openDecisions(sim: TimeSim): DecisionView[] {
  const t = sim.time;
  return t.decisions
    .filter((d) => d.status === 'open')
    .map((d) => {
      const e = t.events.find((x) => x.id === d.eventId);
      return {
        id: d.id, prompt: d.prompt, required: d.required, createdAt: formatMinute(d.createdAt),
        event: e ? (e.visibility === 'partial' ? e.publicTitle || 'Acontecimento' : e.visibility === 'hidden' || e.visibility === 'admin' ? null : e.title) : null,
        options: d.options.map((o) => ({ id: o.id, label: o.label, irreversible: o.irreversible, note: o.note })),
      };
    });
}

/* ---------- Automação e políticas ---------- */

export const POLICY_OPTIONS = ADVANCE_POLICY_IDS.map((id) => ({ value: id, label: POLICY_LABEL[id], description: POLICY_DESCRIPTION[id] }));
export const STOP_OPTIONS = STOP_CATEGORY_IDS.map((id) => ({ value: id, label: STOP_CATEGORY_LABEL[id] }));

export interface AutomationView {
  settings: AutomationSettings;
  toggles: Array<{ key: Exclude<keyof AutomationSettings, 'stopOn' | 'defaultPolicy'>; label: string; description: string; checked: boolean }>;
  stopOn: StopCategory[];
}

export function automationView(sim: TimeSim): AutomationView {
  const a = sim.time.automation;
  return {
    settings: a,
    toggles: (Object.keys(AUTOMATION_LABEL) as Array<keyof typeof AUTOMATION_LABEL>).map((key) => ({ key, ...AUTOMATION_LABEL[key], checked: a[key] })),
    stopOn: [...a.stopOn],
  };
}

/** Resumo das opções de UM avanço, para conferir antes de confirmar (§80). */
export function advanceOptionsSummary(o: { policy: AutomationSettings['defaultPolicy']; keepRoutines: boolean; report: 'summary' | 'detailed' }, routinesAutomationOff: boolean): string {
  const routines = routinesAutomationOff ? 'desligadas na Automação' : o.keepRoutines ? 'mantidas' : 'só necessidades básicas e compromissos';
  return `Política: ${POLICY_LABEL[o.policy]} · Rotinas: ${routines} · Relatório: ${o.report === 'summary' ? 'resumido' : 'detalhado'}.`;
}
