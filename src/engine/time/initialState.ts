/**
 * Estado temporal inicial de uma campanha (etapa 4). Nada é inventado: relógio na data de
 * início (8h), necessidades básicas automáticas, nenhum compromisso, projeto ou acontecimento.
 */
import { CalendarRules, NeedsRules, TIME_RULES_VERSION } from '@/data/rules/timeRules';
import { TIME_SCHEMA_VERSION, type TimeState } from '@/services/validation/timeSchemas';
import { minuteOfDate, type WorldDate } from './calendar';
import { emptyDayLog } from './ledger';
import { basicRoutineSpecs, buildRoutine } from './routines';
import { REGIONS } from './seasons';

export interface InitialTimeInput {
  characterId: string;
  regionId: string;
  startDate: WorldDate;
}

export function createInitialTimeState(input: InitialTimeInput): TimeState {
  const now = minuteOfDate(input.startDate, Math.floor(CalendarRules.defaultStartMinuteOfDay / 60), CalendarRules.defaultStartMinuteOfDay % 60);
  const regionId = REGIONS[input.regionId] ? input.regionId : 'other';
  const routines = basicRoutineSpecs(NeedsRules.defaultWakeMinute).map((spec, i) => buildRoutine(`basic-${i + 1}`, input.characterId, spec, now));
  return {
    schemaVersion: TIME_SCHEMA_VERSION,
    rulesVersion: TIME_RULES_VERSION,
    clock: { now, origin: now },
    regionId,
    automation: {
      runRoutines: true, rescheduleFlexible: true, prioritizeRest: true, adjustIntensity: true, consolidate: false, attendClassesAutomatically: true,
      stopOn: ['events', 'risk', 'projects', 'rank', 'birthdays', 'appointments', 'goals'], defaultPolicy: 'balanced',
    },
    profiles: [
      {
        characterId: input.characterId, simulationLevel: 'detailed', baseLocationId: 'home', termLocationId: 'hogwarts', schoolId: 'hogwarts',
        sleepNeedHours: null, sleepDebtMinutes: 0, lastSleepEndAt: now - (CalendarRules.defaultStartMinuteOfDay - NeedsRules.defaultWakeMinute), nutrition: 'fed', missedMeals: 0,
        resources: [], transports: ['walk', 'muggle-transport'], longevity: { biologicalOffsetYears: 0, conditions: [] },
      },
    ],
    routines, appointments: [], projects: [], events: [], flags: {}, decisions: [], advance: null, pendingSegments: [], timeline: [], summaries: [], series: [], reports: [],
    processed: [], academicOverrides: [], planVersion: 0, dayPlan: null, dayLog: emptyDayLog(Math.floor(now / 1440), now), seq: 0,
  };
}
