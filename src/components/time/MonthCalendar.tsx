import { useEffect, useRef, useState, type KeyboardEvent } from 'react';
import { ChevronLeft, ChevronRight, Route } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { IconButton } from '@/components/ui/IconButton';
import type { MonthCellView, MonthView } from '@/engine/time/presentation/agendaView';
import { cn } from '@/utils/cn';

export interface MonthCalendarProps {
  month: MonthView;
  selectedDay: number | null;
  onSelectDay: (day: number) => void;
  /** Recebe só meses dentro do calendário suportado (os extremos chegam como null e não navegam). */
  onNavigate: (target: { year: number; month: number }) => void;
  onToday: () => void;
  /** Leva o foco ao dia selecionado ao montar (ao chegar pela visão anual). */
  autoFocusSelected?: boolean;
}

const PHASE: Record<NonNullable<MonthCellView['academic']>, { short: string; label: string; cls: string }> = {
  term: { short: 'A', label: 'Aulas', cls: 'border-b-accent' },
  exams: { short: 'E', label: 'Exames', cls: 'border-b-warning' },
  holiday: { short: 'F', label: 'Férias', cls: 'border-b-success' },
};

const MARKER_DOT: Record<MonthCellView['markers'][number]['kind'], string> = { event: 'bg-arcane', appointment: 'bg-accent', birthday: 'bg-mystic' };

/**
 * Grade mensal navegável por teclado (setas, Home/End, PageUp/PageDown), com fase acadêmica,
 * viagens e marcadores. Cada dia tem rótulo acessível completo; nada depende só de cor.
 */
export function MonthCalendar({ month, selectedDay, onSelectDay, onNavigate, onToday, autoFocusSelected = false }: MonthCalendarProps) {
  const cells = month.weeks.flat();
  const inGrid = (d: number) => cells.some((c) => c.day === d);
  const fallback = cells.find((c) => c.isToday && c.inMonth)?.day ?? cells.find((c) => c.inMonth)?.day ?? cells[0]?.day ?? 0;
  const [focusDay, setFocusDay] = useState<number | null>(null);
  const [pendingFocus, setPendingFocus] = useState<number | null>(() => (autoFocusSelected ? selectedDay : null));
  const refs = useRef(new Map<number, HTMLButtonElement>());
  const tabbable = focusDay !== null && inGrid(focusDay) ? focusDay : selectedDay !== null && inGrid(selectedDay) ? selectedDay : fallback;

  useEffect(() => {
    if (pendingFocus === null) return;
    const el = refs.current.get(pendingFocus);
    if (el) {
      el.focus();
      setPendingFocus(null);
    }
  }, [pendingFocus, month]);

  const navigate = (target: MonthView['prev']) => {
    if (target) onNavigate(target);
  };

  const move = (from: number, delta: number) => {
    const target = from + delta;
    if (!inGrid(target)) {
      const dest = delta < 0 ? month.prev : month.next;
      if (!dest) return; // limite do calendário suportado
      onNavigate(dest);
    }
    setFocusDay(target);
    setPendingFocus(target);
  };

  const onKeyDown = (e: KeyboardEvent<HTMLButtonElement>, cell: MonthCellView, col: number) => {
    const deltas: Record<string, number> = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -7, ArrowDown: 7, Home: -col, End: 6 - col };
    if (e.key in deltas) {
      e.preventDefault();
      move(cell.day, deltas[e.key] ?? 0);
    } else if (e.key === 'PageUp' || e.key === 'PageDown') {
      e.preventDefault();
      setFocusDay(null);
      navigate(e.key === 'PageUp' ? month.prev : month.next);
    }
  };

  return (
    <div className="rounded-ww border border-line bg-surface p-3 sm:p-4">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <h3 className="font-display text-lg capitalize text-heading" aria-live="polite">{month.label}</h3>
        <div className="flex items-center gap-1.5">
          <IconButton size="sm" label="Mês anterior" icon={<ChevronLeft />} disabled={!month.prev} onClick={() => navigate(month.prev)} />
          <Button size="sm" variant="secondary" onClick={onToday}>Hoje</Button>
          <IconButton size="sm" label="Próximo mês" icon={<ChevronRight />} disabled={!month.next} onClick={() => navigate(month.next)} />
        </div>
      </div>
      <table role="grid" aria-label={`Calendário de ${month.label}`} className="w-full table-fixed border-collapse">
        <thead>
          <tr>
            {month.weekdays.map((w) => (
              <th key={w} scope="col" className="pb-1 text-center text-xs font-medium uppercase tracking-wider text-ink-muted">{w}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {month.weeks.map((week) => (
            <tr key={week[0]?.day}>
              {week.map((c, col) => {
                const selected = c.day === selectedDay;
                const phase = c.academic ? PHASE[c.academic] : null;
                return (
                  <td key={c.day} role="gridcell" aria-selected={selected} className="p-0.5 align-top">
                    <button
                      ref={(el) => {
                        if (el) refs.current.set(c.day, el);
                        else refs.current.delete(c.day);
                      }}
                      type="button"
                      tabIndex={c.day === tabbable ? 0 : -1}
                      aria-label={c.ariaLabel}
                      aria-current={c.isToday ? 'date' : undefined}
                      onClick={() => {
                        setFocusDay(c.day);
                        onSelectDay(c.day);
                      }}
                      onKeyDown={(e) => onKeyDown(e, c, col)}
                      className={cn(
                        'flex h-14 w-full flex-col items-stretch gap-0.5 rounded-ww border border-b-2 p-1 text-left transition-colors sm:h-20',
                        selected ? 'border-accent bg-accent/15' : 'border-line hover:border-accent',
                        phase ? phase.cls : 'border-b-line',
                        c.weekend && !selected && 'bg-surface-raised',
                      )}
                    >
                      <span className="flex items-center justify-between gap-1">
                        <span className={cn('text-sm tabular-nums', c.inMonth ? 'text-ink' : 'text-ink-muted', c.isToday && 'rounded-full bg-accent-fill px-1.5 font-semibold text-on-accent')}>{c.dayOfMonth}</span>
                        <span aria-hidden className="flex items-center gap-0.5 text-[0.65rem] text-ink-muted">
                          {c.travel && <Route className="size-3 text-info" />}
                          {phase && <span>{phase.short}</span>}
                        </span>
                      </span>
                      {c.markers.length > 0 && (
                        <span aria-hidden className="flex min-w-0 flex-col gap-0.5">
                          {c.markers.slice(0, 2).map((m) => (
                            <span key={m.id} className="hidden min-w-0 items-center gap-1 truncate text-[0.7rem] leading-tight text-ink sm:flex">
                              <span className={cn('size-1.5 shrink-0 rounded-full', MARKER_DOT[m.kind])} />
                              <span className="truncate">{m.label}</span>
                            </span>
                          ))}
                          {c.markers.length > 2 && <span className="hidden text-[0.65rem] text-ink-muted sm:block">+{c.markers.length - 2} mais</span>}
                          <span className="text-[0.65rem] text-ink-muted sm:hidden">• {c.markers.length}</span>
                        </span>
                      )}
                    </button>
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
      <p className="mt-2 text-xs text-ink-muted">
        Legenda: A = aulas, E = exames, F = férias; <Route aria-hidden className="inline size-3 text-info" /> = dia de viagem; • = acontecimentos, compromissos e aniversários. Use as setas para navegar entre os dias.
      </p>
    </div>
  );
}
