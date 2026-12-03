/** Converte a campanha real nos modelos de exibição do painel (sem valores inventados). */
import { MOTIVATION_INFO, KINSHIP_INFO, BOND_INFO, SCENARIO_INFO } from '@/data/creation/options';
import { findEra, DATE_CERTAINTY_LABEL } from '@/data/creation/eras';
import type { CampaignRecord } from '@/services/validation/creationSchemas';
import type { ContextPanelView, MoneyView, SaveIndicatorState, TopBarView } from '@/types/view';
import { EMPTY_CONTEXT } from '@/types/view';
import { ageAt } from './dates';
import { splitKnuts } from './money';
import { fullName } from './introChapter';
import { engineCharacterFromCampaign } from '@/engine/mechanics/factory';
import { rankView } from '@/engine/mechanics/ranks';
import { energyAvailable, energyMax, healthCurrent, healthMax } from '@/engine/mechanics/vitals';
import { timeCharacterOf } from '@/engine/time/context';
import {
  clockTopBar,
  notificationContextItems,
  projectContextItems,
  routineContextItems,
  taskContextItems,
  upcomingContextItems,
} from '@/engine/time/presentation/clockView';

export const knutsToMoney = (total: number): MoneyView => splitKnuts(total);

const timeCharacter = (c: CampaignRecord) => timeCharacterOf(c.state.protagonist);

/** `saveState` vem do estado real de salvamento (store); o padrão serve a usos sem interface. */
export function campaignTopBar(c: CampaignRecord, portraitUrl: string | null = null, saveState: SaveIndicatorState = 'saved', saveMessage: string | null = null): TopBarView {
  const p = c.state.protagonist;
  const ch = engineCharacterFromCampaign(c);
  const rank = rankView(ch);
  const f = ch.mechanics.vitals.fatigue;
  const maxFatigue = Math.max(f.physical, f.mental, f.magical) / 100;
  // O relógio do mundo é a fonte única de verdade (data, horário e local). Antes de qualquer
  // passagem de tempo, o local exibido é a situação narrativa inicial escolhida na criação.
  const clock = clockTopBar({ time: c.state.time, tc: timeCharacter(c) });
  const scenario = c.initialContext.locationLabel || SCENARIO_INFO[c.initialContext.scenarioId].label;
  return {
    name: fullName(c),
    age: ageAt(p.birthDate, clock.date),
    house: p.education.assignedHouse,
    rank: rank.qualitativePending ? `${rank.consolidated} (patamar ${rank.numeric})` : rank.consolidated,
    portraitUrl,
    date: clock.date,
    timeLabel: clock.timeLabel,
    location: clock.atOrigin ? scenario : clock.location,
    resources: [
      { id: 'health', label: 'Saúde', current: Math.round(healthCurrent(ch.mechanics)), max: Math.round(healthMax(ch)) },
      { id: 'magic', label: 'Energia mágica', current: Math.round(energyAvailable(ch.mechanics) * 10) / 10, max: Math.round(energyMax(ch) * 10) / 10 },
      { id: 'fatigue', label: 'Fadiga', current: Math.round(maxFatigue), max: 100, invert: true },
    ],
    money: knutsToMoney(p.origin.socioeconomic.personalMoneyKnuts),
    saveState,
    saveMessage,
  };
}

export function campaignContext(c: CampaignRecord): ContextPanelView {
  const p = c.state.protagonist;
  const era = findEra(c.settings.eraId);
  const src = { time: c.state.time, tc: timeCharacter(c) };
  return {
    ...EMPTY_CONTEXT,
    objectives: [
      ...p.motivations.ids.map((m) => ({ id: `mot-${m}`, title: MOTIVATION_INFO[m].label, status: 'Ambição' })),
      ...(p.motivations.initialGoals ? [{ id: 'goal', title: 'Objetivo inicial', detail: p.motivations.initialGoals }] : []),
    ],
    relationships: c.state.family.map((m) => ({
      id: m.id,
      title: [m.firstName, m.lastName].filter(Boolean).join(' ') || 'Familiar sem nome',
      detail: KINSHIP_INFO[m.kinship].label,
      status: BOND_INFO[m.bond].label,
    })),
    projects: projectContextItems(src),
    upcoming: upcomingContextItems(src),
    tasks: taskContextItems(src),
    routine: routineContextItems(src),
    notifications: notificationContextItems(src),
    world: era
      ? [{ id: 'era', title: era.label, detail: `${era.period} · ${DATE_CERTAINTY_LABEL[era.certainty]}`, status: c.settings.customEraLabel || undefined }]
      : [],
  };
}
