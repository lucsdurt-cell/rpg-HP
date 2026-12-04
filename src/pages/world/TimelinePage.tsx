import { useMemo, useState } from 'react';
import { History } from 'lucide-react';
import { Link } from 'react-router-dom';
import { EmptyState } from '@/components/feedback/EmptyState';
import { useGameOutlet } from '@/components/layout/GameOutletContext';
import { buttonClasses } from '@/components/ui/buttonStyles';
import { SectionHeader } from '@/components/ui/SectionHeader';
import { Tabs } from '@/components/ui/Tabs';
import { ensureSynced } from '@/engine/history/context';
import { historySummary } from '@/engine/history/view';
import { useRouteTab } from '@/hooks/useRouteTab';
import { useCampaignStore } from '@/stores/campaignStore';
import { useSessionStore } from '@/stores/sessionStore';
import { CausesSection } from './CausesSection';
import { ChangesSection } from './ChangesSection';
import { ComparisonSection } from './ComparisonSection';
import { HistorySettingsSection } from './HistorySettingsSection';
import { WorldTimelineSection } from './WorldTimelineSection';

const TIMELINE_TABS = ['linha', 'mudancas', 'causas', 'comparacao', 'configuracao'] as const;

/**
 * Módulo "Linha do tempo" (etapa 8): a história do mundo como o protagonista a conhece. Olhar esta
 * página nunca passa o tempo: a história é calculada até o relógio atual, sem gravar nada.
 */
export function TimelinePage() {
  const { view } = useGameOutlet();
  const campaign = useCampaignStore((s) => s.campaign);
  const activeId = useSessionStore((s) => s.activeCampaignId);
  const real = !view.isDemo && campaign && campaign.id === activeId ? campaign : null;
  const [tab, setTab] = useRouteTab(TIMELINE_TABS, 'linha');
  const [selected, setSelected] = useState<string | null>(null);
  const history = useMemo(() => (real ? ensureSynced(real).history : null), [real]);

  if (!real || !history) {
    return (
      <EmptyState
        icon={<History />}
        title="Linha do tempo indisponível"
        description={
          view.isDemo
            ? 'A demonstração não tem uma história de campanha e nunca grava dados. Crie uma campanha para acompanhar o mundo.'
            : 'Nenhuma campanha ativa. Crie ou carregue uma campanha para ver a linha do tempo.'
        }
        action={<Link to="/nova-campanha" className={buttonClasses('primary')}>Nova campanha</Link>}
      />
    );
  }
  const now = real.state.time.clock.now;
  const sum = historySummary(history, now);
  return (
    <div className="mx-auto max-w-5xl">
      <SectionHeader
        as="h1"
        eyebrow="Mundo"
        title="Linha do tempo"
        className="mb-5"
        description={`A história pública anterior à campanha e o que ${real.state.protagonist.identity.firstName || 'o protagonista'} ficou sabendo desde então: ${sum.visible} registro(s), ${sum.campaign} desde o início, ${sum.mine} ação(ões) sua(s). Segredos e o futuro não aparecem.`}
      />
      <div className="ww-frame rounded-ww bg-surface p-3 sm:p-5">
        <Tabs
          label="Seções da linha do tempo"
          value={tab}
          onChange={setTab}
          items={[
            { id: 'linha', label: 'Acontecimentos', content: <WorldTimelineSection history={history} now={now} onCauses={(id) => { setSelected(id); setTab('causas'); }} /> },
            { id: 'mudancas', label: 'Mudanças', content: <ChangesSection history={history} now={now} /> },
            { id: 'causas', label: 'Causas', content: <CausesSection history={history} now={now} selected={selected} onSelect={setSelected} /> },
            { id: 'comparacao', label: 'Comparar com os livros', content: <ComparisonSection history={history} now={now} onOpenSettings={() => setTab('configuracao')} /> },
            { id: 'configuracao', label: 'Configuração', content: <HistorySettingsSection history={history} /> },
          ]}
        />
      </div>
    </div>
  );
}
