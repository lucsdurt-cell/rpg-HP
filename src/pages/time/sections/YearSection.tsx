import { useMemo, useState } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { YearCalendar } from '@/components/time/YearCalendar';
import { Button } from '@/components/ui/Button';
import { IconButton } from '@/components/ui/IconButton';
import type { TimeSim } from '@/engine/time/advance';
import { dateOf } from '@/engine/time/calendar';
import { yearView } from '@/engine/time/presentation/yearView';
import type { MonthFocus } from './MonthSection';

/**
 * Aba "Ano": os doze meses do ano escolhido com fases escolares, dias marcados e contagens;
 * "Abrir" leva o mês para a aba "Mês". Navegar entre anos nunca avança o relógio.
 */
export function YearSection({ sim, onOpenMonth }: { sim: TimeSim; onOpenMonth: (focus: MonthFocus) => void }) {
  const [year, setYear] = useState(() => dateOf(sim.time.clock.now).year);
  const view = useMemo(() => yearView(sim, year), [sim, year]);
  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center gap-1.5">
        <IconButton size="sm" label="Ano anterior" icon={<ChevronLeft />} disabled={view.prevYear === null} onClick={() => view.prevYear !== null && setYear(view.prevYear)} />
        <Button size="sm" variant="secondary" onClick={() => setYear(view.currentYear)} disabled={view.containsToday}>
          Este ano
        </Button>
        <IconButton size="sm" label="Ano seguinte" icon={<ChevronRight />} disabled={view.nextYear === null} onClick={() => view.nextYear !== null && setYear(view.nextYear)} />
        <h3 className="ml-1 font-display text-lg text-heading" aria-live="polite">{view.label}</h3>
      </div>
      <p className="text-sm text-ink-secondary">
        {view.totalsText} Mostra só o que já é conhecido: compromissos, lembretes, aniversários e acontecimentos públicos — acontecimentos ocultos não aparecem. Abra um mês para ver cada dia em detalhe.
      </p>
      <YearCalendar view={view} onOpenMonth={(m) => onOpenMonth({ year: m.year, month: m.month, day: m.focusDay })} />
    </div>
  );
}
