import { EmptyState } from '@/components/feedback/EmptyState';
import { ProgressBar } from '@/components/ui/ProgressBar';
import type { ProjectEffortRow } from '@/engine/time/presentation/planningView';

/** Barras do tempo realmente investido por projeto (relativas ao projeto com mais tempo). */
export function ProjectEffortChart({ rows }: { rows: readonly ProjectEffortRow[] }) {
  if (rows.length === 0) return <EmptyState compact title="Nenhum projeto criado." />;
  return (
    <figure className="min-w-0">
      <ul className="flex flex-col gap-3">
        {rows.map((r) => (
          <li key={r.id} className="min-w-0">
            <ProgressBar value={r.permille} max={1000} label={`${r.name} (${r.status.toLowerCase()})`} valueText={`${r.text} · ${r.target}`} size="sm" tone="arcane" />
          </li>
        ))}
      </ul>
      <figcaption className="mt-3 text-xs text-ink-muted">
        Comprimento da barra = tempo investido em relação ao projeto com mais tempo (compara esforço, não indica conclusão). O progresso de cada projeto fica no seu cartão.
      </figcaption>
    </figure>
  );
}
