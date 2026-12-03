/**
 * Perfil temporal do personagem na interface (etapa 4): necessidade de sono (pela idade ou
 * configurada), horário de despertar, local base e meios de transporte. Meios futuros aparecem
 * como indisponíveis, com a etapa prevista — nunca como opção funcional.
 */
import { NeedsRules } from '@/data/rules/timeRules';
import { LOCATIONS, TRANSPORTS } from '@/data/time/locations';
import type { TimeState } from '@/services/validation/timeSchemas';
import { dayIndexOf, formatTime } from '../calendar';
import { dayContext, sleepNeedHours, type TimeCharacter } from '../context';
import { profileOf } from '../current';

export interface ProfileView {
  characterId: string;
  sleepNeedConfigured: number | null;
  sleepNeedByAge: number;
  sleepNeedLabel: string;
  wakeMinute: number;
  wakeLabel: string;
  baseLocationId: string;
  locations: Array<{ value: string; label: string }>;
  transports: Array<{ id: string; label: string; implemented: boolean; enabled: boolean; note: string; futureStage: number | null; always: boolean }>;
  resources: string[];
}

export function profileView(src: { time: TimeState; tc: TimeCharacter }): ProfileView {
  const t = src.time;
  const p = profileOf(t, src.tc.id);
  const ctx = dayContext(t, p, src.tc, dayIndexOf(t.clock.now));
  const byAge = sleepNeedHours({ ...p, sleepNeedHours: null }, ctx.age);
  const sleep = t.routines.find((r) => r.characterId === p.characterId && r.basic && r.activityId === 'sleep' && r.status === 'active' && r.timing.kind === 'fixed');
  const wake = sleep && sleep.timing.kind === 'fixed' ? (sleep.timing.start + sleep.durationMinutes) % 1440 : NeedsRules.defaultWakeMinute;
  return {
    characterId: p.characterId,
    sleepNeedConfigured: p.sleepNeedHours,
    sleepNeedByAge: byAge,
    sleepNeedLabel: p.sleepNeedHours !== null ? `${p.sleepNeedHours.toLocaleString('pt-BR')} h (configurada)` : `${byAge.toLocaleString('pt-BR')} h (pela idade)`,
    wakeMinute: wake,
    wakeLabel: formatTime(wake),
    baseLocationId: p.baseLocationId,
    locations: LOCATIONS.map((l) => ({ value: l.id, label: l.label })),
    // Caminhada e transporte trouxa estão sempre disponíveis; o Expresso é usado automaticamente
    // pelos estudantes nos dias de ida e volta. Os demais dependem de conhecimento/licença (etapas futuras).
    transports: TRANSPORTS.map((tr) => {
      const always = tr.id === 'walk' || tr.id === 'muggle-transport' || tr.id === 'hogwarts-express';
      return { id: tr.id, label: tr.label, implemented: tr.implemented, always, enabled: always || p.transports.includes(tr.id), note: tr.note, futureStage: tr.futureStage };
    }),
    resources: [...p.resources],
  };
}
