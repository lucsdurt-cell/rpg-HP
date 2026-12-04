import { useMemo } from 'react';
import { EmptyState } from '@/components/feedback/EmptyState';
import { Select } from '@/components/ui/Select';
import { causeChain, dateLabel, recordVisible } from '@/engine/history/view';
import type { HistoryState } from '@/services/validation/historySchemas';

/** Aba "Causas" (§64): de onde veio um acontecimento, até onde o protagonista consegue saber. */
export function CausesSection({ history, now, selected, onSelect }: { history: HistoryState; now: number; selected: string | null; onSelect: (id: string) => void }) {
  const options = useMemo(
    () =>
      history.records
        .filter((r) => recordVisible(r, now) && r.causes.length > 0)
        .sort((a, b) => b.at - a.at)
        .slice(0, 200)
        .map((r) => ({ value: r.id, label: `${dateLabel(r.at, r.precision)} — ${r.title}`.slice(0, 120) })),
    [history, now],
  );
  const current = selected && options.some((o) => o.value === selected) ? selected : (options[0]?.value ?? null);
  const chain = useMemo(() => (current ? causeChain(history, current, now) : []), [history, current, now]);
  if (!current) {
    return <EmptyState compact title="Nenhuma cadeia de causas conhecida" description="Quando um acontecimento conhecido tiver causas registradas, elas aparecem aqui." />;
  }
  return (
    <div className="flex flex-col gap-4">
      <Select label="Acontecimento" value={current} options={options} onChange={onSelect} className="max-w-2xl" />
      {chain.length === 0 ? (
        <p className="text-sm text-ink-secondary">Nenhuma causa registrada para este acontecimento.</p>
      ) : (
        <ol className="flex flex-col gap-2" aria-label="Cadeia de causas">
          {chain.map((n) => (
            <li key={n.id} className="rounded-ww border border-line bg-bg-secondary p-2" style={{ marginInlineStart: `${Math.min(n.depth - 1, 5) * 1.25}rem` }}>
              <span className="text-sm text-ink-secondary">{n.depth === 1 ? 'Causa direta' : `Causa de ${n.depth}º nível`} · {n.date}</span>
              <p className={n.known ? 'text-ink' : 'text-ink-muted italic'}>{n.title}</p>
            </li>
          ))}
        </ol>
      )}
    </div>
  );
}
