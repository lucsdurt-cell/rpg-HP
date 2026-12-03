import { useId, type ReactNode } from 'react';
import { CalendarDays, Clock, MapPin } from 'lucide-react';
import { Badge, type BadgeTone } from '@/components/ui/Badge';
import type { ClockView, SleepDebtLevel } from '@/engine/time/presentation/clockView';

const DEBT_TONE: Record<SleepDebtLevel, BadgeTone> = { none: 'success', mild: 'warning', serious: 'danger', severe: 'danger' };

function Fact({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="min-w-0">
      <dt className="text-xs uppercase tracking-wider text-ink-muted">{label}</dt>
      <dd className="mt-0.5 text-sm text-ink">{children}</dd>
    </div>
  );
}

/** Relógio do mundo: data, hora, período, estação, idade, fase acadêmica, local e necessidades. */
export function ClockSummary({ clock }: { clock: ClockView }) {
  const id = useId();
  return (
    <section aria-labelledby={id} className="rounded-ww border border-line bg-surface p-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <h2 id={id} className="flex items-center gap-2 font-display text-xl text-heading">
            <CalendarDays aria-hidden className="size-5 shrink-0 text-accent" />
            <span className="min-w-0">{clock.dateLabel}</span>
          </h2>
          <p className="mt-1 flex items-center gap-2 text-ink">
            <Clock aria-hidden className="size-4 shrink-0 text-accent" />
            <span className="tabular-nums">{clock.timeLabel}</span>
            <span className="text-ink-muted">· {clock.period}</span>
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Badge tone="accent" icon={<MapPin aria-hidden className="size-3" />}>{clock.location}</Badge>
          <Badge>{clock.campaignDay}</Badge>
        </div>
      </div>
      {clock.travelling && <p className="mt-3 text-sm text-info">{clock.travelling}</p>}
      <dl className="mt-4 grid grid-cols-1 gap-x-6 gap-y-3 sm:grid-cols-2 lg:grid-cols-3">
        <Fact label="Estação">
          {clock.season}
          {clock.seasonNote && <span className="block text-xs text-ink-muted">{clock.seasonNote}</span>}
        </Fact>
        <Fact label="Idade">{clock.age ?? '—'}</Fact>
        <Fact label="Próximo aniversário">
          {clock.birthdayToday ? <strong className="text-accent-strong">{clock.birthday}</strong> : clock.birthday ?? '—'}
        </Fact>
        <Fact label="Vida escolar">{clock.academic ?? 'Fora do período letivo ou sem escola'}</Fact>
        <Fact label="Ocupação agora">{clock.busy ?? 'Livre'}</Fact>
        <Fact label="Sono necessário">{clock.sleepNeed}</Fact>
        <Fact label="Dívida de sono">
          <Badge tone={DEBT_TONE[clock.sleepDebtLevel]}>{clock.sleepDebt}</Badge>
        </Fact>
        <Fact label="Alimentação">
          {clock.nutrition}
          {clock.missedMeals > 0 && <span className="block text-xs text-warning">{clock.missedMeals} refeição(ões) perdida(s) recentemente</span>}
        </Fact>
        <Fact label="Região do calendário">{clock.region}</Fact>
      </dl>
    </section>
  );
}
