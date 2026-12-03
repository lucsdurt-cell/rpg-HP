import { render } from '@testing-library/react';
import { createMemoryRouter, RouterProvider } from 'react-router-dom';
import { routes } from '@/app/router';
import { DEFAULT_PREFERENCES } from '@/services/validation/preferencesSchema';
import { unavailableCampaignRepository, setCampaignRepository } from '@/services/storage/campaignRepository';
import { useCampaignStore } from '@/stores/campaignStore';
import { useCreationStore } from '@/stores/creationStore';
import { useSessionStore } from '@/stores/sessionStore';
import { useSettingsStore } from '@/stores/settingsStore';
import { useUiStore } from '@/stores/uiStore';

export function resetAllStores() {
  useSettingsStore.setState({ preferences: { ...DEFAULT_PREFERENCES }, lastSaveOk: true });
  useUiStore.setState({
    leftPanelOpen: true,
    rightPanelOpen: true,
    mobileNavOpen: false,
    mobileContextOpen: false,
    activeModal: null,
    notifications: [],
  });
  useSessionStore.setState({ isDemo: false, activeCampaignId: null });
  setCampaignRepository(unavailableCampaignRepository);
  useCampaignStore.setState({ campaign: null, status: 'idle' });
  useCreationStore.getState().discard();
}

export function setViewport(width: number) {
  window.innerWidth = width;
}

export function renderApp(path = '/') {
  const router = createMemoryRouter(routes, { initialEntries: [path] });
  const utils = render(<RouterProvider router={router} />);
  return { ...utils, router };
}
