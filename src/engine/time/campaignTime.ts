/**
 * Ponte entre a campanha persistida e o motor temporal (etapa 4). O relógio do mundo
 * (`state.time.clock.now`) é a FONTE ÚNICA de verdade; `world.currentDate` é apenas o dia
 * derivado dele, mantido em sincronia para os sistemas anteriores (motor da etapa 3).
 */
import type { CampaignRecord, ProtagonistRecord } from '@/services/validation/creationSchemas';
import type { TimeState } from '@/services/validation/timeSchemas';
import type { EngineCharacter } from '@/engine/mechanics/character';
import { engineCharacterFromCampaign } from '@/engine/mechanics/factory';
import type { TimeSim } from './advance';
import { dateOf, type WorldDate } from './calendar';
import { timeCharacterOf } from './context';
import { createInitialTimeState } from './initialState';

/** Escola → calendário e local do período letivo. Locais de outras escolas: etapas 10 e 17. */
export function schoolSetup(schoolId: ProtagonistRecord['education']['schoolId']): { schoolId: string | null; termLocationId: string | null } {
  if (schoolId === 'hogwarts') return { schoolId: 'hogwarts', termLocationId: 'hogwarts' };
  if (schoolId === 'none' || schoolId === 'home-education') return { schoolId: null, termLocationId: null };
  return { schoolId, termLocationId: null };
}

export { timeCharacterOf };

export function createCampaignTime(p: Pick<ProtagonistRecord, 'id' | 'birthDate' | 'identity' | 'education'>, startDate: WorldDate): TimeState {
  const base = createInitialTimeState({ characterId: p.id, regionId: p.identity.nationalityId, startDate });
  const school = schoolSetup(p.education.schoolId);
  return { ...base, profiles: base.profiles.map((pr) => ({ ...pr, schoolId: school.schoolId, termLocationId: school.termLocationId })) };
}

export function simFromCampaign(c: CampaignRecord): TimeSim {
  return { time: c.state.time, char: engineCharacterFromCampaign(c), tc: timeCharacterOf(c.state.protagonist) };
}

/** Aplica o resultado de um avanço/comando à campanha (relógio, mecânica e data derivada). */
export function applySim(c: CampaignRecord, time: TimeState, mechanics: EngineCharacter['mechanics']): CampaignRecord {
  return { ...c, world: { ...c.world, currentDate: dateOf(time.clock.now) }, state: { ...c.state, time, mechanics } };
}
