import type { ReactNode } from 'react';
import { Loader2, Square } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { ProgressBar } from '@/components/ui/ProgressBar';
import type { AdvanceProgressView } from '@/engine/time/presentation/advanceView';

export interface AdvanceProgressProps {
  /** Progresso informado pelo executor (0–1); usado só até o primeiro ponto de controle chegar. */
  progress: number;
  /** Datas e percentual temporal do avanço em execução (estado ao vivo). */
  view: AdvanceProgressView | null;
  via: 'worker' | 'main-thread' | null;
  cancelRequested: boolean;
  /** Data e hora correntes do mundo (ao vivo). */
  current: string;
  onCancel: () => void;
}

const VIA_LABEL = { worker: 'em segundo plano (Web Worker)', 'main-thread': 'na thread principal, em pequenos passos' } as const;

const Term = ({ label, children }: { label: string; children: ReactNode }) => (
  <div className="min-w-0">
    <dt className="text-xs uppercase tracking-wider text-ink-muted">{label}</dt>
    <dd className="text-ink">{children}</dd>
  </div>
);

/**
 * Avanço em execução (§55): data inicial, destino, data processada, percentual temporal, estado e
 * cancelamento seguro. Não há estimativa de tempo real restante (não seria confiável).
 */
export function AdvanceProgress({ progress, view, via, cancelRequested, current, onCancel }: AdvanceProgressProps) {
  const pct = view?.percent ?? Math.round(progress * 100);
  return (
    <section aria-label="Avanço em andamento" className="rounded-ww border border-accent/60 bg-surface p-4">
      <p role="status" className="flex items-center gap-2 font-medium text-ink">
        <Loader2 aria-hidden className="ww-spin size-4 shrink-0 text-accent" />
        {cancelRequested ? 'Cancelando no próximo ponto seguro…' : 'O tempo está passando…'}
      </p>
      <dl className="mt-3 grid grid-cols-1 gap-x-6 gap-y-2 text-sm sm:grid-cols-2">
        {view && <Term label="Início">{view.started}</Term>}
        {view && (
          <Term label={view.upperBound ? 'Destino (no máximo até)' : 'Destino'}>
            {view.target} <span className="text-ink-muted">· {view.targetLabel}</span>
          </Term>
        )}
        <Term label="Processando">{view?.processed ?? current}</Term>
        <Term label="Estado">
          {view?.state ?? (cancelRequested ? 'Cancelando no próximo ponto seguro' : 'Processando')}
          {via && <span className="text-ink-muted"> · {VIA_LABEL[via]}</span>}
        </Term>
      </dl>
      <ProgressBar className="mt-3" value={pct} max={100} label="Progresso temporal" valueText={`${pct}%`} tone="accent" />
      <p className="mt-2 text-xs text-ink-muted">
        Percentual do tempo do mundo já processado (não é uma estimativa do tempo real restante). O progresso é salvo em pontos de controle;
        fechar o navegador não perde o tempo já processado.
      </p>
      <Button className="mt-3" variant="danger" size="sm" leftIcon={<Square aria-hidden className="size-3.5" />} onClick={onCancel} disabled={cancelRequested}>
        Cancelar (preserva o tempo já processado)
      </Button>
    </section>
  );
}
