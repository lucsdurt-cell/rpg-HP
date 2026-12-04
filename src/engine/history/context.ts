/**
 * Ponte entre a campanha e a linha temporal (etapa 8). Puro. Lê só dados confirmados: o relógio
 * da etapa 4 (`state.time.clock`), a ficha (atributos efetivos) e a situação escolar derivada.
 * O protagonista é "alcançável" pelo mundo bruxo quando nasceu nele, quando já sabe da magia ou
 * quando já está na escola (nascidos-trouxas antes da carta não leem o Profeta Diário).
 */
import { ATTRIBUTE_IDS } from '@/types/creationEnums';
import { attributeView } from '@/engine/mechanics/attributes';
import { engineCharacterFromCampaign } from '@/engine/mechanics/factory';
import { narrativeSubject } from '@/engine/narrative/subject';
import { minuteOfDate } from '@/engine/time/calendar';
import type { CampaignRecord } from '@/services/validation/creationSchemas';
import type { HistoryState } from '@/services/validation/historySchemas';
import type { SelfContext } from './conditions';
import { defaultConfig, initHistory, syncHistory, type SyncReport } from './core';

export function selfContextOf(c: CampaignRecord): SelfContext {
  const s = narrativeSubject(c);
  const p = c.state.protagonist;
  const ch = engineCharacterFromCampaign(c);
  const attrs: Record<string, number> = {};
  for (const a of ATTRIBUTE_IDS) attrs[a] = Math.floor(attributeView(ch, a).effective + 1e-9);
  const schoolId = p.education.schoolId;
  const enrolled = schoolId !== 'none' && schoolId !== 'home-education';
  const inSchool = s.school.kind === 'in-school' && enrolled;
  const reachable = p.origin.ancestry !== 'muggle-born' || inSchool || s.school.kind === 'post-school' || p.knowledge?.level !== 'none';
  return {
    id: p.id,
    reachable,
    atSchool: s.inSchoolTerm,
    schoolId,
    schoolYear: s.school.kind === 'in-school' ? s.school.year : null,
    attrs,
  };
}

/** Minuto de início da campanha (origem do relógio da etapa 4). */
export function campaignStartAt(c: CampaignRecord): number {
  const o = c.state.time?.clock.origin;
  if (typeof o === 'number') return o;
  const d = c.world.startDate;
  return minuteOfDate({ year: d.year, month: d.month, day: d.day });
}

export function historyCtx(c: CampaignRecord) {
  return { self: selfContextOf(c), seed: c.seed, startAt: campaignStartAt(c) };
}

/**
 * Garante a história da campanha (inicializa na primeira vez, sem inventar nada) e sincroniza até
 * o relógio atual. Campanhas antigas sem `state.history` ganham a camada aqui — sem migração.
 */
export function ensureSynced(c: CampaignRecord): { history: HistoryState; report: SyncReport | null; initialized: boolean } {
  const ctx = historyCtx(c);
  let h = c.state.history;
  let initialized = false;
  if (!h) {
    h = initHistory({ now: ctx.startAt, seed: ctx.seed, startAt: ctx.startAt, self: ctx.self, config: defaultConfig(c.settings.rules.canonFidelity) }).state;
    initialized = true;
  }
  const now = c.state.time.clock.now;
  const r = syncHistory(h, { now, seed: ctx.seed, self: ctx.self });
  return { history: r.state, report: r.report, initialized };
}
