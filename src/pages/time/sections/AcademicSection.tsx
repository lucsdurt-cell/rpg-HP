import { useMemo, useState } from 'react';
import { AcademicCalendarPanel } from '@/components/time/AcademicCalendarPanel';
import type { TimeSim } from '@/engine/time/advance';
import type { WorldDate } from '@/engine/time/calendar';
import { academicCalendarView } from '@/engine/time/presentation/agendaView';
import { academicCalendarWithPeriod, academicTemplateFor } from '@/engine/time/presentation/forms';
import { useTimeActions } from '@/hooks/useTimeActions';

/** Aba "Calendário escolar": ano letivo com a natureza de cada data e ajustes da campanha. */
export function AcademicSection({ sim }: { sim: TimeSim }) {
  const { run, pending } = useTimeActions();
  const [startYear, setStartYear] = useState<number | undefined>(undefined);
  const view = useMemo(() => academicCalendarView(sim, startYear), [sim, startYear]);

  const adjust = async (periodId: string, start: WorldDate, end: WorldDate) => {
    if (!view) return false;
    const calendar = academicCalendarWithPeriod(sim, view.startYear, periodId, start, end);
    if (!calendar) return false;
    return run('academic', (operationId) => ({ type: 'set-academic-calendar', operationId, calendar }), 'Datas ajustadas para esta campanha. O plano do dia foi recalculado.');
  };

  const restore = () => {
    if (!view) return;
    const calendar = academicTemplateFor(sim, view.startYear);
    if (calendar) void run('academic', (operationId) => ({ type: 'set-academic-calendar', operationId, calendar }), 'Datas do modelo restauradas.');
  };

  return (
    <AcademicCalendarPanel
      view={view}
      busy={pending === 'academic'}
      onShiftYear={(delta) => view && setStartYear(view.startYear + delta)}
      onCurrentYear={() => setStartYear(undefined)}
      onAdjust={adjust}
      onRestore={restore}
    />
  );
}
