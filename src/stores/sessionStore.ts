import { create } from 'zustand';
import type { EntityId } from '@/types/domain';

/**
 * Sessão atual: separa explicitamente o modo demonstração da campanha real.
 *  - `isDemo`: o usuário está explorando a interface com dados ilustrativos.
 *  - `activeCampaignId`: campanha real carregada (definida por campaignStore).
 * O modo demonstração NUNCA altera `activeCampaignId` nem grava campanhas.
 */
interface SessionState {
  isDemo: boolean;
  activeCampaignId: EntityId | null;
  enterDemo: () => void;
  exitDemo: () => void;
  setActiveCampaign: (id: EntityId | null) => void;
}

export const useSessionStore = create<SessionState>((set) => ({
  isDemo: false,
  activeCampaignId: null,
  enterDemo: () => set({ isDemo: true }),
  exitDemo: () => set({ isDemo: false }),
  setActiveCampaign: (id) => set({ activeCampaignId: id }),
}));
