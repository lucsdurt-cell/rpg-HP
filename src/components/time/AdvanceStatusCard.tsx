import { FileText, Play, Repeat, Square } from 'lucide-react';
import { Link } from 'react-router-dom';
import { Badge, type BadgeTone } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { buttonClasses } from '@/components/ui/buttonStyles';
import { ProgressBar } from '@/components/ui/ProgressBar';
import type { AdvanceStatusView } from '@/engine/time/presentation/advanceView';

const STATUS_TONE: Record<AdvanceStatusView['status'], BadgeTone> = { running: 'accent', interrupted: 'warning', completed: 'success', cancelled: 'neutral' };

export interface AdvanceStatusCardProps {
  status: AdvanceStatusView;
  onContinue: () => void;
  onCancel: () => void;
  onOpenReport: () => void;
  busy: boolean;
}

/** Último avanço: estado, interrupção (motivo, categoria, relevância) e ações permitidas pelo motor. */
export function AdvanceStatusCard({ status, onContinue, onCancel, onOpenReport, busy }: AdvanceStatusCardProps) {
  const i = status.interruption;
  return (
    <section aria-label="Último avanço do tempo" className="rounded-ww border border-line bg-surface p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="font-display text-lg text-heading">Último avanço</h3>
        <Badge tone={STATUS_TONE[status.status]}>{status.statusLabel}</Badge>
      </div>
      <dl className="mt-3 grid grid-cols-1 gap-x-6 gap-y-2 text-sm sm:grid-cols-2">
        <div><dt className="text-xs uppercase tracking-wider text-ink-muted">Pedido</dt><dd className="text-ink">{status.targetLabel} → {status.target}</dd></div>
        <div><dt className="text-xs uppercase tracking-wider text-ink-muted">Política</dt><dd className="text-ink">{status.policy}</dd></div>
        <div><dt className="text-xs uppercase tracking-wider text-ink-muted">Início</dt><dd className="text-ink">{status.started}</dd></div>
        <div><dt className="text-xs uppercase tracking-wider text-ink-muted">Processado até</dt><dd className="text-ink">{status.processed}</dd></div>
        <div><dt className="text-xs uppercase tracking-wider text-ink-muted">Tempo avançado</dt><dd className="text-ink">{status.elapsed}</dd></div>
        {status.remaining !== null && <div><dt className="text-xs uppercase tracking-wider text-ink-muted">Tempo restante até o destino</dt><dd className="text-ink">{status.remaining}</dd></div>}
      </dl>
      <ProgressBar className="mt-3" value={Math.round(status.progress * 100)} max={100} label="Fração do intervalo pedido já vivida" valueText={`${Math.round(status.progress * 100)}%`} size="sm" />
      {i && (
        <div className="mt-3 rounded-ww border border-warning/60 p-3">
          <p className="text-sm font-semibold text-ink">Interrompido em {i.at}</p>
          <p className="mt-1 text-sm text-ink">{i.reason}</p>
          <p className="mt-1 text-xs text-ink-muted">Categoria: {i.category} · Relevância: {i.relevance}</p>
        </div>
      )}
      {status.continueBlocked && <p className="mt-3 text-sm text-warning">{status.continueBlocked}</p>}
      <div className="mt-3 flex flex-wrap gap-2">
        {status.status === 'interrupted' && (
          <Button variant="primary" size="sm" leftIcon={<Play aria-hidden className="size-3.5" />} onClick={onContinue} disabled={!status.canContinue} loading={busy} loadingLabel="Continuando…">
            Continuar avanço
          </Button>
        )}
        {status.canCancel && (
          <Button variant="danger" size="sm" leftIcon={<Square aria-hidden className="size-3.5" />} onClick={onCancel} disabled={busy}>
            Encerrar aqui
          </Button>
        )}
        <Button variant="ghost" size="sm" leftIcon={<FileText aria-hidden className="size-3.5" />} onClick={onOpenReport}>
          {status.status === 'interrupted' ? 'Ver relatório parcial' : 'Ver relatório'}
        </Button>
        {status.status === 'interrupted' && (
          <Link to="/campanha/rotinas" className={buttonClasses('ghost', 'sm')}>
            <Repeat aria-hidden className="size-3.5" />
            Alterar rotinas
          </Link>
        )}
      </div>
      {status.status === 'interrupted' && (
        <p className="mt-2 text-xs text-ink-muted">Mudanças nas rotinas valem para o restante do avanço: ao continuar, o motor replaneja a partir do instante atual.</p>
      )}
    </section>
  );
}
