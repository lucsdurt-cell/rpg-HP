/**
 * Ponte entre a campanha e a vida social (etapa 9). Pura. Lê só dados confirmados: relógio da
 * etapa 4, protagonista (casa, ingresso, idade) e a linha temporal da etapa 8.
 *
 * Campanhas antigas sem `state.social` ganham a camada aqui, na primeira sincronização — sem migração.
 */
import { ageInYears } from '@/engine/time/age';
import { dateOf } from '@/engine/time/calendar';
import { historyCtx } from '@/engine/history/context';
import { syncHistory } from '@/engine/history/core';
import type { CampaignRecord } from '@/services/validation/creationSchemas';
import type { SocialEvent, SocialReport, SocialState } from '@/services/validation/socialSchemas';
import { initSocial, syncSocial, type ProtagonistContext } from './simulate';

export function protagonistContext(c: CampaignRecord): ProtagonistContext {
  const p = c.state.protagonist;
  const hc = historyCtx(c);
  const now = c.state.time.clock.now;
  const year = hc.self.schoolYear;
  const today = dateOf(now);
  const startYearNow = today.month >= 9 ? today.year : today.year - 1;
  const b = p.birthDate;
  return {
    id: p.id,
    name: [p.identity.firstName, p.identity.lastName].filter(Boolean).join(' ') || 'Protagonista',
    atSchool: hc.self.atSchool,
    house: p.education.assignedHouse ?? null,
    entryYear: year !== null ? startYearNow - year + 1 : null,
    age: b ? ageInYears(b, today) : null,
  };
}

export interface SocialSyncOutcome {
  campaign: CampaignRecord;
  report: SocialReport | null;
  witnessed: SocialEvent[];
  initialized: boolean;
}

/**
 * Garante e sincroniza a vida social até o relógio. Se uma ação autônoma de NPC mudar a linha
 * temporal, a história é sincronizada de novo (as cascatas seguem as regras da etapa 8).
 */
export function syncCampaignSocial(c: CampaignRecord): SocialSyncOutcome {
  const hc = historyCtx(c);
  const self = protagonistContext(c);
  const now = c.state.time.clock.now;
  let social: SocialState | undefined = c.state.social;
  let initialized = false;
  if (!social) {
    // Começa na data ATUAL: nada de passado inventado para campanhas que já estavam em andamento.
    social = initSocial({ now, seed: c.seed, self, history: c.state.history ?? null });
    initialized = true;
  }
  const r = syncSocial(social, { now, seed: c.seed, self, history: c.state.history ?? null, historySelf: hc.self, startAt: hc.startAt });
  if (!initialized && r.state === c.state.social) return { campaign: c, report: null, witnessed: [], initialized };
  let history = r.history ?? c.state.history;
  if (history && history !== c.state.history) history = syncHistory(history, { now, seed: c.seed, self: hc.self }).state;
  return { campaign: { ...c, state: { ...c.state, social: r.state, ...(history ? { history } : {}) } }, report: r.report, witnessed: r.witnessed, initialized };
}
