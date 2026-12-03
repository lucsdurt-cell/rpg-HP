import { useId, type ReactNode } from 'react';
import { CalendarClock, Route, TriangleAlert } from 'lucide-react';
import { Badge, type BadgeTone } from '@/components/ui/Badge';
import type { AgendaItemStatus, DayAgendaView } from '@/engine/time/presentation/agendaView';
import { cn } from '@/utils/cn';

const KIND_BADGE: Record<DayAgendaView['kind'], { label: string; tone: BadgeTone }> = {
  today: { label: 'Hoje — plano real', tone: 'accent' },
  future: { label: 'Previsão', tone: 'arcane' },
  past: { label: 'Dia passado', tone: 'neutral' },
};
const STATUS_TONE: Record<AgendaItemStatus, BadgeTone> = { done: 'success', running: 'accent', planned: 'neutral' };

function Block({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="mt-5">
      <h4 className="mb-2 text-sm font-semibold uppercase tracking-wider text-ink-muted">{title}</h4>
      {children}
    </section>
  );
}

/** Agenda de um dia: plano real (hoje), previsão claramente identificada (futuro) ou registros (passado). */
export function DayAgenda({ agenda, headingLevel = 'h3' }: { agenda: DayAgendaView; headingLevel?: 'h2' | 'h3' }) {
  const id = useId();
  const Heading = headingLevel;
  const kind = KIND_BADGE[agenda.kind];
  return (
    <section aria-labelledby={id} className="rounded-ww border border-line bg-surface p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <Heading id={id} className="flex items-center gap-2 font-display text-lg text-heading">
          <CalendarClock aria-hidden className="size-5 shrink-0 text-accent" />
          {agenda.dateLabel}
        </Heading>
        <Badge tone={kind.tone}>{kind.label}</Badge>
      </div>
      <p className="mt-1 text-xs text-ink-muted">{agenda.note}</p>
      <p className="mt-2 text-sm text-ink">
        {agenda.location} · {agenda.season}
        {agenda.academic && <span> · {agenda.academic}</span>}
      </p>
      {agenda.travel && (
        <p className="mt-1 flex items-center gap-1.5 text-sm text-info">
          <Route aria-hidden className="size-4 shrink-0" /> Dia de viagem: {agenda.travel}
        </p>
      )}

      {agenda.kind !== 'past' && (
        <Block title="Plano do dia">
          {agenda.items.length === 0 ? (
            <p className="text-sm text-ink-muted">Nada planejado.</p>
          ) : (
            <ol className="flex flex-col gap-1.5">
              {agenda.items.map((it) => (
                <li key={it.key} className={cn('grid grid-cols-[5.5rem_minmax(0,1fr)] gap-x-3 rounded-ww border p-2 sm:grid-cols-[7rem_minmax(0,1fr)_auto]', it.status === 'running' ? 'border-accent' : 'border-line', it.secondary && 'ml-4 border-dashed')}>
                  <span className="text-sm tabular-nums text-ink">
                    {it.start}–{it.end}
                    {(it.fromPreviousDay || it.untilNextDay) && (
                      <span className="block text-xs text-ink-muted">{it.fromPreviousDay ? 'desde ontem' : 'até amanhã'}</span>
                    )}
                  </span>
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-ink">{it.title}</p>
                    <p className="text-xs text-ink-muted">
                      {it.kindLabel}
                      {it.activity !== it.title && ` · ${it.activity}`} · {it.duration}
                      {it.projects.length > 0 && ` · Projetos: ${it.projects.join(', ')}`}
                    </p>
                    {it.adaptation && <p className="text-xs text-warning">Adaptação: {it.adaptation}</p>}
                  </div>
                  <span className="col-span-2 mt-1 sm:col-span-1 sm:mt-0">
                    <Badge tone={STATUS_TONE[it.status]}>{it.statusLabel}</Badge>
                  </span>
                </li>
              ))}
            </ol>
          )}
        </Block>
      )}

      {agenda.unplaced.length > 0 && (
        <Block title="Fora do plano">
          <ul className="flex flex-col gap-1 text-sm">
            {agenda.unplaced.map((u) => (
              <li key={u.key} className="text-ink">
                <Badge tone={u.outcome === 'missed' || u.outcome === 'blocked' ? 'warning' : 'neutral'} className="mr-2">{u.outcomeLabel}</Badge>
                {u.title} <span className="text-ink-muted">— {u.reason}</span>
              </li>
            ))}
          </ul>
        </Block>
      )}

      {agenda.budget && (
        <Block title="Orçamento do dia">
          <dl className="grid grid-cols-2 gap-x-6 gap-y-1 text-sm sm:grid-cols-4">
            <div><dt className="text-xs text-ink-muted">Sono</dt><dd className="text-ink">{agenda.budget.sleep} <span className="text-ink-muted">de {agenda.budget.sleepNeed}</span></dd></div>
            <div><dt className="text-xs text-ink-muted">Atividades exigentes</dt><dd className="text-ink">{agenda.budget.demanding}</dd></div>
            <div><dt className="text-xs text-ink-muted">Tempo livre</dt><dd className="text-ink">{agenda.budget.free}</dd></div>
            <div><dt className="text-xs text-ink-muted">Carga</dt><dd className={agenda.budget.overloaded ? 'text-warning' : 'text-ink'}>{agenda.budget.overloaded ? 'Sobrecarregado' : 'Equilibrada'}</dd></div>
          </dl>
          {agenda.budget.rows.length > 0 && (
            <p className="mt-2 text-xs text-ink-muted">{agenda.budget.rows.map((r) => `${r.label}: ${r.text}`).join(' · ')}</p>
          )}
          {agenda.budget.warnings.map((w, i) => (
            <p key={`${i}-${w}`} className="mt-1 flex items-start gap-1.5 text-xs text-warning">
              <TriangleAlert aria-hidden className="mt-0.5 size-3.5 shrink-0" />
              {w}
            </p>
          ))}
        </Block>
      )}

      {(agenda.appointments.length > 0 || agenda.events.length > 0) && (
        <Block title="Compromissos e acontecimentos">
          <ul className="flex flex-col gap-1 text-sm">
            {agenda.appointments.map((a) => (
              <li key={a.id} className="text-ink"><span className="tabular-nums text-ink-muted">{a.time}</span> {a.title} <Badge className="ml-1">{a.status}</Badge></li>
            ))}
            {agenda.events.map((e) => (
              <li key={e.id} className="text-ink"><span className="tabular-nums text-ink-muted">{e.time}</span> {e.title} <Badge tone="arcane" className="ml-1">{e.kind}</Badge></li>
            ))}
          </ul>
        </Block>
      )}

      {agenda.summary && (
        <Block title="Resumo registrado">
          <p className="text-sm text-ink">{agenda.summary.rows.map((r) => `${r.label}: ${r.text}`).join(' · ') || 'Sem atividades registradas.'}</p>
          <p className="text-xs text-ink-muted">{agenda.summary.events} acontecimento(s)</p>
        </Block>
      )}
      {agenda.kind === 'past' && !agenda.summary && agenda.timeline.length === 0 && (
        <p className="mt-4 text-sm text-ink-muted">Sem registros para este dia (dias antigos são compactados em resumos mensais e anuais).</p>
      )}

      {agenda.timeline.length > 0 && (
        <Block title="Registros do dia">
          <ul className="flex flex-col gap-1 text-sm">
            {agenda.timeline.map((e) => (
              <li key={e.id} className="text-ink">
                <span className="tabular-nums text-ink-muted">{e.time}</span> {e.text}
                {e.milestone && <Badge tone="accent" className="ml-1">Marco</Badge>}
              </li>
            ))}
          </ul>
        </Block>
      )}
    </section>
  );
}
