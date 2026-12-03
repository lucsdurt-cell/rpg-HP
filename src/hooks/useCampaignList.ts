import { useCallback, useEffect, useState } from 'react';
import { getCampaignRepository } from '@/services/storage/campaignRepository';
import type { CampaignSummary } from '@/types/domain';

type State =
  | { status: 'loading' }
  | { status: 'ready'; campaigns: CampaignSummary[]; persistent: boolean }
  | { status: 'error'; message: string };

/** Lista real de campanhas a partir do repositório (vazia na etapa 1). */
export function useCampaignList(): State & { reload: () => void } {
  const [state, setState] = useState<State>({ status: 'loading' });
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let cancelled = false;
    const repo = getCampaignRepository();
    repo
      .listCampaigns()
      .then((campaigns) => {
        if (!cancelled) setState({ status: 'ready', campaigns, persistent: repo.persistent });
      })
      .catch((error: unknown) => {
        if (!cancelled)
          setState({ status: 'error', message: error instanceof Error ? error.message : 'Erro desconhecido' });
      });
    return () => {
      cancelled = true;
    };
  }, [attempt]);

  const reload = useCallback(() => {
    setState({ status: 'loading' });
    setAttempt((n) => n + 1);
  }, []);

  return { ...state, reload };
}
