import { useMemo } from 'react';
import { DEMO_CHAPTER, DEMO_CONTEXT, DEMO_TOP_BAR } from '@/data/demo/demoSession';
import { campaignContext, campaignTopBar } from '@/engine/creation/campaignView';
import { buildIntroChapter } from '@/engine/creation/introChapter';
import { useCampaignStore } from '@/stores/campaignStore';
import { useSessionStore } from '@/stores/sessionStore';
import { EMPTY_CONTEXT, type GameMode, type GameViewModel } from '@/types/view';

/**
 * Fornece os dados exibidos pelo painel de jogo.
 *  - demo: dados ilustrativos de data/demo (claramente identificados).
 *  - campaign: dados da campanha ativa (campaignStore). Sem campanha, todos os
 *    campos ficam nulos/vazios e a interface mostra traços.
 */
export function useGameViewModel(mode: GameMode): GameViewModel {
  const activeCampaignId = useSessionStore((s) => s.activeCampaignId);
  const campaign = useCampaignStore((s) => s.campaign);
  const saveStatus = useCampaignStore((s) => s.saveStatus);
  const saveMessage = useCampaignStore((s) => s.saveMessage);

  return useMemo<GameViewModel>(() => {
    if (mode === 'demo') {
      return { mode, isDemo: true, topBar: DEMO_TOP_BAR, chapter: DEMO_CHAPTER, context: DEMO_CONTEXT };
    }
    if (campaign && campaign.id === activeCampaignId) {
      return { mode, isDemo: false, topBar: campaignTopBar(campaign, null, saveStatus, saveMessage), chapter: buildIntroChapter(campaign), context: campaignContext(campaign) };
    }
    return { mode, isDemo: false, topBar: null, chapter: null, context: EMPTY_CONTEXT };
  }, [mode, activeCampaignId, campaign, saveStatus, saveMessage]);
}
