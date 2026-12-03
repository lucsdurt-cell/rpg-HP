import { useMemo, useState } from 'react';
import { ChevronLeft, ChevronRight, ChevronsLeft, ChevronsRight } from 'lucide-react';
import { DayAgenda } from '@/components/time/DayAgenda';
import { MonthCalendar } from '@/components/time/MonthCalendar';
import { Button } from '@/components/ui/Button';
import type { TimeSim } from '@/engine/time/advance';
import { dateFromDayNumber, dateOf, dayIndexOf } from '@/engine/time/calendar';
import { dayAgendaView, monthView } from '@/engine/time/presentation/agendaView';
import { clampCalendarDay } from '@/engine/time/presentation/weekView';

/** Mês (e dia selecionado) a abrir na grade, vindo da visão anual. */
export interface MonthFocus {
  year: number;
  month: number;
  day: number;
}

/**
 * Aba "Mês": grade mensal navegável e o detalhe do dia escolhido (real, previsão ou passado), com
 * navegação por dia, semana e mês e retorno a hoje. Navegar nunca avança o relógio. Aberta pela
 * visão anual (`focus`), mostra aquele mês e leva o foco ao dia selecionado.
 */
export function MonthSection({ sim, focus = null }: { sim: TimeSim; focus?: MonthFocus | null }) {
  const today = dayIndexOf(sim.time.clock.now);
  const [ym, setYm] = useState(() => {
    if (focus) return { year: focus.year, month: focus.month };
    const d = dateOf(sim.time.clock.now);
    return { year: d.year, month: d.month };
  });
  const [selected, setSelected] = useState<number>(() => (focus ? clampCalendarDay(focus.day) : today));
  const month = useMemo(() => monthView(sim, ym.year, ym.month), [sim, ym]);
  const agenda = useMemo(() => dayAgendaView(sim, selected), [sim, selected]);

  /** Seleciona um dia e mostra o mês dele na grade. */
  const go = (day: number) => {
    const d = clampCalendarDay(day);
    const date = dateFromDayNumber(d);
    setSelected(d);
    setYm({ year: date.year, month: date.month });
  };

  return (
    <div className="grid grid-cols-1 gap-5 xl:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)]">
      <MonthCalendar month={month} selectedDay={selected} onSelectDay={setSelected} onNavigate={setYm} onToday={() => go(today)} autoFocusSelected={focus !== null} />
      <div className="min-w-0">
        <div role="group" aria-label="Navegar pelos dias" className="mb-3 flex flex-wrap gap-1.5">
          <Button size="sm" variant="secondary" leftIcon={<ChevronsLeft aria-hidden className="size-3.5" />} onClick={() => go(selected - 7)}>Semana anterior</Button>
          <Button size="sm" variant="secondary" leftIcon={<ChevronLeft aria-hidden className="size-3.5" />} onClick={() => go(selected - 1)}>Dia anterior</Button>
          <Button size="sm" variant="secondary" rightIcon={<ChevronRight aria-hidden className="size-3.5" />} onClick={() => go(selected + 1)}>Dia seguinte</Button>
          <Button size="sm" variant="secondary" rightIcon={<ChevronsRight aria-hidden className="size-3.5" />} onClick={() => go(selected + 7)}>Semana seguinte</Button>
          {selected !== today && <Button size="sm" variant="ghost" onClick={() => go(today)}>Voltar a hoje</Button>}
        </div>
        <div aria-live="polite">
          <DayAgenda agenda={agenda} />
        </div>
      </div>
    </div>
  );
}
