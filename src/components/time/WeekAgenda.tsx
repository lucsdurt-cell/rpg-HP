import { CalendarClock, Route, TriangleAlert } from 'lucide-react';
import { Badge } from '@/components/ui/Badge';
import type { WeekDayView, WeekView } from '@/engine/time/presentation/weekView';
import { cn } from '@/utils/cn';

const KIND_BADGE: Record<WeekDayView['kind'], { label: string; tone: 'accent' | 'neutral' }> = {
  today: { label: 'Hoje — plano real', tone: 'accent' },
  future: { label: 'Previsão', tone: 'neutral' },
  past: { label: 'Registro', tone: 'neutral' },
};

function DayColumn({ d }: { d: WeekDayView }) {
  const badge = KIND_BADGE[d.kind];
  return (
    <li className="min-w-0">
      <section aria-label={d.fullLabel} className={cn('flex h-full flex-col gap-2 rounded-ww border bg-surface p-2.5', d.isToday ? 'border-accent' : 'border-line')}>
        <header className="flex flex-wrap items-center justify-between gap-1">
          <h4 className="font-display text-base capitalize text-heading">{d.shortLabel}</h4>
          <Badge tone={badge.tone}>{badge.label}</Badge>
        </header>
        {(d.academic || d.travel) && (
          <p className="text-xs text-ink-secondary">
            {d.academic}
            {d.academic && d.travel && ' · '}
            {d.travel && (
              <span className="inline-flex items-center gap-1">
                <Route aria-hidden className="size-3 text-info" /> {d.travel}
              </span>
            )}
          </p>
        )}

        {d.kind === 'past' ? (
          d.record ? (
            <ul className="flex flex-col gap-0.5 text-xs">
              {d.record.map((r) => (
                <li key={r.label} className="flex justify-between gap-2 text-ink">
                  <span>{r.label}</span>
                  <span className="tabular-nums">{r.text}</span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-xs text-ink-muted">Sem resumo diário (o histórico deste dia já foi agrupado).</p>
          )
        ) : (
          <details open className="min-w-0">
            <summary className="cursor-pointer text-xs text-ink-muted hover:text-ink">
              Atividades ({d.items.length}){d.hiddenByFilter > 0 && ` · ${d.hiddenByFilter} oculta(s) pelo filtro`}
            </summary>
            {d.items.length === 0 ? (
              <p className="mt-1 text-xs text-ink-muted">Nada neste filtro.</p>
            ) : (
              <ol className="mt-1 flex flex-col gap-1">
                {d.items.map((i) => (
                  <li key={i.key} className={cn('rounded-ww border border-line px-1.5 py-1 text-xs', i.secondary && 'ml-2')}>
                    <span className="block tabular-nums text-ink-secondary">
                      {i.time}
                      {i.untilNextDay && ' (+1 dia)'}
                    </span>
                    <span className="block text-ink">{i.title}</span>
                    <span className="block text-ink-muted">
                      {i.kindLabel}
                      {d.kind === 'today' && ` · ${i.statusLabel}`}
                    </span>
                  </li>
                ))}
              </ol>
            )}
          </details>
        )}

        {d.appointments.length > 0 && (
          <ul className="flex flex-col gap-0.5 text-xs" aria-label="Compromissos do dia">
            {d.appointments.map((a) => (
              <li key={a.id} className="flex items-start gap-1 text-ink">
                <CalendarClock aria-hidden className="mt-0.5 size-3 shrink-0 text-accent" />
                <span className="min-w-0">
                  {a.time} {a.title} <span className="text-ink-muted">({a.status})</span>
                </span>
              </li>
            ))}
          </ul>
        )}
        {d.events.length > 0 && (
          <ul className="flex flex-col gap-0.5 text-xs" aria-label="Acontecimentos do dia">
            {d.events.map((e) => (
              <li key={e.id} className="text-ink">
                <span className="text-ink-muted">{e.time}</span> {e.title} <span className="text-ink-muted">({e.kind})</span>
              </li>
            ))}
          </ul>
        )}
        {d.conflicts.length > 0 && (
          <ul className="flex flex-col gap-0.5 rounded-ww border border-warning/60 p-1.5 text-xs" aria-label="Conflitos de agenda do dia">
            {d.conflicts.map((c) => (
              <li key={c.key} className="flex items-start gap-1 text-ink">
                <TriangleAlert aria-hidden className="mt-0.5 size-3 shrink-0 text-warning" />
                <span className="min-w-0">
                  <strong className="font-semibold">{c.title}</strong> — {c.outcomeLabel}: {c.reason}
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>
    </li>
  );
}

/** Semana em sete colunas (computador) ou lista cronológica de dias (celular). */
export function WeekAgenda({ week }: { week: WeekView }) {
  return (
    <ol aria-label={week.label} className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-4 xl:grid-cols-7">
      {week.days.map((d) => (
        <DayColumn key={d.day} d={d} />
      ))}
    </ol>
  );
}
