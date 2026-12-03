import { Suspense, useEffect } from 'react';
import { Outlet, useLocation } from 'react-router-dom';
import { LoadingState } from '@/components/feedback/LoadingState';
import { NotificationCenter } from '@/components/feedback/NotificationCenter';
import { useApplyPreferences } from '@/hooks/useApplyPreferences';
import { useCampaignStore } from '@/stores/campaignStore';

const TITLES: Array<[RegExp, string]> = [
  [/^\/$/, 'Menu principal'],
  [/^\/nova-campanha/, 'Nova campanha'],
  [/^\/carregar/, 'Carregar campanha'],
  [/^\/enciclopedia/, 'Enciclopédia'],
  [/^\/configuracoes/, 'Configurações'],
  [/^\/creditos/, 'Créditos'],
  [/^\/demo/, 'Demonstração'],
  [/^\/campanha/, 'Campanha'],
];

/** Raiz: aplica preferências, título do documento e região de notificações. */
export function RootLayout() {
  useApplyPreferences();
  const { pathname } = useLocation();

  // Restaura a última campanha real (somente leitura do repositório; nunca na demonstração).
  useEffect(() => {
    void useCampaignStore.getState().hydrateLast();
  }, []);

  useEffect(() => {
    const match = TITLES.find(([re]) => re.test(pathname));
    document.title = match ? `${match[1]} · Wizarding World RPG` : 'Wizarding World RPG';
  }, [pathname]);

  return (
    <>
      <Suspense fallback={<LoadingState className="min-h-dvh" />}>
        <Outlet />
      </Suspense>
      <NotificationCenter />
    </>
  );
}
