import { ArrowDown, ArrowUp, Award, CalendarRange, Compass, Minus, ScrollText, Swords } from 'lucide-react';
import type { AttributeChangeView, PeriodReportEntry } from '@/types/domain';
import { cn } from '@/utils/cn';
import { EventCard } from './EventCard';

export function NarrativeEvent({ title, text, importance = 'minor' }: { title: string; text: string; importance?: 'minor' | 'major' }) {
  return (
    <EventCard title={title} kindLabel={importance === 'major' ? 'Acontecimento importante' : 'Acontecimento'} icon={<ScrollText />} tone="accent">
      {text}
    </EventCard>
  );
}

const OUTCOME = {
  success: { label: 'Resultado — sucesso', tone: 'restore' },
  partial: { label: 'Resultado — sucesso parcial', tone: 'mystic' },
  failure: { label: 'Resultado — fracasso', tone: 'danger' },
  neutral: { label: 'Resultado', tone: 'neutral' },
} as const;

export function ResultBlock({ title, text, outcome }: { title: string; text: string; outcome: keyof typeof OUTCOME }) {
  const o = OUTCOME[outcome];
  return (
    <EventCard title={title} kindLabel={o.label} icon={<Swords />} tone={o.tone}>
      {text}
    </EventCard>
  );
}

const DIRECTION = {
  up: { icon: ArrowUp, label: 'aumentou', cls: 'text-restore' },
  down: { icon: ArrowDown, label: 'piorou', cls: 'text-danger' },
  neutral: { icon: Minus, label: 'sem mudança', cls: 'text-ink-muted' },
} as const;

export function AttributeChangeBlock({ changes, note }: { changes: AttributeChangeView[]; note?: string }) {
  return (
    <aside aria-label="Mudanças de atributos" className="my-5 rounded-ww border border-line bg-bg-secondary/70 px-4 py-3 font-ui text-sm">
      <p className="mb-2 text-[0.68rem] font-semibold uppercase tracking-[0.18em] text-ink-muted">Mudança de atributo</p>
      <ul className="space-y-1.5">
        {changes.map((c) => {
          const d = DIRECTION[c.direction];
          const Icon = d.icon;
          return (
            <li key={c.attribute} className="flex items-center gap-2">
              <Icon aria-hidden className={cn('size-4 shrink-0', d.cls)} />
              <span className="font-medium text-ink">{c.attribute}</span>
              <span className="text-ink-muted">
                {c.change} <span className="ww-sr-only">({d.label})</span>
              </span>
            </li>
          );
        })}
      </ul>
      {note && <p className="mt-2 text-xs italic text-ink-muted">{note}</p>}
    </aside>
  );
}

export function DiscoveryBlock({ title, text }: { title: string; text: string }) {
  return (
    <EventCard title={title} kindLabel="Descoberta" icon={<Compass />} tone="mystic">
      {text}
    </EventCard>
  );
}

export function AchievementBlock({ title, text }: { title: string; text: string }) {
  return (
    <EventCard title={title} kindLabel="Conquista" icon={<Award />} tone="arcane">
      {text}
    </EventCard>
  );
}

export function PeriodReport({ title, period, entries }: { title: string; period: string; entries: PeriodReportEntry[] }) {
  return (
    <EventCard title={title} kindLabel={`Relatório de período · ${period}`} icon={<CalendarRange />} tone="neutral">
      <dl className="mt-1 grid gap-x-4 gap-y-1 sm:grid-cols-[auto_1fr]">
        {entries.map((e) => (
          <div key={e.label} className="contents">
            <dt className="text-ink-muted">{e.label}</dt>
            <dd className="font-medium text-ink">{e.value}</dd>
          </div>
        ))}
      </dl>
    </EventCard>
  );
}
