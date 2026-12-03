import { useState } from 'react';
import { ErrorState } from '@/components/feedback/ErrorState';
import { LoadingState } from '@/components/feedback/LoadingState';
import { Button } from '@/components/ui/Button';
import { entryRow } from '@/engine/memory/presentation';
import { useAsync } from '@/hooks/useAsync';
import * as actions from '@/services/persistence/actions';
import type { EntryFilter } from '@/services/persistence/memoryDb';
import { EntryList } from './EntryList';
import type { RecordsContext } from './useRecords';

const PAGE = 30;

/** Consulta paginada (índices do IndexedDB; nunca carrega tudo de uma vez). */
export function QueryList({ ctx, filter, onOpen, emptyTitle, emptyText, refreshKey = 0 }: { ctx: RecordsContext; filter: EntryFilter; onOpen: (id: string) => void; emptyTitle: string; emptyText?: string; refreshKey?: number }) {
  const [limit, setLimit] = useState(PAGE);
  const key = JSON.stringify(filter);
  const res = useAsync(() => actions.queryEntries(ctx.campaignId, ctx.viewer, { ...filter, limit }), [ctx.campaignId, ctx.version, key, limit, refreshKey]);
  if (res.status === 'loading') return <LoadingState label="Consultando registros…" />;
  if (res.status === 'error') return <ErrorState message={res.message} action={<Button onClick={res.reload}>Tentar novamente</Button>} />;
  return (
    <div className="flex flex-col gap-2">
      <EntryList rows={res.data.items.map((v) => entryRow(v, v.snippet))} onOpen={onOpen} emptyTitle={emptyTitle} emptyText={emptyText} />
      {res.data.hasMore && (
        <Button size="sm" variant="ghost" className="w-fit" onClick={() => setLimit((l) => l + PAGE)}>
          Carregar mais ({res.data.total - res.data.items.length} restantes)
        </Button>
      )}
    </div>
  );
}
