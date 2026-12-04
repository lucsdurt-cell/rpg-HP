import { useMemo } from 'react';
import { EmptyState } from '@/components/feedback/EmptyState';
import { Badge } from '@/components/ui/Badge';
import { changesView } from '@/engine/history/view';
import type { HistoryState } from '@/services/validation/historySchemas';

/** Aba "Mudanças" (§63): o que ficou diferente dos livros e que o protagonista pode perceber. */
export function ChangesSection({ history, now }: { history: HistoryState; now: number }) {
  const items = useMemo(() => changesView(history, now), [history, now]);
  if (!items.length) {
    return (
      <EmptyState
        compact
        title="Nenhuma mudança conhecida"
        description="Até onde o protagonista sabe, o mundo segue como sempre. Mudanças secretas ou que ainda não viraram notícia não aparecem aqui."
      />
    );
  }
  return (
    <div className="flex flex-col gap-3">
      {!history.config.compareWithCanon && (
        <p className="text-sm text-ink-secondary">O que os livros diziam fica oculto; ligue a comparação na aba Configuração se quiser ver (contém spoilers).</p>
      )}
      <ul className="flex flex-col gap-3" aria-label="Mudanças conhecidas">
        {items.map((it) => (
          <li key={it.id} className="rounded-ww border border-line bg-bg-secondary p-3">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-sm text-ink-secondary">{it.date}</span>
              <Badge tone="warning">{it.label}</Badge>
            </div>
            <h3 className="mt-1 font-display text-heading">{it.subject}</h3>
            <p className="mt-1 text-sm text-ink">{it.campaign}</p>
            {it.canon && <p className="mt-1 text-sm text-ink-muted">Nos livros: {it.canon}</p>}
          </li>
        ))}
      </ul>
    </div>
  );
}
