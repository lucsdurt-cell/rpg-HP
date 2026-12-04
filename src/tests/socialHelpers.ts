/** Utilidades dos testes da vida social (etapa 9). Apenas teste; nunca dado de campanha real. */
import { nico } from './nicoFixture';
import { syncCampaignHistory } from '@/engine/history/narrative';
import { historyCtx } from '@/engine/history/context';
import { executeSocialCommand, type SocialCommandContext } from '@/engine/npc/commands';
import { protagonistContext, syncCampaignSocial } from '@/engine/npc/context';
import { minuteOfDate } from '@/engine/time/calendar';
import type { CampaignRecord } from '@/services/validation/creationSchemas';
import type { SocialEdge, SocialState } from '@/services/validation/socialSchemas';

export const at = (y: number, m = 1, d = 1, h = 12) => minuteOfDate({ year: y, month: m, day: d }, h);

/** Nico já selecionado para uma casa (para ter colegas de turma). */
export function nicoSorted(house: 'gryffindor' | 'hufflepuff' | 'ravenclaw' | 'slytherin' = 'gryffindor', seed = 'NICO-72'): CampaignRecord {
  const c = nico('arriving-castle', seed);
  const p = c.state.protagonist;
  return syncCampaignSocial({ ...c, state: { ...c.state, protagonist: { ...p, education: { ...p.education, assignedHouse: house } } } }).campaign;
}

/** Avança o relógio (apenas teste) e sincroniza linha temporal + vida social, como a loja faz. */
export function advance(c: CampaignRecord, minute: number): CampaignRecord {
  const moved = { ...c, state: { ...c.state, time: { ...c.state.time, clock: { ...c.state.time.clock, now: minute } } } };
  let cur = syncCampaignHistory(moved).campaign;
  let guard = 0;
  do {
    cur = syncCampaignSocial(cur).campaign;
  } while (cur.state.social?.backlog && ++guard < 20);
  return cur;
}

export function ctxOf(c: CampaignRecord): SocialCommandContext {
  const hc = historyCtx(c);
  return { self: protagonistContext(c), seed: c.seed, history: c.state.history ?? null, historySelf: hc.self, startAt: hc.startAt };
}

let op = 0;
export function social(c: CampaignRecord, cmd: Record<string, unknown>): { c: CampaignRecord; message: string; ok: boolean; code?: string } {
  op += 1;
  const r = executeSocialCommand(c.state.social!, { operationId: `t-${op}-${String(cmd.type)}`, at: c.state.time.clock.now, ...cmd }, ctxOf(c), 'test');
  if (!r.ok) return { c, message: r.message, ok: false, code: r.code };
  return { c: { ...c, state: { ...c.state, social: r.state, ...(r.history ? { history: r.history } : {}) } }, message: r.message, ok: true };
}

export const edge = (s: SocialState, from: string, to: string): SocialEdge | undefined => s.edges.find((e) => e.from === from && e.to === to);
