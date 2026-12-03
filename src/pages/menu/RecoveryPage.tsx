import { useState } from 'react';
import { Download, RotateCcw, ShieldAlert, Wrench } from 'lucide-react';
import { useNavigate, useParams } from 'react-router-dom';
import { ErrorState } from '@/components/feedback/ErrorState';
import { LoadingState } from '@/components/feedback/LoadingState';
import { MenuLayout } from '@/components/layout/MenuLayout';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import { checkpointView, INTEGRITY_LABEL, PROBLEM_KIND_LABEL } from '@/engine/memory/presentation';
import { useAsync } from '@/hooks/useAsync';
import * as actions from '@/services/persistence/actions';
import { useCampaignStore } from '@/stores/campaignStore';
import { useUiStore } from '@/stores/uiStore';

const SEVERITY = { error: { label: 'Erro', tone: 'danger' }, warning: { label: 'Aviso', tone: 'warning' }, info: { label: 'Informação', tone: 'neutral' } } as const;

/**
 * Modo de recuperação (§31): diagnóstico honesto e opções. Nunca exclui nem substitui
 * automaticamente; toda restauração técnica cria backup do que existir antes.
 */
export function RecoveryPage() {
  const { campaignId = '' } = useParams();
  const navigate = useNavigate();
  const notify = useUiStore((s) => s.notify);
  const diag = useAsync(() => actions.diagnose(campaignId), [campaignId]);
  const [confirm, setConfirm] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function run(label: string, fn: () => Promise<unknown>) {
    setBusy(true);
    try {
      await fn();
      diag.reload();
    } catch (e) {
      notify({ title: `${label}: falhou`, message: e instanceof Error ? e.message : 'Erro desconhecido.', tone: 'danger' });
    } finally {
      setBusy(false);
      setConfirm(null);
    }
  }

  return (
    <MenuLayout eyebrow="Modo de recuperação" title="Recuperar campanha" width="lg">
      {diag.status === 'loading' && <LoadingState label="Diagnosticando a campanha…" />}
      {diag.status === 'error' && <ErrorState message={diag.message} action={<Button onClick={diag.reload}>Tentar novamente</Button>} />}
      {diag.status === 'ready' && (
        <div className="flex flex-col gap-5">
          <Card className="flex flex-col gap-2">
            <div className="flex flex-wrap items-center gap-2">
              <ShieldAlert aria-hidden className="size-5 text-warning" />
              <h2 className="font-display text-lg text-heading">{diag.data.name}</h2>
              <Badge tone={INTEGRITY_LABEL[diag.data.report.status].tone}>{INTEGRITY_LABEL[diag.data.report.status].label}</Badge>
            </div>
            <p className="text-sm text-ink-secondary">
              Estado atual: {diag.data.stateReadable ? `legível (data do mundo ${diag.data.stateWorldDate})` : 'ilegível — não pode ser aberto como está'}.
              {diag.data.interrupted.length > 0 && ` ${diag.data.interrupted.length} operação(ões) interrompida(s) registradas.`}
            </p>
            <p className="text-sm text-ink">{diag.data.possibleLoss}</p>
            <p className="text-xs text-ink-muted">Nada foi apagado ou substituído automaticamente.</p>
          </Card>

          <section aria-labelledby="rec-problems">
            <h2 id="rec-problems" className="mb-2 font-display text-base text-heading">Problemas encontrados</h2>
            {diag.data.report.problems.length === 0 ? (
              <p className="text-sm text-success">Nenhum problema encontrado na verificação atual.</p>
            ) : (
              <ul className="flex flex-col gap-2">
                {diag.data.report.problems.map((p, i) => (
                  <li key={`${p.ref}-${i}`} className="flex flex-wrap items-start gap-2 rounded-ww border border-line p-2 text-sm">
                    <Badge tone={SEVERITY[p.severity].tone}>{SEVERITY[p.severity].label}</Badge>
                    <span className="font-medium text-ink">{PROBLEM_KIND_LABEL[p.kind]}:</span>
                    <span className="min-w-0 break-words text-ink-secondary">{p.message}</span>
                  </li>
                ))}
              </ul>
            )}
          </section>

          <section aria-labelledby="rec-points">
            <h2 id="rec-points" className="mb-2 font-display text-base text-heading">Pontos de restauração</h2>
            {diag.data.checkpoints.length === 0 ? (
              <p className="text-sm text-ink-secondary">Não há checkpoints nem backups para esta campanha.</p>
            ) : (
              <ul className="flex flex-col gap-2">
                {diag.data.checkpoints.map((h) => {
                  const v = checkpointView(h.cp);
                  return (
                    <li key={v.id} className="flex flex-col gap-1 rounded-ww border border-line p-3 text-sm sm:flex-row sm:items-center sm:justify-between">
                      <span className="min-w-0">
                        <span className="block font-medium text-ink">{v.name}</span>
                        <span className="block text-xs text-ink-muted">{v.kindLabel} · {v.world} · salvo em {v.created}</span>
                        <span className={h.ok ? 'block text-xs text-success' : 'block text-xs text-danger'}>{h.ok ? 'Verificado: íntegro' : `Inválido: ${h.message}`}</span>
                      </span>
                      <Button size="sm" variant="secondary" disabled={!h.ok || busy} leftIcon={<RotateCcw aria-hidden className="size-4" />} onClick={() => setConfirm(v.id)}>
                        Restaurar este ponto
                      </Button>
                    </li>
                  );
                })}
              </ul>
            )}
          </section>

          <div className="flex flex-wrap gap-2">
            {diag.data.report.problems.some((p) => p.kind === 'incomplete-migration') && (
              <Button variant="secondary" disabled={busy} leftIcon={<Wrench aria-hidden className="size-4" />}
                onClick={() => void run('Migração', async () => {
                  const r = await actions.retryMigration(campaignId);
                  notify({ title: r.ok ? 'Migração concluída' : 'Migração falhou', message: r.message, tone: r.ok ? 'success' : 'danger' });
                })}>
                Tentar migração novamente
              </Button>
            )}
            <Button variant="secondary" disabled={busy} leftIcon={<Download aria-hidden className="size-4" />} onClick={() => void run('Diagnóstico', () => actions.exportDiagnostic(campaignId))}>
              Exportar dados para diagnóstico
            </Button>
            {diag.data.stateReadable && diag.data.report.status !== 'damaged' && (
              <Button variant="primary" disabled={busy} onClick={() => void useCampaignStore.getState().load(campaignId).then((ok) => ok && navigate('/campanha'))}>
                Abrir campanha
              </Button>
            )}
            <Button variant="ghost" onClick={() => navigate('/carregar')}>
              Voltar às campanhas
            </Button>
          </div>

          <ConfirmDialog
            open={confirm !== null}
            title="Restaurar este ponto?"
            confirmLabel="Restaurar"
            description={`${diag.data.possibleLoss} Esta é uma recuperação técnica: um backup do estado atual (se legível) é criado antes, e o limite de restaurações não é consumido.`}
            onCancel={() => setConfirm(null)}
            onConfirm={() => void run('Restauração', async () => {
              await actions.restore(campaignId, confirm!, false);
              notify({ title: 'Campanha restaurada', message: 'A campanha voltou ao ponto escolhido.', tone: 'success' });
            })}
          />
        </div>
      )}
    </MenuLayout>
  );
}
