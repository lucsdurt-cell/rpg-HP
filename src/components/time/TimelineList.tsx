import { Flag, History } from 'lucide-react';
import { EmptyState } from '@/components/feedback/EmptyState';
import { Badge } from '@/components/ui/Badge';
import { Select } from '@/components/ui/Select';
import { Switch } from '@/components/ui/Switch';
import type { TimelineFilter, TimelineRowView } from '@/engine/time/presentation/reportView';

export interface TimelineListProps {
  rows: readonly TimelineRowView[];
  total: number;
  shown: number;
  categories: ReadonlyArray<{ value: string; label: string }>;
  filter: TimelineFilter;
  onFilterChange: (f: TimelineFilter) => void;
}

/** Linha do tempo pessoal do personagem (marcos e mudanças), com filtros. */
export function TimelineList({ rows, total, shown, categories, filter, onFilterChange }: TimelineListProps) {
  return (
    <div>
      <div className="grid grid-cols-1 items-end gap-4 sm:grid-cols-2">
        <Select
          label="Categoria"
          value={filter.category}
          options={categories}
          onChange={(category) => onFilterChange({ ...filter, category: category as TimelineFilter['category'] })}
        />
        <Switch label="Somente marcos" checked={filter.milestonesOnly} onChange={(milestonesOnly) => onFilterChange({ ...filter, milestonesOnly })} />
      </div>
      {rows.length === 0 ? (
        <EmptyState className="mt-4" icon={<History />} title="Nada registrado com esses filtros" />
      ) : (
        <ol className="mt-4 flex flex-col gap-2" aria-label="Linha do tempo pessoal, do mais recente ao mais antigo">
          {rows.map((r) => (
            <li key={r.id} className="rounded-ww border border-line bg-surface p-3">
              <div className="flex flex-wrap items-center gap-2 text-xs text-ink-muted">
                <span>{r.until ? `${r.at} → ${r.until}` : r.at}</span>
                <Badge>{r.categoryLabel}</Badge>
                {r.milestone && <Badge tone="accent" icon={<Flag aria-hidden className="size-3" />}>Marco</Badge>}
                {r.count > 1 && <span>{r.count.toLocaleString('pt-BR')} ocorrências agrupadas</span>}
              </div>
              <p className="mt-1 text-sm text-ink">{r.text}</p>
            </li>
          ))}
        </ol>
      )}
      <p className="mt-2 text-xs text-ink-muted">
        Mostrando {shown.toLocaleString('pt-BR')} de {total.toLocaleString('pt-BR')} registro(s). Registros antigos de rotina são compactados em resumos; marcos nunca são apagados.
      </p>
    </div>
  );
}
