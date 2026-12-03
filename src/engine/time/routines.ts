/**
 * Construção e regras de ciclo de vida das rotinas permanentes (etapa 4).
 *
 * Estados: ativa, pausada (o jogador retoma), bloqueada (condição falhou; volta sozinha quando a
 * condição for atendida), suspensa (ex.: ferimento grave; retoma automaticamente quando a causa
 * desaparece), concluída (objetivo/fim) e ABANDONADA — definitiva: nunca é retomada
 * automaticamente. Reativar uma abandonada cria uma NOVA rotina vinculada (histórico preservado).
 */
import { findTimeActivity } from '@/data/time/activityCatalog';
import type { RoutineDefinition, RoutineStatus } from '@/services/validation/timeSchemas';

export interface RoutineSpec {
  name: string;
  description?: string;
  category: RoutineDefinition['category'];
  activityId: string;
  recurrence: RoutineDefinition['recurrence'];
  timing: RoutineDefinition['timing'];
  durationMinutes: number;
  intensity: RoutineDefinition['intensity'];
  priority: RoutineDefinition['priority'];
  training?: RoutineDefinition['training'];
  objectives?: RoutineDefinition['objectives'];
  projectIds?: string[];
  requirements?: string[];
  locationIds?: string[];
  conditions?: RoutineDefinition['conditions'];
  variants?: RoutineDefinition['variants'];
  policies?: Partial<Pick<RoutineDefinition['policies'], 'conflict' | 'onConditionFail' | 'suspendOnSevereInjury'>>;
  substituteActivityId?: string | null;
  reduceIntensityOnFatigue?: boolean;
  restWhenExhausted?: boolean;
  basic?: boolean;
  startAt?: number;
  endAt?: number | null;
  /** Fase de uma sequência de método (§32). */
  sequence?: RoutineDefinition['sequence'];
}

export const DEFAULT_TRAINING: RoutineDefinition['training'] = { quality: 'adequate', guidance: 'none', resources: 'basic', environment: 'normal', methodId: null, subject: null };

export function buildRoutine(id: string, characterId: string, spec: RoutineSpec, now: number): RoutineDefinition {
  return {
    id, characterId, name: spec.name.slice(0, 80), description: (spec.description ?? '').slice(0, 400), category: spec.category, basic: spec.basic ?? false,
    createdAt: now, startAt: spec.startAt ?? now, endAt: spec.endAt ?? null, recurrence: spec.recurrence, timing: spec.timing, durationMinutes: spec.durationMinutes,
    activityId: spec.activityId, intensity: spec.intensity, priority: spec.priority, training: spec.training ?? { ...DEFAULT_TRAINING }, objectives: spec.objectives ?? [],
    projectIds: spec.projectIds ?? [], requirements: spec.requirements ?? [], locationIds: spec.locationIds ?? [], conditions: spec.conditions ?? [], variants: spec.variants ?? [],
    policies: {
      adaptation: { reduceIntensityOnFatigue: spec.reduceIntensityOnFatigue ?? true, restWhenExhausted: spec.restWhenExhausted ?? true, substituteActivityId: spec.substituteActivityId ?? null },
      conflict: spec.policies?.conflict ?? 'reschedule', onConditionFail: spec.policies?.onConditionFail ?? 'postpone', suspendOnSevereInjury: spec.policies?.suspendOnSevereInjury ?? true,
    },
    status: 'active', statusReason: '', statusSince: now, statusBy: 'player', linkedFrom: null, sequence: spec.sequence ?? null, backlogMinutes: 0,
    stats: { planned: 0, done: 0, missed: 0, rescheduled: 0, blocked: 0, minutes: 0, lastResult: '', lastAt: null }, notes: [], version: 1,
  };
}

const daily = { pattern: { kind: 'daily' as const }, academic: 'any' as const, seasons: [] };
const flexWin = (pref: number, from: number, to: number, min: number) => ({ kind: 'flexible' as const, preferredStart: pref, windowStart: from, windowEnd: to, minUsefulMinutes: min, divisible: false });

/** Necessidades básicas automáticas (editáveis; não removíveis sem substituta). */
export function basicRoutineSpecs(wakeMinute: number): RoutineSpec[] {
  return [
    {
      name: 'Sono', category: 'sleep', activityId: 'sleep', recurrence: daily, timing: { kind: 'fixed', start: (wakeMinute - 8 * 60 + 1440) % 1440 }, durationMinutes: 8 * 60,
      intensity: 'light', priority: 'very-high', basic: true, description: 'Desperta no horário configurado; a duração segue a necessidade de sono (idade ou perfil).',
      policies: { conflict: 'shorten', onConditionFail: 'postpone', suspendOnSevereInjury: false }, reduceIntensityOnFatigue: false, restWhenExhausted: false,
    },
    { name: 'Higiene da manhã', category: 'hygiene', activityId: 'hygiene', recurrence: daily, timing: flexWin(wakeMinute, wakeMinute - 60, wakeMinute + 180, 10), durationMinutes: 30, intensity: 'light', priority: 'normal', basic: true, policies: { conflict: 'shorten', onConditionFail: 'postpone', suspendOnSevereInjury: false } },
    { name: 'Café da manhã', category: 'meal', activityId: 'meal', recurrence: daily, timing: flexWin(wakeMinute + 30, wakeMinute - 30, wakeMinute + 180, 15), durationMinutes: 30, intensity: 'light', priority: 'high', basic: true, policies: { conflict: 'reschedule', onConditionFail: 'postpone', suspendOnSevereInjury: false } },
    { name: 'Almoço', category: 'meal', activityId: 'meal', recurrence: daily, timing: flexWin(12 * 60 + 30, 11 * 60 + 30, 14 * 60 + 30, 15), durationMinutes: 45, intensity: 'light', priority: 'high', basic: true, policies: { conflict: 'reschedule', onConditionFail: 'postpone', suspendOnSevereInjury: false } },
    { name: 'Jantar', category: 'meal', activityId: 'meal', recurrence: daily, timing: flexWin(19 * 60, 18 * 60, 21 * 60, 15), durationMinutes: 45, intensity: 'light', priority: 'high', basic: true, policies: { conflict: 'reschedule', onConditionFail: 'postpone', suspendOnSevereInjury: false } },
    { name: 'Higiene da noite', category: 'hygiene', activityId: 'hygiene', recurrence: daily, timing: flexWin(20 * 60 + 30, 18 * 60, 1440, 10), durationMinutes: 15, intensity: 'light', priority: 'normal', basic: true, policies: { conflict: 'shorten', onConditionFail: 'postpone', suspendOnSevereInjury: false } },
  ];
}

/** Transições permitidas pelo jogador. Abandonada é terminal (reativar = nova rotina vinculada). */
export const ALLOWED_TRANSITIONS: Record<RoutineStatus, readonly RoutineStatus[]> = {
  active: ['paused', 'completed', 'abandoned', 'suspended'],
  paused: ['active', 'completed', 'abandoned'],
  blocked: ['active', 'paused', 'completed', 'abandoned'],
  suspended: ['active', 'paused', 'completed', 'abandoned'],
  completed: ['active', 'abandoned'],
  abandoned: [],
};

export function transitionError(r: RoutineDefinition, to: RoutineStatus, all: readonly RoutineDefinition[]): string | null {
  if (r.status === to) return 'A rotina já está neste estado.';
  if (r.status === 'abandoned') return 'Rotina abandonada é definitiva. Use “reativar” para criar uma nova rotina vinculada.';
  if (!ALLOWED_TRANSITIONS[r.status].includes(to)) return `Transição não permitida (${r.status} → ${to}).`;
  if (r.basic && (to === 'abandoned' || to === 'paused' || to === 'completed')) {
    const kind = findTimeActivity(r.activityId)?.engine.kind;
    const substitute = all.some((x) => x.id !== r.id && x.characterId === r.characterId && x.status === 'active' && findTimeActivity(x.activityId)?.engine.kind === kind);
    if (!substitute) return 'Necessidade básica: crie uma rotina substituta antes de removê-la.';
  }
  return null;
}

/** Plano multidisciplinar: distribui horas semanais por área em dias diferentes, sem sobrecarga. */
export function multidisciplinaryPlan(areas: ReadonlyArray<{ activityId: string; hoursPerWeek: number; priority?: RoutineDefinition['priority'] }>): RoutineSpec[] {
  const out: RoutineSpec[] = [];
  let slot = 0;
  for (const a of areas) {
    const def = findTimeActivity(a.activityId);
    if (!def || a.hoursPerWeek <= 0) continue;
    const sessions = Math.max(1, Math.min(6, Math.round(a.hoursPerWeek / Math.max(0.5, def.duration.default / 60))));
    const minutes = Math.max(def.duration.min, Math.min(def.duration.max, Math.round((a.hoursPerWeek * 60) / sessions / 5) * 5));
    const days = [1, 2, 3, 4, 5, 6, 0].filter((_, i) => (i + slot) % Math.max(1, Math.round(7 / sessions)) === 0).slice(0, sessions);
    out.push({
      name: def.label, category: def.bucket === 'training' ? 'training' : def.bucket === 'research' ? 'research' : def.bucket === 'rest' ? 'rest' : 'study',
      activityId: def.id, recurrence: { pattern: { kind: 'weekdays', days: days.length ? days : [1] }, academic: 'any', seasons: [] },
      timing: flexWin(9 * 60 + (slot % 4) * 120, 7 * 60, 21 * 60, Math.min(minutes, 30)), durationMinutes: minutes, intensity: 'moderate', priority: a.priority ?? 'normal',
    });
    slot += 1;
  }
  return out;
}

/** Treinamento progressivo: fases encadeadas (leve → moderada → intensa) com datas de início/fim. */
export function progressiveTraining(base: RoutineSpec, start: number, weeksPerPhase: number): RoutineSpec[] {
  const WEEK = 7 * 1440;
  const phases: Array<RoutineDefinition['intensity']> = ['light', 'moderate', 'intense'];
  return phases.map((intensity, i) => ({
    ...base, name: `${base.name} — fase ${i + 1}`, intensity, startAt: start + i * weeksPerPhase * WEEK,
    endAt: i === phases.length - 1 ? null : start + (i + 1) * weeksPerPhase * WEEK,
  }));
}
