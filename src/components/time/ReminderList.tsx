import { Bell } from 'lucide-react';
import { EmptyState } from '@/components/feedback/EmptyState';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import type { ReminderRowView } from '@/engine/time/presentation/planningView';

export interface ReminderListProps {
  upcoming: readonly ReminderRowView[];
  history: readonly ReminderRowView[];
  onCancel: (row: ReminderRowView) => void;
  busyKey: string | null;
}

function Item({ row, onCancel, busyKey }: { row: ReminderRowView; onCancel?: (row: ReminderRowView) => void; busyKey: string | null }) {
  return (
    <li className="flex flex-wrap items-start justify-between gap-2 rounded-ww border border-line bg-surface p-3">
      <div className="min-w-0">
        <p className="flex items-center gap-2 font-medium text-ink"><Bell aria-hidden className="size-4 shrink-0 text-accent" />{row.title}</p>
        <p className="text-sm text-ink">{row.when} <span className="text-ink-muted">({row.relative})</span></p>
        <p className="text-xs text-ink-muted">Relevância: {row.relevance} · {row.interruption}</p>
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <Badge>{row.statusLabel}</Badge>
        {onCancel && row.canCancel && (
          <Button size="sm" variant="danger" onClick={() => onCancel(row)} disabled={!!busyKey} loading={busyKey === `reminder-${row.id}`} loadingLabel="Cancelando…">
            Cancelar
          </Button>
        )}
      </div>
    </li>
  );
}

/** Lembretes pessoais criados pelo jogador (agendados e já ocorridos). */
export function ReminderList({ upcoming, history, onCancel, busyKey }: ReminderListProps) {
  return (
    <div className="flex flex-col gap-3">
      {upcoming.length === 0 ? (
        <EmptyState compact title="Nenhum lembrete agendado" />
      ) : (
        <ul className="flex flex-col gap-2">{upcoming.map((r) => <Item key={r.id} row={r} onCancel={onCancel} busyKey={busyKey} />)}</ul>
      )}
      {history.length > 0 && (
        <details className="rounded-ww border border-line p-3">
          <summary className="cursor-pointer text-sm text-ink-muted hover:text-ink">Lembretes passados ({history.length})</summary>
          <ul className="mt-2 flex flex-col gap-2">{history.map((r) => <Item key={r.id} row={r} busyKey={busyKey} />)}</ul>
        </details>
      )}
    </div>
  );
}
