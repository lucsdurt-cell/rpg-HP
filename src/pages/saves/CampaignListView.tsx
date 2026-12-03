import { FolderOpen } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { useCampaignList } from '@/hooks/useCampaignList';
import { useCampaignStore } from '@/stores/campaignStore';
import { useUiStore } from '@/stores/uiStore';
import { Button } from '@/components/ui/Button';
import { DataTable } from '@/components/ui/DataTable';
import { EmptyState } from '@/components/feedback/EmptyState';
import { ErrorState } from '@/components/feedback/ErrorState';
import { LoadingState } from '@/components/feedback/LoadingState';

/** Lista real de campanhas salvas (localStorage na etapa 2; slots completos na etapa 5). */
export function CampaignListView() {
  const state = useCampaignList();
  const navigate = useNavigate();
  const notify = useUiStore((s) => s.notify);
  const open = async (id: string) => {
    if (await useCampaignStore.getState().load(id)) navigate('/campanha');
    else notify({ title: 'Campanha indisponível', message: 'O salvamento não pôde ser lido ou está em formato incompatível.', tone: 'danger' });
  };

  if (state.status === 'loading') return <LoadingState label="Procurando campanhas salvas…" />;
  if (state.status === 'error')
    return <ErrorState message={state.message} action={<Button onClick={state.reload}>Tentar novamente</Button>} />;

  if (state.campaigns.length === 0) {
    return (
      <EmptyState
        icon={<FolderOpen />}
        title="Nenhuma campanha salva"
        description={
          state.persistent
            ? 'Você ainda não possui campanhas.'
            : 'O armazenamento local não está disponível neste navegador; campanhas não podem ser salvas.'
        }
      />
    );
  }

  return (
    <DataTable
      caption="Campanhas salvas"
      rows={state.campaigns}
      rowKey={(c) => c.id}
      columns={[
        { key: 'name', header: 'Campanha', render: (c) => c.name },
        { key: 'protagonist', header: 'Protagonista', render: (c) => c.protagonistName },
        { key: 'updated', header: 'Atualizada em', render: (c) => new Date(c.updatedAt).toLocaleString('pt-BR') },
        {
          key: 'open',
          header: 'Ações',
          render: (c) => (
            <Button size="sm" onClick={() => void open(c.id)} aria-label={`Abrir ${c.name}`}>
              Abrir
            </Button>
          ),
        },
      ]}
    />
  );
}
