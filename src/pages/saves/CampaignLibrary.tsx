import { useMemo, useState } from 'react';
import { FolderOpen, Upload } from 'lucide-react';
import { Link, useNavigate } from 'react-router-dom';
import { EmptyState } from '@/components/feedback/EmptyState';
import { ErrorState } from '@/components/feedback/ErrorState';
import { LoadingState } from '@/components/feedback/LoadingState';
import { Button } from '@/components/ui/Button';
import { Switch } from '@/components/ui/Switch';
import { buttonClasses } from '@/components/ui/buttonStyles';
import { campaignCard } from '@/engine/memory/presentation';
import { useAsync } from '@/hooks/useAsync';
import * as actions from '@/services/persistence/actions';
import { useCampaignStore } from '@/stores/campaignStore';
import { useUiStore } from '@/stores/uiStore';
import { CampaignCard } from './CampaignCard';
import { CampaignListView } from './CampaignListView';

/**
 * Biblioteca de campanhas (§99–§100). Com IndexedDB: cartões a partir de metadados resumidos
 * (nunca carrega a campanha inteira) e ações secundárias. Sem IndexedDB: lista simples e aviso honesto.
 */
export function CampaignLibrary() {
  if (!actions.persistenceAvailable()) return <CampaignListView />;
  return <MetaLibrary />;
}

function MetaLibrary() {
  const navigate = useNavigate();
  const notify = useUiStore((s) => s.notify);
  const activeId = useCampaignStore((s) => s.campaign?.id ?? null);
  const [showArchived, setShowArchived] = useState(false);
  const state = useAsync(() => actions.listMetas(true), []);
  const cards = useMemo(() => (state.status === 'ready' ? state.data.map(campaignCard) : []), [state]);
  const visible = cards.filter((c) => showArchived || !c.archived);
  const archivedCount = cards.filter((c) => c.archived).length;

  const open = async (id: string) => {
    if (await useCampaignStore.getState().load(id)) navigate('/campanha');
    else {
      const err = useCampaignStore.getState().loadError;
      if (useCampaignStore.getState().status === 'damaged') navigate(`/recuperacao/${id}`);
      else notify({ title: 'Campanha indisponível', message: err ?? 'O salvamento não pôde ser lido.', tone: 'danger' });
    }
  };

  if (state.status === 'loading') return <LoadingState label="Procurando campanhas salvas…" />;
  if (state.status === 'error') return <ErrorState message={state.message} action={<Button onClick={state.reload}>Tentar novamente</Button>} />;
  if (cards.length === 0)
    return (
      <EmptyState
        icon={<FolderOpen />}
        title="Nenhuma campanha salva"
        description="Você ainda não possui campanhas neste navegador. Crie uma nova ou importe um arquivo exportado."
        action={
          <Link to="/importar" className={buttonClasses('secondary')}>
            <Upload aria-hidden className="mr-2 size-4" /> Importar campanha
          </Link>
        }
      />
    );
  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-ink-secondary">
          {visible.length} campanha(s){archivedCount > 0 && !showArchived ? ` · ${archivedCount} arquivada(s) oculta(s)` : ''}
        </p>
        {archivedCount > 0 && <Switch label="Mostrar arquivadas" checked={showArchived} onChange={setShowArchived} />}
      </div>
      <ul className="grid grid-cols-1 gap-3 lg:grid-cols-2">
        {visible.map((c) => (
          <li key={c.id} className="min-w-0">
            <CampaignCard card={c} active={c.id === activeId} onOpen={(id) => void open(id)} onRecover={(id) => navigate(`/recuperacao/${id}`)} onChanged={state.reload} />
          </li>
        ))}
      </ul>
    </div>
  );
}
