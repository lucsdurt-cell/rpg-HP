/** Utilidades dos testes da linha temporal (etapa 8). Apenas teste. */
import { nico } from './nicoFixture';
import { historyCtx } from '@/engine/history/context';
import { defaultConfig, initHistory, syncHistory } from '@/engine/history/core';
import { executeHistoryCommand, type HistoryCommandContext } from '@/engine/history/commands';
import { minuteOfDate } from '@/engine/time/calendar';
import type { HistoryConfig, HistoryState } from '@/services/validation/historySchemas';
import type { SelfContext } from '@/engine/history/conditions';

export const at = (y: number, m = 1, d = 1, h = 12) => minuteOfDate({ year: y, month: m, day: d }, h);

export interface Sim { h: HistoryState; ctx: HistoryCommandContext }

export function setup(opts: { seed?: string; mode?: HistoryConfig['mode']; alterations?: string[]; self?: Partial<SelfContext>; config?: Partial<HistoryConfig> } = {}): Sim & { issues: string[] } {
  const c = nico('arriving-castle', opts.seed ?? 'NICO-72');
  const base = historyCtx(c);
  const ctx = { ...base, self: { ...base.self, ...opts.self } };
  const config = { ...defaultConfig('balanced'), ...(opts.mode ? { mode: opts.mode, naturalVariance: false } : {}), ...opts.config };
  const r = initHistory({ now: ctx.startAt, seed: ctx.seed, startAt: ctx.startAt, self: ctx.self, config }, opts.alterations ?? []);
  return { h: r.state, ctx, issues: r.issues };
}

export function runTo<T extends Sim>(s: T, y: number, m = 1, d = 1): T {
  const r = syncHistory(s.h, { now: at(y, m, d), seed: s.ctx.seed, self: s.ctx.self });
  return { ...s, h: r.state };
}

let op = 0;
export function act<T extends Sim>(s: T, cmd: Record<string, unknown>): T {
  op += 1;
  const r = executeHistoryCommand(s.h, { operationId: `t-${op}-${String(cmd.type)}`, ...cmd }, s.ctx, 'test');
  if (!r.ok) throw new Error(`${r.code}: ${r.message}`);
  return { ...s, h: r.state };
}

export const st = (s: Sim, id: string) => s.h.events[id]!.status;
export const out = (s: Sim, id: string) => s.h.events[id]!.outcome;
export const alive = (s: Sim, id: string) => s.h.people[id]!.alive;
