import { useMemo, useState } from 'react';
import { EmptyState } from '@/components/feedback/EmptyState';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Select } from '@/components/ui/Select';
import { SCALE_LABEL, timelineView, type TimelineFilter } from '@/engine/history/view';
import type { HistoryState } from '@/services/validation/historySchemas';
import { SCALES } from '@/types/history';

const PERIODS = [
  { value: 'all', label: 'Toda a história' },
  { value: 'before', label: 'Antes da campanha' },
  { value: 'campaign', label: 'Desde o início da campanha' },
] as const;
const KINDS = [
  { value: 'all', label: 'Tudo' },
  { value: 'world', label: 'O mundo' },
  { value: 'mine', label: 'Suas ações' },
] as const;
const SCALE_OPTIONS = [{ value: 'all', label: 'Qualquer escala' }, ...SCALES.map((s) => ({ value: s, label: SCALE_LABEL[s] }))];

/** Aba "Acontecimentos": registros visíveis ao protagonista, com filtros e paginação (§62). */
export function WorldTimelineSection({ history, now, onCauses }: { history: HistoryState; now: number; onCauses: (recordId: string) => void }) {
  const [filter, setFilter] = useState<TimelineFilter>({ period: 'all', kind: 'all', scale: 'all', page: 1 });
  const view = useMemo(() => timelineView(history, now, filter), [history, now, filter]);
  const set = (patch: Partial<TimelineFilter>) => setFilter((f) => ({ ...f, page: 1, ...patch }));
  return (
    <div className="flex flex-col gap-4">
      <div className="grid gap-3 sm:grid-cols-3">
        <Select label="Período" value={filter.period} options={PERIODS} onChange={(period) => set({ period })} />
        <Select label="Origem" value={filter.kind} options={KINDS} onChange={(kind) => set({ kind })} />
        <Select label="Escala" value={filter.scale} options={SCALE_OPTIONS} onChange={(scale) => set({ scale: scale as TimelineFilter['scale'] })} />
      </div>
      {view.items.length === 0 ? (
        <EmptyState compact title="Nada por aqui" description="Nenhum registro conhecido com esses filtros." />
      ) : (
        <ol className="flex flex-col gap-3" aria-label="Registros da linha do tempo">
          {view.items.map((it) => (
            <li key={it.id} className="rounded-ww border border-line bg-bg-secondary p-3">
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-sm text-ink-secondary">{it.date}</span>
                <Badge tone={it.mine ? 'accent' : 'neutral'}>{it.kindLabel}</Badge>
                <Badge>{it.scaleLabel}</Badge>
                {it.preCampaign && <Badge tone="mystic">Antes da campanha</Badge>}
                {it.divergent && <Badge tone="warning">Diferente dos livros</Badge>}
              </div>
              <h3 className="mt-1 font-display text-heading">{it.title}</h3>
              {it.text && <p className="mt-1 text-sm text-ink">{it.text}</p>}
              {it.hasCauses && (
                <Button variant="ghost" size="sm" className="mt-2" onClick={() => onCauses(it.id)}>
                  Ver causas
                </Button>
              )}
            </li>
          ))}
        </ol>
      )}
      <nav aria-label="Páginas da linha do tempo" className="flex items-center justify-between gap-3">
        <Button variant="secondary" size="sm" disabled={view.page <= 1} onClick={() => setFilter((f) => ({ ...f, page: view.page - 1 }))}>
          Anterior
        </Button>
        <span className="text-sm text-ink-secondary">
          Página {view.page} de {view.pages} · {view.total} registro(s)
        </span>
        <Button variant="secondary" size="sm" disabled={view.page >= view.pages} onClick={() => setFilter((f) => ({ ...f, page: view.page + 1 }))}>
          Próxima
        </Button>
      </nav>
    </div>
  );
}
