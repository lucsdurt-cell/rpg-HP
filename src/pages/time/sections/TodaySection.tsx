import { useMemo } from 'react';
import { DayAgenda } from '@/components/time/DayAgenda';
import type { TimeSim } from '@/engine/time/advance';
import { dayIndexOf } from '@/engine/time/calendar';
import { dayAgendaView } from '@/engine/time/presentation/agendaView';

/** Aba "Hoje" e "Amanhã": o plano real do dia e a previsão do dia seguinte. */
export function TodaySection({ sim }: { sim: TimeSim }) {
  const today = dayIndexOf(sim.time.clock.now);
  const agenda = useMemo(() => dayAgendaView(sim, today), [sim, today]);
  const tomorrow = useMemo(() => dayAgendaView(sim, today + 1), [sim, today]);
  return (
    <div className="grid grid-cols-1 gap-5 xl:grid-cols-2">
      <DayAgenda agenda={agenda} />
      <DayAgenda agenda={tomorrow} />
    </div>
  );
}
