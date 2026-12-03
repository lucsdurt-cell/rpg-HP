import { useMemo, useState } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { WeekAgenda } from '@/components/time/WeekAgenda';
import { Button } from '@/components/ui/Button';
import { IconButton } from '@/components/ui/IconButton';
import { Select } from '@/components/ui/Select';
import type { TimeSim } from '@/engine/time/advance';
import { dayIndexOf } from '@/engine/time/calendar';
import { WEEK_FILTER_OPTIONS, weekStartOf, weekView, type WeekFilter } from '@/engine/time/presentation/weekView';

/**
 * Aba "Semana": sete dias do planejador real (hoje), previsões (futuro) ou registros (passado),
 * com filtro e conflitos. Navegar nunca avança o relógio.
 */
export function WeekSection({ sim }: { sim: TimeSim }) {
  const today = dayIndexOf(sim.time.clock.now);
  const [start, setStart] = useState(() => weekStartOf(today));
  const [filter, setFilter] = useState<WeekFilter>('no-needs');
  const week = useMemo(() => weekView(sim, start, filter), [sim, start, filter]);
  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div className="flex flex-wrap items-center gap-1.5">
          <IconButton size="sm" label="Semana anterior" icon={<ChevronLeft />} onClick={() => setStart(weekStartOf(week.prevStart))} />
          <Button size="sm" variant="secondary" onClick={() => setStart(weekStartOf(today))} disabled={week.containsToday}>
            Esta semana
          </Button>
          <IconButton size="sm" label="Semana seguinte" icon={<ChevronRight />} onClick={() => setStart(weekStartOf(week.nextStart))} />
          <h3 className="ml-1 font-display text-lg text-heading" aria-live="polite">{week.label}</h3>
        </div>
        <Select<WeekFilter> label="Exibir" value={filter} options={WEEK_FILTER_OPTIONS} onChange={setFilter} className="w-full sm:w-72" />
      </div>
      <p className="text-sm text-ink-secondary">
        {week.conflicts > 0
          ? `${week.conflicts} conflito(s) de agenda nesta semana: itens que o planejador não conseguiu encaixar (detalhes em cada dia).`
          : 'Nenhum conflito de agenda nesta semana.'}{' '}
        Hoje mostra o plano real; dias futuros são previsões com o estado atual; dias passados mostram só o que foi registrado.
      </p>
      <WeekAgenda week={week} />
    </div>
  );
}
