import { Suspense, useEffect } from 'react';
import { Outlet } from 'react-router-dom';
import { useGameViewModel } from '@/hooks/useGameViewModel';
import { useMediaQuery } from '@/hooks/useMediaQuery';
import { useSessionStore } from '@/stores/sessionStore';
import { useUiStore } from '@/stores/uiStore';
import type { GameMode } from '@/types/view';
import { cn } from '@/utils/cn';
import { LoadingState } from '../feedback/LoadingState';
import { SidebarNav } from '../navigation/SidebarNav';
import { Drawer } from '../ui/Drawer';
import { ContextPanel } from './ContextPanel';
import type { GameOutletContext } from './GameOutletContext';
import { TopBar } from './TopBar';

const WIDE_QUERY = '(min-width: 1280px)';

/**
 * Interface principal do RPG em quatro regiões:
 * barra superior, painel esquerdo, narrativa central e painel contextual.
 */
export function GameLayout({ mode }: { mode: GameMode }) {
  const view = useGameViewModel(mode);
  const basePath = mode === 'demo' ? '/demo' : '/campanha';
  const isTabletUp = useMediaQuery('(min-width: 768px)');
  const isWide = useMediaQuery(WIDE_QUERY);

  const leftOpen = useUiStore((s) => s.leftPanelOpen);
  const rightOpen = useUiStore((s) => s.rightPanelOpen);
  const mobileNavOpen = useUiStore((s) => s.mobileNavOpen);
  const mobileContextOpen = useUiStore((s) => s.mobileContextOpen);
  const toggleLeft = useUiStore((s) => s.toggleLeftPanel);
  const toggleRight = useUiStore((s) => s.toggleRightPanel);
  const setMobileNav = useUiStore((s) => s.setMobileNav);
  const setMobileContext = useUiStore((s) => s.setMobileContext);

  const enterDemo = useSessionStore((s) => s.enterDemo);
  const exitDemo = useSessionStore((s) => s.exitDemo);

  useEffect(() => {
    if (mode !== 'demo') return;
    enterDemo();
    return exitDemo;
  }, [mode, enterDemo, exitDemo]);

  // Fecha drawers ao alcançar layouts maiores.
  useEffect(() => {
    if (isTabletUp) setMobileNav(false);
    if (isWide) setMobileContext(false);
  }, [isTabletUp, isWide, setMobileNav, setMobileContext]);

  const contextInline = isWide;
  const contextVisible = contextInline ? rightOpen : mobileContextOpen;
  const onToggleContext = () => (contextInline ? toggleRight() : setMobileContext(!mobileContextOpen));

  const outlet: GameOutletContext = { view, basePath };

  return (
    <div className="flex h-dvh flex-col overflow-hidden bg-bg" data-mode={mode}>
      <a href="#conteudo-principal" className="ww-sr-only focus:not-sr-only focus:fixed focus:left-3 focus:top-3 focus:z-[70] focus:rounded focus:bg-accent-fill focus:px-3 focus:py-2 focus:text-on-accent">
        Pular para o conteúdo
      </a>
      <TopBar
        data={view.topBar}
        isDemo={view.isDemo}
        basePath={basePath}
        leftPanelOpen={leftOpen}
        onToggleLeft={toggleLeft}
        onOpenMobileNav={() => setMobileNav(true)}
        onToggleContext={onToggleContext}
        contextOpen={contextVisible}
      />

      <div className="flex min-h-0 flex-1">
        {isTabletUp && (
          <aside
            aria-label="Painel lateral de navegação"
            className={cn(
              'hidden shrink-0 overflow-y-auto border-r border-line bg-bg-secondary/60 transition-[width] duration-200 md:block',
              leftOpen ? 'w-[var(--ww-sidebar-w)]' : 'w-[var(--ww-sidebar-collapsed-w)]',
            )}
          >
            <SidebarNav basePath={basePath} rail={!leftOpen} />
          </aside>
        )}

        <main id="conteudo-principal" tabIndex={-1} className="min-w-0 flex-1 overflow-y-auto px-4 pb-24 pt-6 sm:px-6 lg:px-10 lg:pt-10">
          <Suspense fallback={<LoadingState />}>
            <Outlet context={outlet} />
          </Suspense>
        </main>

        {contextInline && rightOpen && (
          <aside
            aria-label="Painel contextual"
            className="w-[var(--ww-context-w)] shrink-0 overflow-y-auto border-l border-line bg-bg-secondary/60"
          >
            <ContextPanel data={view.context} isDemo={view.isDemo} />
          </aside>
        )}
      </div>

      <Drawer open={!isTabletUp && mobileNavOpen} onClose={() => setMobileNav(false)} title="Navegação" side="left">
        <SidebarNav basePath={basePath} onNavigate={() => setMobileNav(false)} />
      </Drawer>
      <Drawer open={!contextInline && mobileContextOpen} onClose={() => setMobileContext(false)} title="Contexto" side="right">
        <ContextPanel data={view.context} isDemo={view.isDemo} />
      </Drawer>
    </div>
  );
}
