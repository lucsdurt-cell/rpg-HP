import { useMemo } from 'react';
import { ScrollText } from 'lucide-react';
import { Link, useLocation } from 'react-router-dom';
import { CharacterSheetView } from '@/components/character/CharacterSheetView';
import { EmptyState } from '@/components/feedback/EmptyState';
import { useGameOutlet } from '@/components/layout/GameOutletContext';
import { SectionHeader } from '@/components/ui/SectionHeader';
import { Tabs } from '@/components/ui/Tabs';
import { buttonClasses } from '@/components/ui/buttonStyles';
import { AttributePanel } from '@/components/mechanics/AttributePanel';
import { RankPanel } from '@/components/mechanics/RankPanel';
import { ConditionsPanel } from '@/components/mechanics/ConditionsPanel';
import { EvaluationsPanel } from '@/components/mechanics/EvaluationsPanel';
import { HistoryPanel } from '@/components/mechanics/HistoryPanel';
import { OverviewPanel } from '@/components/mechanics/OverviewPanel';
import { sheetFromCampaign } from '@/engine/creation/sheet';
import { engineCharacterFromCampaign } from '@/engine/mechanics/factory';
import { attributeRows, evaluationRows, historySeries, overview, rankPanel, recentEvents, vitalsView } from '@/engine/mechanics/presentation';
import { useCampaignStore } from '@/stores/campaignStore';
import { useSessionStore } from '@/stores/sessionStore';
import { useRouteTab } from '@/hooks/useRouteTab';

const SHEET_TABS = ['attributes', 'rank', 'conditions', 'progress', 'evaluations', 'history', 'identity'] as const;

/** Módulo "Ficha de personagem": painel funcional alimentado pelo motor (dados reais da campanha). */
export function CharacterSheetPage() {
  const { view } = useGameOutlet();
  const campaign = useCampaignStore((s) => s.campaign);
  const activeId = useSessionStore((s) => s.activeCampaignId);
  const real = !view.isDemo && campaign && campaign.id === activeId ? campaign : null;
  // Destino explícito por rota (§109): "Ficha de personagem" abre Identidade; "Atributos" abre Atributos.
  const { pathname } = useLocation();
  const [tab, setTab] = useRouteTab(SHEET_TABS, pathname.endsWith('/ficha') ? 'identity' : 'attributes');

  // Todos os modelos de exibição são derivados uma vez por versão do estado (sem cálculos em componentes).
  const data = useMemo(() => {
    if (!real) return null;
    const c = engineCharacterFromCampaign(real);
    return {
      sections: sheetFromCampaign(real),
      attributes: attributeRows(c),
      rank: rankPanel(c),
      vitals: vitalsView(c),
      overview: overview(c, { hideUnknownTalents: true }),
      evaluations: evaluationRows(c),
      history: historySeries(c),
      events: recentEvents(c),
      rankChanges: c.mechanics.history.rankChanges,
    };
  }, [real]);

  if (!data) {
    return (
      <EmptyState icon={<ScrollText />} title="Ficha indisponível"
        description={view.isDemo ? 'A demonstração não possui um protagonista real. Crie uma campanha para ver a ficha.' : 'Nenhuma campanha ativa.'}
        action={<Link to="/nova-campanha" className={buttonClasses('primary')}>Nova campanha</Link>} />
    );
  }
  return (
    <div className="mx-auto max-w-6xl">
      <SectionHeader as="h1" eyebrow="Ficha de personagem" title={view.topBar?.name ?? '—'} className="mb-5"
        description="Valores consolidados pelo motor de regras. Talentos ocultos só aparecem quando descobertos." />
      <Tabs
        label="Seções da ficha"
        value={tab}
        onChange={setTab}
        items={[
          { id: 'attributes', label: 'Atributos', content: <AttributePanel rows={data.attributes} /> },
          { id: 'rank', label: 'Rank', content: <RankPanel rank={data.rank} /> },
          { id: 'conditions', label: 'Condições', content: <ConditionsPanel vitals={data.vitals} /> },
          { id: 'progress', label: 'Progresso', content: <OverviewPanel data={data.overview} /> },
          { id: 'evaluations', label: 'Avaliações', content: <EvaluationsPanel rows={data.evaluations.rows} combat={data.evaluations.combat} /> },
          {
            id: 'history', label: 'Histórico',
            content: <HistoryPanel total={data.history.total} attributes={data.history.attributes} growth={data.history.growth} events={data.events} rankChanges={data.rankChanges} />,
          },
          { id: 'identity', label: 'Identidade', content: <CharacterSheetView sections={data.sections} /> },
        ]}
      />
    </div>
  );
}
