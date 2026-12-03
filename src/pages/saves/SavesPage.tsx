import { useMemo, useState } from 'react';
import { Download, Save, ShieldCheck } from 'lucide-react';
import { ErrorState } from '@/components/feedback/ErrorState';
import { LoadingState } from '@/components/feedback/LoadingState';
import { useGameOutlet } from '@/components/layout/GameOutletContext';
import { SaveIndicator } from '@/components/layout/SaveIndicator';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { PromptDialog } from '@/components/ui/PromptDialog';
import { SectionHeader } from '@/components/ui/SectionHeader';
import { Tabs } from '@/components/ui/Tabs';
import { campaignCard, checkpointView, worldMinuteLabel } from '@/engine/memory/presentation';
import { useAsync } from '@/hooks/useAsync';
import { useRouteTab } from '@/hooks/useRouteTab';
import * as actions from '@/services/persistence/actions';
import { useCampaignStore } from '@/stores/campaignStore';
import { useSessionStore } from '@/stores/sessionStore';
import { useUiStore } from '@/stores/uiStore';
import { CampaignLibrary } from './CampaignLibrary';
import { CheckpointList } from './CheckpointList';
import { StoragePanel } from './StoragePanel';

const TABS = ['estado', 'pontos', 'backups', 'armazenamento', 'campanhas'] as const;

/** Módulo "Salvamentos" (§102): estado atual, salvamentos manuais, checkpoints, backups e armazenamento. */
export function SavesPage() {
  const { view } = useGameOutlet();
  const campaign = useCampaignStore((s) => s.campaign);
  const activeId = useSessionStore((s) => s.activeCampaignId);
  const real = !view.isDemo && campaign && campaign.id === activeId ? campaign : null;
  const available = actions.persistenceAvailable();

  if (view.isDemo || !real || !available) {
    return (
      <div className="mx-auto max-w-5xl">
        <SectionHeader as="h1" eyebrow="Sistema" title="Salvamentos" className="mb-6" />
        {view.isDemo && (
          <p className="mb-4 rounded-ww border border-arcane/50 bg-arcane/10 px-3 py-2 text-sm">
            O modo demonstração nunca cria salvamentos. A lista abaixo mostra apenas campanhas reais.
          </p>
        )}
        {!view.isDemo && !real && <p className="mb-4 text-sm text-ink-secondary">Nenhuma campanha aberta. Abra uma campanha para gerenciar salvamentos, checkpoints e backups.</p>}
        <CampaignLibrary />
      </div>
    );
  }
  return <CampaignSaves campaignId={real.id} worldMinute={real.state.time.clock.now} />;
}

function CampaignSaves({ campaignId, worldMinute }: { campaignId: string; worldMinute: number }) {
  const notify = useUiStore((s) => s.notify);
  const saveStatus = useCampaignStore((s) => s.saveStatus);
  const saveMessage = useCampaignStore((s) => s.saveMessage);
  const readOnly = useCampaignStore((s) => s.readOnlyReason);
  const openNotice = useCampaignStore((s) => s.openNotice);
  const [tab, setTab] = useRouteTab(TABS, 'estado');
  const [naming, setNaming] = useState(false);
  const [busy, setBusy] = useState(false);
  // Recarrega quando o estado muda de revisão (gravações) para manter datas e contagens reais.
  const data = useAsync(async () => ({ meta: await actions.getMeta(campaignId), cps: await actions.listCheckpoints(campaignId) }), [campaignId, saveStatus, worldMinute]);
  const views = useMemo(() => (data.status === 'ready' ? data.data.cps.map(checkpointView) : []), [data]);

  if (data.status === 'loading') return <LoadingState label="Carregando salvamentos…" />;
  if (data.status === 'error') return <ErrorState message={data.message} action={<Button onClick={data.reload}>Tentar novamente</Button>} />;
  const meta = data.data.meta;
  if (!meta) return <ErrorState message="Os metadados desta campanha não foram encontrados." />;
  const card = campaignCard(meta);
  const saves = views.filter((v) => !v.backup);
  const backups = views.filter((v) => v.backup);
  const p = meta.policy;

  async function run(label: string, fn: () => Promise<unknown>, ok: string) {
    setBusy(true);
    try {
      await fn();
      notify({ title: label, message: ok, tone: 'success' });
      data.reload();
    } catch (e) {
      notify({ title: `${label}: falhou`, message: e instanceof Error ? e.message : 'Erro desconhecido.', tone: 'danger' });
    } finally {
      setBusy(false);
      setNaming(false);
    }
  }

  const list = (items: typeof views, emptyTitle: string, emptyText: string) => (
    <CheckpointList campaignId={campaignId} meta={meta} items={items} readOnly={readOnly} emptyTitle={emptyTitle} emptyText={emptyText} onChanged={data.reload} onBranched={() => data.reload()} />
  );

  return (
    <div className="mx-auto max-w-5xl">
      <SectionHeader as="h1" eyebrow="Sistema" title="Salvamentos" className="mb-5" description="O progresso é gravado automaticamente a cada ação confirmada. Aqui você cria pontos de retorno, restaura, ramifica e exporta." />
      <Tabs
        label="Seções de salvamentos"
        value={tab}
        onChange={setTab}
        items={[
          {
            id: 'estado',
            label: 'Estado atual',
            content: (
              <div className="flex flex-col gap-4">
                <div className="flex flex-col gap-2 rounded-ww border border-line bg-surface p-4">
                  <div className="flex flex-wrap items-center gap-2">
                    <h2 className="font-display text-lg text-heading">{card.name}</h2>
                    <Badge tone={card.integrity.tone}>{card.integrity.label}</Badge>
                    <SaveIndicator state={saveStatus} message={saveMessage} showLabel />
                  </div>
                  {saveStatus === 'error' && <p role="alert" className="text-sm text-danger">Falha ao salvar: o progresso mais recente pode estar em risco. {saveMessage}</p>}
                  {readOnly && <p className="text-sm text-warning">{readOnly}</p>}
                  {openNotice && openNotice.interrupted > 0 && <p className="text-sm text-warning">Ao abrir, {openNotice.interrupted} operação(ões) interrompida(s) foram encontradas; o estado salvo é o último confirmado.</p>}
                  {openNotice && !openNotice.checksumOk && <p className="text-sm text-warning">A soma de verificação do estado não confere. Use “Verificar integridade”.</p>}
                  <dl className="grid grid-cols-1 gap-x-4 gap-y-1 text-sm sm:grid-cols-2">
                    {(
                      [
                        ['Data no mundo', worldMinuteLabel(worldMinute, true)],
                        ['Último salvamento', card.lastSaved],
                        ['Tempo de jogo', card.playTime],
                        ['Política de salvamento', card.policy],
                        ['Restaurações', p.restoreLimit === null ? `${p.restoresUsed} (sem limite)` : `${p.restoresUsed} de ${p.restoreLimit}`],
                        ['Versões', card.version],
                        ['Revisão do estado', String(meta.revision)],
                        ['Registros de memória', String(meta.memorySeq)],
                      ] as [string, string][]
                    ).map(([k, v]) => (
                      <div key={k} className="flex min-w-0 flex-wrap gap-x-1.5">
                        <dt className="shrink-0 text-ink-muted">{k}:</dt>
                        <dd className="min-w-0 break-words text-ink">{v}</dd>
                      </div>
                    ))}
                  </dl>
                  {card.branchOf && <p className="text-xs text-ink-secondary">{card.branchOf}</p>}
                </div>
                <div className="flex flex-wrap gap-2">
                  <Button variant="primary" leftIcon={<Save aria-hidden className="size-4" />} disabled={!p.manualSaves || busy} onClick={() => setNaming(true)}>
                    Criar salvamento
                  </Button>
                  <Button variant="secondary" leftIcon={<Download aria-hidden className="size-4" />} disabled={busy}
                    onClick={() => void run('Exportar', () => actions.exportToFile(campaignId, { includeCheckpoints: true, includeAttachments: true, compress: true }), 'Arquivo gerado. Se o download não começar, o navegador pode estar bloqueando downloads nesta página.')}>
                    Exportar campanha
                  </Button>
                  <Button variant="secondary" leftIcon={<ShieldCheck aria-hidden className="size-4" />} disabled={busy}
                    onClick={() => void run('Verificação', async () => {
                      const r = await actions.validate(campaignId);
                      if (r.problems.length) throw new Error(`${r.problems.length} problema(s): ${r.problems.map((x) => x.message).slice(0, 3).join(' · ')}`);
                    }, 'Nenhum problema encontrado.')}>
                    Verificar integridade
                  </Button>
                </div>
                <p className="text-sm text-ink-secondary">
                  Os salvamentos ficam só neste navegador. Para jogar em outro navegador ou aparelho, exporte a campanha e importe o arquivo lá (Menu principal → Importar salvamento).
                </p>
                {!p.manualSaves && <p className="text-sm text-ink-secondary">Salvamento permanente: não há salvamentos manuais nem retorno voluntário. Backups técnicos continuam sendo feitos para proteger contra corrupção.</p>}
              </div>
            ),
          },
          {
            id: 'pontos',
            label: `Salvamentos e checkpoints (${saves.length})`,
            content: list(saves, 'Nenhum ponto de salvamento', 'Checkpoints automáticos aparecem na criação, antes e depois de avanços longos e a cada período. Salvamentos manuais aparecem aqui quando criados.'),
          },
          {
            id: 'backups',
            label: `Backups (${backups.length})`,
            content: list(backups, 'Nenhum backup técnico', 'Backups são criados automaticamente antes de restaurar, importar por substituição ou migrar.'),
          },
          { id: 'armazenamento', label: 'Armazenamento', content: <StoragePanel /> },
          { id: 'campanhas', label: 'Campanhas', content: <CampaignLibrary /> },
        ]}
      />
      <PromptDialog
        open={naming}
        title="Criar salvamento manual"
        label="Nome do salvamento"
        initialValue={`Salvamento — ${worldMinuteLabel(worldMinute)}`}
        secondary={{ label: 'Descrição (opcional)', maxLength: 600 }}
        confirmLabel="Salvar"
        busy={busy}
        onCancel={() => setNaming(false)}
        onConfirm={(name, description) => void run('Salvamento', () => actions.createManualSave(campaignId, name, description), 'Ponto de salvamento criado.')}
      />
    </div>
  );
}
