/** Utilidades dos testes da vida escolar (etapa 10). Apenas teste; nunca dado de campanha real. */
import { nico } from './nicoFixture';
import { runAdvance } from '@/engine/time/advance';
import { applySim, simFromCampaign } from '@/engine/time/campaignTime';
import { minuteOfDate } from '@/engine/time/calendar';
import { syncCampaignHistory } from '@/engine/history/narrative';
import { syncCampaignSocial } from '@/engine/npc/context';
import { syncCampaignSchool } from '@/engine/school/context';
import { schoolMilestones } from '@/engine/school/advance';
import type { CampaignRecord } from '@/services/validation/creationSchemas';

export const at = (y: number, m = 1, d = 1, h = 12, min = 0) => minuteOfDate({ year: y, month: m, day: d }, h, min);

/** Sincroniza tudo como a loja faz (história → vida social → escola). */
export function syncAll(c: CampaignRecord, social = true): CampaignRecord {
  let cur = syncCampaignHistory(c).campaign;
  if (social) {
    let guard = 0;
    do cur = syncCampaignSocial(cur).campaign;
    while (cur.state.social?.backlog && ++guard < 20);
  }
  return syncCampaignSchool(cur).campaign;
}

let op = 0;
/** Avança o tempo pelo motor real (rotinas executadas), parando nos marcos escolares, e sincroniza. */
export function advanceTo(c0: CampaignRecord, target: number, social = false): CampaignRecord {
  let c = syncAll(c0, social);
  for (const leg of schoolMilestones(c.state.time.clock.now, target)) {
    const r = runAdvance(simFromCampaign(c), { operationId: `t-adv-${++op}`, target: { kind: 'until', at: leg }, policy: 'accelerated', stopOn: [], keepRoutines: true, report: 'summary' });
    if (!r.ok) throw new Error(r.message);
    c = syncAll(applySim(c, r.sim.time, r.sim.char.mechanics), social);
  }
  return c;
}

/** Nico já selecionado (Grifinória por padrão), escola sincronizada no início do ano letivo. */
export function nicoAtSchool(house: 'gryffindor' | 'hufflepuff' | 'ravenclaw' | 'slytherin' = 'gryffindor', seed = 'NICO-10'): CampaignRecord {
  const c = nico('arriving-castle', seed);
  const p = c.state.protagonist;
  return syncAll({ ...c, state: { ...c.state, protagonist: { ...p, education: { ...p.education, assignedHouse: house } } } }, false);
}

/** Variante do Nico com outra data de nascimento (outro ano escolar na mesma data de início). */
export function nicoBorn(year: number, house: 'gryffindor' | 'hufflepuff' | 'ravenclaw' | 'slytherin' | null = 'gryffindor', seed = 'NICO-10'): CampaignRecord {
  const c = nico('arriving-castle', seed);
  const p = c.state.protagonist;
  const born = { ...c, state: { ...c.state, protagonist: { ...p, birthDate: { year, month: 3, day: 10 }, education: { ...p.education, assignedHouse: house } } } };
  return syncAll(born, false);
}

/** Variante sem Hogwarts (educação em casa ou outra escola). */
export function nicoElsewhere(schoolId: CampaignRecord['state']['protagonist']['education']['schoolId']): CampaignRecord {
  const c = nico('arriving-castle', 'NICO-10');
  const p = c.state.protagonist;
  return syncAll({ ...c, state: { ...c.state, protagonist: { ...p, education: { ...p.education, schoolId } } } }, false);
}
