import { lazy, type ComponentType } from 'react';
import { routerBasename } from './basePath';
import { createBrowserRouter, createMemoryRouter, type RouteObject } from 'react-router-dom';
import { GameLayout } from '@/components/layout/GameLayout';
import { RouteErrorBoundary } from '@/components/feedback/RouteErrorBoundary';
import { MainMenuPage } from '@/pages/menu/MainMenuPage';
import { RootLayout } from './RootLayout';

// Páginas carregadas sob demanda (divisão de código por rota).
const lazyNamed = <T extends Record<string, ComponentType>>(loader: () => Promise<T>, name: keyof T) =>
  lazy(async () => ({ default: (await loader())[name] as ComponentType }));

const NewCampaignPage = lazyNamed(() => import('@/pages/creation/NewCampaignPage'), 'NewCampaignPage');
const CreationWizardPage = lazyNamed(() => import('@/pages/creation/CreationWizardPage'), 'CreationWizardPage');
const CharacterSheetPage = lazyNamed(() => import('@/pages/campaign/CharacterSheetPage'), 'CharacterSheetPage');
const LoadCampaignPage = lazyNamed(() => import('@/pages/menu/LoadCampaignPage'), 'LoadCampaignPage');
const CreditsPage = lazyNamed(() => import('@/pages/menu/CreditsPage'), 'CreditsPage');
const SettingsPage = lazyNamed(() => import('@/pages/settings/SettingsPage'), 'SettingsPage');
const InGameSettingsPage = lazyNamed(() => import('@/pages/settings/SettingsPage'), 'InGameSettingsPage');
const EncyclopediaPage = lazyNamed(() => import('@/pages/encyclopedia/EncyclopediaPage'), 'EncyclopediaPage');
const InGameEncyclopediaPage = lazyNamed(() => import('@/pages/encyclopedia/EncyclopediaPage'), 'InGameEncyclopediaPage');
const StoryPage = lazyNamed(() => import('@/pages/campaign/StoryPage'), 'StoryPage');
const SavesPage = lazyNamed(() => import('@/pages/saves/SavesPage'), 'SavesPage');
const ModuleInfoPage = lazyNamed(() => import('@/pages/modules/ModuleInfoPage'), 'ModuleInfoPage');
const LabPage = lazyNamed(() => import('@/pages/lab/LabPage'), 'LabPage');
const WebLlmLabPage = lazyNamed(() => import('@/pages/lab/WebLlmLabPage'), 'WebLlmLabPage');
const TimePage = lazyNamed(() => import('@/pages/time/TimePage'), 'TimePage');
const CalendarPage = lazyNamed(() => import('@/pages/time/CalendarPage'), 'CalendarPage');
const RoutinesPage = lazyNamed(() => import('@/pages/time/RoutinesPage'), 'RoutinesPage');
const ProjectsPage = lazyNamed(() => import('@/pages/time/ProjectsPage'), 'ProjectsPage');
const JournalPage = lazyNamed(() => import('@/pages/records/JournalPage'), 'JournalPage');
const MemoriesPage = lazyNamed(() => import('@/pages/records/MemoriesPage'), 'MemoriesPage');
const ImportPage = lazyNamed(() => import('@/pages/menu/ImportPage'), 'ImportPage');
const RecoveryPage = lazyNamed(() => import('@/pages/menu/RecoveryPage'), 'RecoveryPage');
const TimelinePage = lazyNamed(() => import('@/pages/world/TimelinePage'), 'TimelinePage');
const RelationshipsPage = lazyNamed(() => import('@/pages/social/RelationshipsPage'), 'RelationshipsPage');
const HogwartsPage = lazyNamed(() => import('@/pages/hogwarts/HogwartsPage'), 'HogwartsPage');
const NotFoundPage = lazyNamed(() => import('@/pages/NotFoundPage'), 'NotFoundPage');

const gameChildren: RouteObject[] = [
  { index: true, element: <StoryPage /> },
  { path: 'ficha', element: <CharacterSheetPage /> },
  { path: 'atributos', element: <CharacterSheetPage /> },
  { path: 'tempo', element: <TimePage /> },
  { path: 'calendario', element: <CalendarPage /> },
  { path: 'rotinas', element: <RoutinesPage /> },
  { path: 'projetos', element: <ProjectsPage /> },
  { path: 'enciclopedia', element: <InGameEncyclopediaPage /> },
  { path: 'linha-do-tempo', element: <TimelinePage /> },
  { path: 'relacionamentos', element: <RelationshipsPage /> },
  { path: 'hogwarts', element: <HogwartsPage /> },
  { path: 'diario', element: <JournalPage /> },
  { path: 'memorias', element: <MemoriesPage /> },
  { path: 'salvamentos', element: <SavesPage /> },
  { path: 'configuracoes', element: <InGameSettingsPage /> },
  { path: 'modulo/:moduleId', element: <ModuleInfoPage /> },
];

export const routes: RouteObject[] = [
  {
    element: <RootLayout />,
    errorElement: <RouteErrorBoundary />,
    children: [
      { path: '/', element: <MainMenuPage /> },
      { path: '/nova-campanha', element: <NewCampaignPage /> },
      { path: '/nova-campanha/:etapa', element: <CreationWizardPage /> },
      { path: '/carregar', element: <LoadCampaignPage /> },
      { path: '/importar', element: <ImportPage /> },
      { path: '/recuperacao/:campaignId', element: <RecoveryPage /> },
      { path: '/enciclopedia', element: <EncyclopediaPage /> },
      { path: '/configuracoes', element: <SettingsPage /> },
      { path: '/creditos', element: <CreditsPage /> },
      { path: '/laboratorio', element: <LabPage /> },
      { path: '/laboratorio/webllm', element: <WebLlmLabPage /> },
      // Demonstração: dados ilustrativos, nunca salvos.
      { path: '/demo', element: <GameLayout mode="demo" />, children: gameChildren },
      // Campanha real: dados do campaignStore; sem campanha, estados vazios.
      { path: '/campanha', element: <GameLayout mode="campaign" />, children: gameChildren },
      { path: '*', element: <NotFoundPage /> },
    ],
  },
];

/**
 * Navegador comum: rotas na URL. Build "artifact" (página hospedada no claude.ai,
 * onde a URL não pode carregar caminhos): rotas em memória, iniciando no menu.
 */
export const createAppRouter = () =>
  import.meta.env.VITE_ROUTER === 'memory' ? createMemoryRouter(routes) : createBrowserRouter(routes, { basename: routerBasename(import.meta.env.BASE_URL) });

