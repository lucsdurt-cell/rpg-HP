import { useMemo, useRef } from 'react';
import { useGameOutlet } from '@/components/layout/GameOutletContext';
import type { TimeSim } from '@/engine/time/advance';
import { simFromCampaign, timeCharacterOf } from '@/engine/time/campaignTime';
import type { TimeViewSource } from '@/engine/time/presentation/clockView';
import type { CampaignRecord } from '@/services/validation/creationSchemas';
import { useCampaignStore } from '@/stores/campaignStore';
import { useSessionStore } from '@/stores/sessionStore';

export interface TimeSimState {
  /**
   * Simulação temporal da campanha ativa (somente leitura). Durante um avanço em execução fica
   * CONGELADA no estado do início, para que agendas e relatórios pesados não sejam recalculados a
   * cada ponto de controle (desempenho em aparelhos modestos); atualiza ao final do avanço.
   */
  sim: TimeSim | null;
  /** Relógio ao vivo (leve), sempre atualizado — inclusive durante o avanço. */
  live: TimeViewSource | null;
  running: boolean;
  isDemo: boolean;
}

/** Fonte temporal das páginas de tempo. Nula na demonstração ou sem campanha ativa. */
export function useTimeSim(): TimeSimState {
  const { view } = useGameOutlet();
  const campaign = useCampaignStore((s) => s.campaign);
  const running = useCampaignStore((s) => !!s.advanceUi?.running);
  const activeId = useSessionStore((s) => s.activeCampaignId);
  const real = !view.isDemo && campaign && campaign.id === activeId ? campaign : null;
  const frozen = useRef<CampaignRecord | null>(null);
  if (!running || frozen.current?.id !== real?.id) frozen.current = real;
  const shown = running ? frozen.current : real;
  const sim = useMemo(() => (shown ? simFromCampaign(shown) : null), [shown]);
  const live = useMemo<TimeViewSource | null>(() => (real ? { time: real.state.time, tc: timeCharacterOf(real.state.protagonist) } : null), [real]);
  return { sim, live, running, isDemo: view.isDemo };
}
