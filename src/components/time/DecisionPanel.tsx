import { Scale } from 'lucide-react';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import type { DecisionView } from '@/engine/time/presentation/advanceView';

export interface DecisionPanelProps {
  decisions: readonly DecisionView[];
  onChoose: (decision: DecisionView, option: DecisionView['options'][number]) => void;
  busyKey: string | null;
}

/** Decisões pendentes: obrigatórias bloqueiam o avanço até o jogador escolher. */
export function DecisionPanel({ decisions, onChoose, busyKey }: DecisionPanelProps) {
  if (decisions.length === 0) return null;
  return (
    <section aria-label="Decisões pendentes" className="flex flex-col gap-3">
      {decisions.map((d) => (
        <article key={d.id} className="rounded-ww border border-arcane/60 bg-surface p-4">
          <div className="flex flex-wrap items-center gap-2">
            <Scale aria-hidden className="size-4 shrink-0 text-arcane" />
            <h3 className="font-display text-lg text-heading">{d.prompt}</h3>
            {d.required && <Badge tone="warning">Obrigatória</Badge>}
          </div>
          <p className="mt-1 text-xs text-ink-muted">
            {d.event ? `${d.event} · ` : ''}aberta em {d.createdAt}
            {d.required && ' · o tempo não avança até você decidir'}
          </p>
          <ul className="mt-3 flex flex-col gap-2">
            {d.options.map((o) => (
              <li key={o.id} className="flex flex-col gap-1 sm:flex-row sm:items-center sm:justify-between">
                <div className="min-w-0">
                  <span className="text-sm text-ink">{o.label}</span>
                  {o.irreversible && <Badge tone="danger" className="ml-2">Irreversível</Badge>}
                  {o.note && <p className="text-xs text-ink-muted">{o.note}</p>}
                </div>
                <Button size="sm" variant={o.irreversible ? 'danger' : 'secondary'} onClick={() => onChoose(d, o)} loading={busyKey === `decision-${d.id}`} loadingLabel="Registrando…" disabled={!!busyKey}>
                  Escolher
                </Button>
              </li>
            ))}
          </ul>
        </article>
      ))}
    </section>
  );
}
