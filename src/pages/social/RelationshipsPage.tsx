import { useMemo, useState } from 'react';
import { HeartHandshake } from 'lucide-react';
import { Link } from 'react-router-dom';
import { EmptyState } from '@/components/feedback/EmptyState';
import { useGameOutlet } from '@/components/layout/GameOutletContext';
import { buttonClasses } from '@/components/ui/buttonStyles';
import { SectionHeader } from '@/components/ui/SectionHeader';
import { Tabs } from '@/components/ui/Tabs';
import { protagonistContext, syncCampaignSocial } from '@/engine/npc/context';
import { useRouteTab } from '@/hooks/useRouteTab';
import { useCampaignStore } from '@/stores/campaignStore';
import { useSessionStore } from '@/stores/sessionStore';
import { GroupsSection } from './GroupsSection';
import { PeopleSection } from './PeopleSection';
import { PromisesSection } from './PromisesSection';
import { SocialDiarySection } from './SocialDiarySection';
import { SocialSettingsSection } from './SocialSettingsSection';

const SOCIAL_TABS = ['pessoas', 'grupos', 'promessas', 'diario', 'configuracao'] as const;

/**
 * Módulo "Relacionamentos" (etapa 9): as pessoas que o protagonista conhece, como cada uma o vê
 * (categorias e faixas, nunca números ocultos por padrão), grupos, promessas e o diário social.
 * Olhar esta página nunca passa o tempo: a vida social é calculada até o relógio atual, sem gravar.
 */
export function RelationshipsPage() {
  const { view } = useGameOutlet();
  const campaign = useCampaignStore((s) => s.campaign);
  const activeId = useSessionStore((s) => s.activeCampaignId);
  const real = !view.isDemo && campaign && campaign.id === activeId ? campaign : null;
  const [tab, setTab] = useRouteTab(SOCIAL_TABS, 'pessoas');
  const [selected, setSelected] = useState<string | null>(null);
  const synced = useMemo(() => (real ? syncCampaignSocial(real).campaign : null), [real]);
  const social = synced?.state.social ?? null;

  if (!real || !synced || !social) {
    return (
      <EmptyState
        icon={<HeartHandshake />}
        title="Relacionamentos indisponíveis"
        description={
          view.isDemo
            ? 'A demonstração não tem vida social de campanha e nunca grava dados. Crie uma campanha para conhecer pessoas.'
            : 'Nenhuma campanha ativa. Crie ou carregue uma campanha para ver seus relacionamentos.'
        }
        action={<Link to="/nova-campanha" className={buttonClasses('primary')}>Nova campanha</Link>}
      />
    );
  }
  const self = protagonistContext(synced);
  const now = synced.state.time.clock.now;
  return (
    <div className="mx-auto max-w-5xl">
      <SectionHeader
        as="h1"
        eyebrow="Vida social"
        title="Relacionamentos"
        className="mb-5"
        description="As pessoas do mundo vivem por conta própria: estudam, fazem amigos, brigam e mudam. Aqui aparece o que você percebe delas. Números de personalidade são estimativas do sistema."
      />
      <div className="ww-frame rounded-ww bg-surface p-3 sm:p-5">
        <Tabs
          label="Seções dos relacionamentos"
          value={tab}
          onChange={setTab}
          items={[
            { id: 'pessoas', label: 'Pessoas', content: <PeopleSection campaign={synced} social={social} self={self} now={now} selected={selected} onSelect={setSelected} /> },
            { id: 'grupos', label: 'Grupos', content: <GroupsSection social={social} self={self} now={now} /> },
            { id: 'promessas', label: 'Promessas', content: <PromisesSection social={social} self={self} now={now} /> },
            { id: 'diario', label: 'Diário social', content: <SocialDiarySection social={social} /> },
            { id: 'configuracao', label: 'Configuração', content: <SocialSettingsSection social={social} now={now} /> },
          ]}
        />
      </div>
    </div>
  );
}
