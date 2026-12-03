import { useState } from 'react';
import { HardDrive } from 'lucide-react';
import { ErrorState } from '@/components/feedback/ErrorState';
import { LoadingState } from '@/components/feedback/LoadingState';
import { Button } from '@/components/ui/Button';
import { DataTable } from '@/components/ui/DataTable';
import { ProgressBar } from '@/components/ui/ProgressBar';
import { formatBytes } from '@/engine/memory/presentation';
import { useAsync } from '@/hooks/useAsync';
import * as actions from '@/services/persistence/actions';
import { useUiStore } from '@/stores/uiStore';

/** Uso do armazenamento (§37–§38). Números do navegador são estimativas e podem não existir. */
export function StoragePanel() {
  const notify = useUiStore((s) => s.notify);
  const report = useAsync(() => actions.storageReport(), []);
  const [asking, setAsking] = useState(false);
  if (report.status === 'loading') return <LoadingState label="Calculando uso do armazenamento…" />;
  if (report.status === 'error') return <ErrorState message={report.message} action={<Button onClick={report.reload}>Tentar novamente</Button>} />;
  const r = report.data;
  const pct = r.estimate && r.estimate.quota > 0 ? Math.min(100, (r.estimate.usage / r.estimate.quota) * 100) : null;
  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-col gap-2 rounded-ww border border-line bg-surface p-3">
        <p className="flex items-center gap-2 font-medium text-ink">
          <HardDrive aria-hidden className="size-4 text-accent" /> Armazenamento deste navegador
        </p>
        {r.estimate ? (
          <>
            {pct !== null && <ProgressBar value={pct} max={100} label="Uso estimado do armazenamento" />}
            <p className="text-sm text-ink-secondary">
              Estimativa do navegador: {formatBytes(r.estimate.usage)} usados de {formatBytes(r.estimate.quota)} disponíveis para este site.
            </p>
          </>
        ) : (
          <p className="text-sm text-ink-secondary">Este navegador não informa estimativas de uso.</p>
        )}
        <p className="text-sm text-ink-secondary">
          Armazenamento persistente:{' '}
          {r.persisted === null ? 'não suportado ou desconhecido' : r.persisted ? 'concedido (o navegador evita apagar estes dados)' : 'não concedido (o navegador pode apagar dados se faltar espaço)'}.
        </p>
        {r.persisted === false && (
          <Button size="sm" variant="secondary" className="w-fit" loading={asking}
            onClick={async () => {
              setAsking(true);
              const ok = await actions.requestPersistence();
              setAsking(false);
              notify({ title: 'Armazenamento persistente', message: ok ? 'Concedido pelo navegador.' : 'O navegador recusou ou decidiu sozinho. Exporte campanhas importantes como garantia.', tone: ok ? 'success' : 'warning' });
              report.reload();
            }}>
            Pedir armazenamento persistente
          </Button>
        )}
        <p className="text-xs text-ink-muted">Nenhum navegador garante guardar dados para sempre. Exportar a campanha é a cópia de segurança mais confiável.</p>
      </div>
      <DataTable
        caption={`Uso por campanha (${r.campaigns} ativa(s), ${r.archived} arquivada(s))`}
        rows={r.perCampaign}
        rowKey={(c) => c.id}
        columns={[
          { key: 'name', header: 'Campanha', render: (c) => c.name },
          { key: 'state', header: 'Estado', render: (c) => formatBytes(c.stateBytes) },
          { key: 'cps', header: 'Pontos', render: (c) => `${c.checkpoints} + ${c.backups} backup(s) · ${formatBytes(c.checkpointBytes)}` },
          { key: 'pinned', header: 'Fixados', render: (c) => String(c.pinned) },
          { key: 'entries', header: 'Registros', render: (c) => String(c.entries) },
        ]}
      />
    </div>
  );
}
