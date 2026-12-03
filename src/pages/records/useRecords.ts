import { useEffect, useMemo, useState } from 'react';
import { useGameOutlet } from '@/components/layout/GameOutletContext';
import { playerViewer, spoilerModeFrom, type Viewer } from '@/engine/memory/visibility';
import { persistenceAvailable } from '@/services/persistence/actions';
import type { CampaignRecord } from '@/services/validation/creationSchemas';
import { useCampaignStore } from '@/stores/campaignStore';
import { useSessionStore } from '@/stores/sessionStore';

export interface RecordsContext {
  campaign: CampaignRecord;
  campaignId: string;
  /** O jogador comum: vê o que o protagonista conhece + as próprias notas, conforme a imersão escolhida. */
  viewer: Viewer;
  readOnly: string | null;
  /** Muda quando o estado salvo muda (recarregar listas). */
  version: string;
}

/** Contexto das páginas de memória/diário. `null` em demonstração, sem campanha ou sem IndexedDB. */
export function useRecords(): { ctx: RecordsContext | null; reason: 'demo' | 'none' | 'storage' | null } {
  const { view } = useGameOutlet();
  const campaign = useCampaignStore((s) => s.campaign);
  const activeId = useSessionStore((s) => s.activeCampaignId);
  const readOnly = useCampaignStore((s) => s.readOnlyReason);
  const real = !view.isDemo && campaign && campaign.id === activeId ? campaign : null;
  const ctx = useMemo<RecordsContext | null>(() => {
    if (!real || !persistenceAvailable()) return null;
    return {
      campaign: real,
      campaignId: real.id,
      viewer: playerViewer(real.protagonistId, spoilerModeFrom(real.settings.rules.spoilers)),
      readOnly,
      version: `${real.updatedAt}|${real.state.time.clock.now}`,
    };
  }, [real, readOnly]);
  return { ctx, reason: view.isDemo ? 'demo' : !real ? 'none' : !persistenceAvailable() ? 'storage' : null };
}

/** Valor com atraso (pesquisa: não consulta a cada tecla, §107). */
export function useDebounced<T>(value: T, ms = 300): T {
  const [v, setV] = useState(value);
  useEffect(() => {
    const t = setTimeout(() => setV(value), ms);
    return () => clearTimeout(t);
  }, [value, ms]);
  return v;
}
