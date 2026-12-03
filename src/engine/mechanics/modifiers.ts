/**
 * Sistema genérico de modificadores (reutilizável por equipamentos, poções, encantamentos,
 * ferimentos, ambiente e talentos). Funções puras; nunca alteram o valor base nem o histórico.
 *
 * Ordem determinística: base → permanentes (consolidados) → aditivos temporários →
 * multiplicadores autorizados (produto recortado) → substituição autorizada → limites
 * mínimo/máximo → normalização (0..limite técnico, finito).
 */
import { AttributeRules, ModifierRules } from '@/data/rules/mechanicsRules';
import type { Modifier } from '@/services/validation/mechanicsSchemas';
import { modifierSchema } from '@/services/validation/mechanicsSchemas';
import { clamp, isSafeNumber } from './curve';

/** Tipos que representam desenvolvimento consolidado (contam para o rank). */
export const CONSOLIDATED_KINDS: ReadonlySet<Modifier['kind']> = new Set(['permanent', 'talent', 'training']);

export type ModifierInput = Omit<Modifier, 'stacks' | 'status' | 'stackLimit' | 'priority' | 'condition' | 'authorizedOverride' | 'remainingHours'> &
  Partial<Pick<Modifier, 'stackLimit' | 'priority' | 'condition' | 'authorizedOverride' | 'remainingHours'>>;

export type ModifierResult =
  | { ok: true; modifiers: Modifier[]; change: 'added' | 'refreshed' | 'stacked' | 'replaced' | 'kept-stronger' }
  | { ok: false; code: string; message: string };

const isActive = (m: Modifier, conditions: ReadonlySet<string>) =>
  m.status === 'active' && (m.condition === null || conditions.has(m.condition));

const contribution = (m: Modifier) => (m.operation === 'subtract' ? -Math.abs(m.value) : m.value) * m.stacks;

export interface ModifierBreakdown {
  base: number;
  permanent: number;
  consolidated: number;
  temporary: number;
  multiplier: number;
  override: number | null;
  floor: number | null;
  cap: number | null;
  effective: number;
}

/**
 * Calcula o valor efetivo de um alvo a partir do valor base e dos modificadores.
 * `conditionMultiplier` (fadiga, por exemplo) entra no passo de multiplicação, sem duplicar.
 */
export function resolveValue(
  base: number,
  target: string,
  modifiers: readonly Modifier[],
  opts: { conditions?: ReadonlySet<string>; conditionMultiplier?: number; techMax?: number } = {},
): ModifierBreakdown {
  const conditions = opts.conditions ?? new Set<string>();
  const relevant = modifiers.filter((m) => m.target === target && isActive(m, conditions));
  let permanent = 0;
  let temporary = 0;
  let product = 1;
  let override: Modifier | null = null;
  let floor: number | null = null;
  let cap: number | null = null;
  for (const m of relevant) {
    if (m.operation === 'add' || m.operation === 'subtract') {
      if (CONSOLIDATED_KINDS.has(m.kind)) permanent += contribution(m);
      else temporary += contribution(m);
    } else if (m.operation === 'multiply') product *= Math.pow(m.value, m.stacks);
    else if (m.operation === 'override') {
      if (m.authorizedOverride && (!override || m.priority > override.priority)) override = m;
    } else if (m.operation === 'min') floor = floor === null ? m.value : Math.max(floor, m.value);
    else if (m.operation === 'max') cap = cap === null ? m.value : Math.min(cap, m.value);
  }
  const consolidated = Math.max(0, base + permanent);
  const multiplier = clamp(product, ModifierRules.multiplierRange[0], ModifierRules.multiplierRange[1]) * (opts.conditionMultiplier ?? 1);
  let value = (consolidated + temporary) * multiplier;
  if (override) value = override.value;
  if (floor !== null) value = Math.max(value, floor);
  if (cap !== null) value = Math.min(value, cap);
  const techMax = opts.techMax ?? AttributeRules.techMax;
  value = isSafeNumber(value) ? clamp(value, 0, techMax) : 0;
  return { base, permanent, consolidated, temporary, multiplier, override: override?.value ?? null, floor, cap, effective: value };
}

/** Adiciona um modificador aplicando a política de acumulação; recusa entradas inválidas. */
export function addModifier(list: readonly Modifier[], input: ModifierInput): ModifierResult {
  const candidate: Modifier = {
    stackLimit: 1,
    priority: 0,
    condition: null,
    authorizedOverride: false,
    remainingHours: null,
    ...input,
    stacks: 1,
    status: 'active',
  };
  const parsed = modifierSchema.safeParse(candidate);
  if (!parsed.success) return { ok: false, code: 'invalid-modifier', message: `Modificador inválido: ${parsed.error.issues[0]?.message ?? ''}` };
  const m = parsed.data;
  if (m.operation === 'multiply' && (m.value <= 0 || m.value > ModifierRules.multiplierRange[1]))
    return { ok: false, code: 'invalid-multiplier', message: 'Multiplicador fora do intervalo autorizado.' };
  if (m.operation === 'override' && !m.authorizedOverride)
    return { ok: false, code: 'unauthorized-override', message: 'Substituição de valor exige autorização explícita.' };
  if (list.some((x) => x.id === m.id)) return { ok: false, code: 'duplicate-modifier', message: 'Este modificador já foi aplicado.' };
  if (list.filter((x) => x.status === 'active').length >= ModifierRules.maxActive)
    return { ok: false, code: 'too-many-modifiers', message: 'Limite de modificadores ativos atingido.' };

  const existingIndex = list.findIndex((x) => x.sourceId === m.sourceId && x.target === m.target && x.status === 'active');
  const existing = existingIndex >= 0 ? list[existingIndex] : undefined;
  if (!existing || m.stacking === 'independent') return { ok: true, modifiers: [...list, m], change: 'added' };

  const replaceAt = (next: Modifier) => list.map((x, i) => (i === existingIndex ? next : x));
  const longer = (a: number | null, b: number | null) => (a === null || b === null ? null : Math.max(a, b));
  switch (m.stacking) {
    case 'none':
      return { ok: false, code: 'not-stackable', message: 'Efeito não acumulável: já está ativo a partir da mesma origem.' };
    case 'refresh':
      return { ok: true, modifiers: replaceAt({ ...existing, remainingHours: longer(existing.remainingHours, m.remainingHours) }), change: 'refreshed' };
    case 'highest': {
      const stronger = Math.abs(m.value - (m.operation === 'multiply' ? 1 : 0)) > Math.abs(existing.value - (existing.operation === 'multiply' ? 1 : 0));
      return stronger ? { ok: true, modifiers: replaceAt(m), change: 'replaced' } : { ok: true, modifiers: [...list], change: 'kept-stronger' };
    }
    case 'limited':
      if (existing.stacks < existing.stackLimit)
        return { ok: true, modifiers: replaceAt({ ...existing, stacks: existing.stacks + 1, remainingHours: longer(existing.remainingHours, m.remainingHours) }), change: 'stacked' };
      return { ok: true, modifiers: replaceAt({ ...existing, remainingHours: longer(existing.remainingHours, m.remainingHours) }), change: 'refreshed' };
    case 'replace':
      return { ok: true, modifiers: replaceAt(m), change: 'replaced' };
    default:
      return { ok: false, code: 'invalid-stacking', message: 'Política de acumulação desconhecida.' };
  }
}

export function removeModifier(list: readonly Modifier[], id: string): { modifiers: Modifier[]; removed: Modifier | null } {
  const removed = list.find((m) => m.id === id) ?? null;
  return { modifiers: list.filter((m) => m.id !== id), removed };
}

/**
 * Avança a duração dos modificadores temporários por horas de jogo AUTORIZADAS (treino,
 * descanso; na etapa 4, o calendário). Nunca usa o relógio real.
 */
export function advanceModifiers(list: readonly Modifier[], hours: number): { modifiers: Modifier[]; expired: Modifier[] } {
  if (!(hours > 0)) return { modifiers: [...list], expired: [] };
  const expired: Modifier[] = [];
  const modifiers: Modifier[] = [];
  for (const m of list) {
    if (m.remainingHours === null || m.status !== 'active') {
      modifiers.push(m);
      continue;
    }
    const remaining = Math.max(0, m.remainingHours - hours);
    if (remaining <= 0) expired.push(m);
    else modifiers.push({ ...m, remainingHours: remaining });
  }
  return { modifiers, expired };
}
