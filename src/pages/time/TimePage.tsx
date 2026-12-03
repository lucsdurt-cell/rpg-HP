import { useState } from 'react';
import { Hourglass } from 'lucide-react';
import { TimeEmptyState } from '@/components/time/TimeEmptyState';
import { SectionHeader } from '@/components/ui/SectionHeader';
import { Tabs } from '@/components/ui/Tabs';
import { useTimeSim } from '@/hooks/useTimeSim';
import { useRouteTab } from '@/hooks/useRouteTab';
import { AdvanceSection } from './sections/AdvanceSection';
import { AutomationSection } from './sections/AutomationSection';
import { HistorySection } from './sections/HistorySection';
import { ReportSection } from './sections/ReportSection';

/** Módulo "Passagem do tempo": avanços, relatórios, histórico pessoal e automação (etapa 4). */
export function TimePage() {
  const { sim, live, running, isDemo } = useTimeSim();
  const [tab, setTab] = useRouteTab(['advance', 'report', 'history', 'automation'] as const, 'advance');
  const [reportId, setReportId] = useState<string | null>(null);
  if (!sim || !live) return <TimeEmptyState isDemo={isDemo} title="Passagem do tempo indisponível" icon={<Hourglass />} />;
  return (
    <div className="mx-auto max-w-6xl">
      <SectionHeader
        as="h1"
        eyebrow="Tempo e rotina"
        title="Passagem do tempo"
        description="O relógio do mundo só anda por aqui (ou por ações que consomem tempo). Rotinas, necessidades, compromissos e acontecimentos são processados pelo motor, com a mesma mecânica em qualquer velocidade."
        className="mb-5"
      />
      <Tabs
        label="Seções da passagem do tempo"
        value={tab}
        onChange={setTab}
        items={[
          {
            id: 'advance', label: 'Avançar',
            content: <AdvanceSection sim={sim} live={live} running={running} onOpenReport={(id) => { setReportId(id); setTab('report'); }} />,
          },
          { id: 'report', label: 'Relatório', content: <ReportSection sim={sim} selectedId={reportId} onSelect={setReportId} /> },
          { id: 'history', label: 'Histórico', content: <HistorySection sim={sim} /> },
          { id: 'automation', label: 'Automação', content: <AutomationSection sim={sim} /> },
        ]}
      />
    </div>
  );
}
