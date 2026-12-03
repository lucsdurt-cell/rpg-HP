import { ArrowRight } from 'lucide-react';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { YEAR_LEGEND, type AcademicKind, type YearMonthView, type YearView } from '@/engine/time/presentation/yearView';
import { cn } from '@/utils/cn';

export interface YearCalendarProps {
  view: YearView;
  /** Abre o mês na grade mensal (aba "Mês"). */
  onOpenMonth: (month: YearMonthView) => void;
}

/** Fase escolar: cor E traço diferentes (contínuo, duplo, tracejado) — nunca só a cor. */
const PHASE_LINE: Record<AcademicKind, string> = {
  term: 'border-solid border-b-accent',
  exams: 'border-double border-b-warning',
  holiday: 'border-dashed border-b-success',
};

function MiniMonth({ m, weekdays, onOpen }: { m: YearMonthView; weekdays: readonly string[]; onOpen: () => void }) {
  const headingId = `ano-${m.year}-${m.month}`;
  return (
    <section aria-labelledby={headingId} className={cn('flex min-w-0 flex-col gap-2 rounded-ww border bg-surface p-3', m.containsToday ? 'border-accent' : 'border-line')}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h4 id={headingId} className="font-display text-base capitalize text-heading">
          {m.name}
        </h4>
        <div className="flex items-center gap-1.5">
          {m.containsToday && <Badge tone="accent">Mês atual</Badge>}
          <Button size="sm" variant="ghost" rightIcon={<ArrowRight aria-hidden className="size-3.5" />} aria-label={`Abrir ${m.label}`} onClick={onOpen}>
            Abrir
          </Button>
        </div>
      </div>
      {/* A miniatura é só visual: o mesmo conteúdo vem em texto logo abaixo (e na grade mensal, ao abrir). */}
      <table aria-hidden="true" className="w-full table-fixed border-collapse text-center">
        <thead>
          <tr>
            {weekdays.map((w, i) => (
              <th key={i} scope="col" className="pb-0.5 text-[0.65rem] font-medium text-ink-muted">{w}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {m.weeks.map((week, wi) => (
            <tr key={wi}>
              {week.map((d, di) => (
                <td key={di} className="p-px align-top">
                  {d && (
                    <span className={cn('flex h-7 flex-col items-center justify-start border-b-[3px] pt-0.5', d.academic ? PHASE_LINE[d.academic] : 'border-b-transparent')}>
                      <span className={cn('text-xs leading-tight tabular-nums text-ink', d.isToday && 'rounded-full bg-accent-fill px-1 font-semibold text-on-accent')}>{d.dayOfMonth}</span>
                      <span className={cn('mt-px size-1 rounded-full', d.marks > 0 ? 'bg-ink' : 'bg-transparent')} />
                    </span>
                  )}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
      <div className="flex flex-col gap-0.5 text-xs">
        <p className="text-ink">{m.summary}</p>
        {m.todayText && <p className="text-ink">{m.todayText}</p>}
        {m.markedText && <p className="text-ink-secondary">{m.markedText}</p>}
        {m.phaseText && <p className="text-ink-secondary">{m.phaseText}</p>}
      </div>
    </section>
  );
}

/**
 * Visão anual: doze meses em miniatura com fase escolar (linha sob o dia), dias marcados (ponto) e
 * hoje (destaque), com legenda e o mesmo conteúdo em texto. "Abrir" leva o mês para a grade mensal.
 */
export function YearCalendar({ view, onOpenMonth }: YearCalendarProps) {
  return (
    <div className="flex flex-col gap-3">
      <ul aria-label="Legenda da visão anual" className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-ink-secondary">
        {YEAR_LEGEND.map((l) => (
          <li key={l.academic} className="flex items-center gap-1.5">
            <span aria-hidden className={cn('inline-block h-2 w-6 border-b-[3px]', PHASE_LINE[l.academic])} />
            {l.label} ({l.line})
          </li>
        ))}
        <li className="flex items-center gap-1.5">
          <span aria-hidden className="inline-block size-1.5 rounded-full bg-ink" />
          Dia com marcações (ponto)
        </li>
        <li className="flex items-center gap-1.5">
          <span aria-hidden className="rounded-full bg-accent-fill px-1 font-semibold text-on-accent">{view.todayMarker}</span>
          Hoje (número destacado)
        </li>
      </ul>
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
        {view.months.map((m) => (
          <MiniMonth key={m.month} m={m} weekdays={view.weekdayInitials} onOpen={() => onOpenMonth(m)} />
        ))}
      </div>
    </div>
  );
}
