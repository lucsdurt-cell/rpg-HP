import { Pin } from 'lucide-react';
import { EmptyState } from '@/components/feedback/EmptyState';
import { Badge } from '@/components/ui/Badge';
import { IMPORTANCE_TONE, type EntryRowView } from '@/engine/memory/presentation';

export interface EntryListProps {
  rows: EntryRowView[];
  onOpen: (id: string) => void;
  emptyTitle: string;
  emptyText?: string;
}

/** Lista compacta de registros (título, data, categoria, trecho, importância, estado). */
/** Registros não autorizados nem são contados aqui (nem a existência de segredos é revelada). */
export function EntryList({ rows, onOpen, emptyTitle, emptyText }: EntryListProps) {
  if (rows.length === 0) return <EmptyState compact title={emptyTitle} description={emptyText} />;
  return (
    <div className="flex flex-col gap-2">
      <ul className="flex flex-col gap-1.5">
        {rows.map((r) => (
          <li key={r.id}>
            <button
              type="button"
              onClick={() => onOpen(r.id)}
              className="flex w-full min-w-0 flex-col gap-1 rounded-ww border border-line bg-surface px-3 py-2 text-left hover:border-accent/70 focus-visible:border-accent"
            >
              <span className="flex flex-wrap items-center gap-x-2 gap-y-1">
                {r.pinned && <Pin aria-label="Fixado" className="size-3.5 text-accent" />}
                <span className="min-w-0 break-words font-medium text-ink">{r.title}</span>
              </span>
              <span className="flex flex-wrap items-center gap-1.5 text-xs text-ink-muted">
                <span>{r.date}</span>
                <span aria-hidden>·</span>
                <span>{r.kindLabel}</span>
                <Badge tone={IMPORTANCE_TONE[r.importance]}>{r.importanceLabel}</Badge>
                {r.status && <Badge tone="neutral">{r.status}</Badge>}
                {r.partial && <Badge tone="neutral">Conhecido em parte</Badge>}
              </span>
              {r.snippet && <span className="line-clamp-2 break-words text-sm text-ink-secondary">{r.snippet}</span>}
              <span className="ww-sr-only">Referência: {r.id}</span>
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}
