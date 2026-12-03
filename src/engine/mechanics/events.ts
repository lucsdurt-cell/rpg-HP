/**
 * Eventos de progressão estruturados e histórico compacto. Eventos repetitivos são
 * sumarizados (contador) e a lista é limitada; marcos (rank, limite, talento) são preservados.
 */
import { HistoryRules, MECHANICS_RULES_VERSION } from '@/data/rules/mechanicsRules';
import type { CharacterMechanics, ProgressionEvent, ProgressionEventType } from '@/services/validation/mechanicsSchemas';
import type { GameDate } from '@/types/domain';
import { wholeValues } from './attributes';

export const SIGNIFICANT_EVENTS: ReadonlySet<ProgressionEventType> = new Set([
  'numeric-tier-reached', 'rank-consolidated', 'limit-reached', 'talent-manifested', 'knowledge-consolidated', 'rules-changed',
  'injury', 'evidence-registered', 'luck-shift', 'period-summary',
]);

export interface EventDraft {
  type: ProgressionEventType;
  origin: string;
  before?: Record<string, number | string>;
  after?: Record<string, number | string>;
  reason: string;
}

export function buildEvents(m: CharacterMechanics, drafts: readonly EventDraft[], operationId: string, date: GameDate | null): ProgressionEvent[] {
  return drafts.map((d, i) => ({
    id: `ev:${m.seq + 1}:${i}`,
    characterId: m.characterId,
    type: d.type,
    origin: d.origin.slice(0, 80),
    worldDate: date,
    before: d.before ?? {},
    after: d.after ?? {},
    reason: d.reason.slice(0, 240),
    rulesVersion: MECHANICS_RULES_VERSION,
    operationId,
    count: 1,
  }));
}

/**
 * Acrescenta eventos: eventos rotineiros iguais ao último do mesmo tipo/origem são somados
 * (count++); ao exceder o limite, descarta primeiro os rotineiros mais antigos.
 */
export function appendEvents(list: readonly ProgressionEvent[], events: readonly ProgressionEvent[]): ProgressionEvent[] {
  const out = [...list];
  for (const e of events) {
    const last = out[out.length - 1];
    if (last && !SIGNIFICANT_EVENTS.has(e.type) && last.type === e.type && last.origin === e.origin) {
      out[out.length - 1] = { ...e, id: last.id, before: last.before, count: last.count + 1 };
    } else out.push(e);
  }
  while (out.length > HistoryRules.maxEvents) {
    const idx = out.findIndex((e) => !SIGNIFICANT_EVENTS.has(e.type));
    out.splice(idx >= 0 ? idx : 0, 1);
  }
  return out;
}

/** Registra um instantâneo quando algum valor inteiro mudou; reduz a resolução dos antigos. */
export function appendSnapshot(m: CharacterMechanics, date: GameDate | null): CharacterMechanics['history'] {
  const values = wholeValues(m);
  const snaps = m.history.snapshots;
  const last = snaps[snaps.length - 1];
  if (last && Object.entries(values).every(([k, v]) => last.values[k as keyof typeof values] === v)) return m.history;
  let next = [...snaps, { seq: m.seq, date, values }];
  if (next.length > HistoryRules.maxSnapshots) {
    // Mantém o primeiro (valores iniciais) e os 40 mais recentes; o meio cai pela metade.
    const head = next[0];
    const recent = next.slice(-40);
    const middle = next.slice(1, -40).filter((_, i) => i % 2 === 0);
    next = head ? [head, ...middle, ...recent] : [...middle, ...recent];
  }
  return { ...m.history, snapshots: next };
}

export function rememberOperation(list: readonly string[], operationId: string): string[] {
  const next = [...list, operationId];
  return next.length > HistoryRules.maxProcessedOperations ? next.slice(-HistoryRules.maxProcessedOperations) : next;
}
