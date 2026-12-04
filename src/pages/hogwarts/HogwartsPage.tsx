import { useMemo } from 'react';
import { Castle } from 'lucide-react';
import { Link } from 'react-router-dom';
import { EmptyState } from '@/components/feedback/EmptyState';
import { useGameOutlet } from '@/components/layout/GameOutletContext';
import { buttonClasses } from '@/components/ui/buttonStyles';
import { SectionHeader } from '@/components/ui/SectionHeader';
import { Tabs } from '@/components/ui/Tabs';
import { syncCampaignSchool } from '@/engine/school/context';
import { schoolView } from '@/engine/school/view';
import { useRouteTab } from '@/hooks/useRouteTab';
import { useCampaignStore } from '@/stores/campaignStore';
import { useSessionStore } from '@/stores/sessionStore';
import { AssessmentsSection } from './AssessmentsSection';
import { ClassmatesSection } from './ClassmatesSection';
import { ClubsSection } from './ClubsSection';
import { HousesSection } from './HousesSection';
import { LibrarySection } from './LibrarySection';
import { OverviewSection } from './OverviewSection';
import { ReportCardSection } from './ReportCardSection';
import { SchoolHistorySection } from './SchoolHistorySection';
import { SchoolSettingsSection } from './SchoolSettingsSection';
import { SubjectsSection } from './SubjectsSection';
import { TeachersSection } from './TeachersSection';
import { TimetableSection } from './TimetableSection';

const HOGWARTS_TABS = ['visao-geral', 'disciplinas', 'horarios', 'professores', 'turmas', 'avaliacoes', 'boletim', 'biblioteca', 'casas', 'clubes', 'historico', 'configuracao'] as const;

/**
 * Módulo "Hogwarts" (etapa 10): a escola como instituição viva — matrícula, disciplinas, horários,
 * professores, avaliações, boletim, biblioteca, casas, clubes e o histórico escolar. Olhar a página
 * nunca passa o tempo: a escola é calculada até o relógio atual, sem gravar.
 */
export function HogwartsPage() {
  const { view } = useGameOutlet();
  const campaign = useCampaignStore((s) => s.campaign);
  const activeId = useSessionStore((s) => s.activeCampaignId);
  const real = !view.isDemo && campaign && campaign.id === activeId ? campaign : null;
  const [tab, setTab] = useRouteTab(HOGWARTS_TABS, 'visao-geral');
  const v = useMemo(() => (real ? schoolView(syncCampaignSchool(real).campaign) : null), [real]);

  if (!real || !v) {
    return (
      <EmptyState
        icon={<Castle />}
        title="Hogwarts indisponível"
        description={
          view.isDemo
            ? 'A demonstração não tem vida escolar de campanha e nunca grava dados. Crie uma campanha para estudar em Hogwarts.'
            : 'Nenhuma campanha ativa. Crie ou carregue uma campanha para ver a vida escolar.'
        }
        action={<Link to="/nova-campanha" className={buttonClasses('primary')}>Nova campanha</Link>}
      />
    );
  }
  return (
    <div className="mx-auto max-w-5xl">
      <SectionHeader
        as="h1"
        eyebrow="Mundo"
        title="Hogwarts"
        className="mb-5"
        description={`${v.status.label}${v.status.year ? ` · ${v.status.year}º ano` : ''}${v.status.house ? ` · ${v.status.house}` : ''} · ${v.nowLabel}`}
      />
      <div className="ww-frame rounded-ww bg-surface p-3 sm:p-5">
        <Tabs
          label="Seções de Hogwarts"
          value={tab}
          onChange={setTab}
          items={[
            { id: 'visao-geral', label: 'Visão geral', content: <OverviewSection v={v} /> },
            { id: 'disciplinas', label: 'Disciplinas', content: <SubjectsSection v={v} /> },
            { id: 'horarios', label: 'Horários', content: <TimetableSection v={v} /> },
            { id: 'professores', label: 'Professores', content: <TeachersSection v={v} /> },
            { id: 'turmas', label: 'Turmas', content: <ClassmatesSection v={v} /> },
            { id: 'avaliacoes', label: 'Avaliações', content: <AssessmentsSection v={v} /> },
            { id: 'boletim', label: 'Boletim', content: <ReportCardSection v={v} /> },
            { id: 'biblioteca', label: 'Biblioteca', content: <LibrarySection v={v} /> },
            { id: 'casas', label: 'Casas', content: <HousesSection v={v} /> },
            { id: 'clubes', label: 'Clubes', content: <ClubsSection v={v} /> },
            { id: 'historico', label: 'Histórico', content: <SchoolHistorySection v={v} /> },
            { id: 'configuracao', label: 'Configuração', content: <SchoolSettingsSection v={v} /> },
          ]}
        />
      </div>
    </div>
  );
}
