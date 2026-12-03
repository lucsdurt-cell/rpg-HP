import { useState } from 'react';
import { CalendarDays } from 'lucide-react';
import { TimeEmptyState } from '@/components/time/TimeEmptyState';
import { SectionHeader } from '@/components/ui/SectionHeader';
import { Tabs } from '@/components/ui/Tabs';
import { useTimeSim } from '@/hooks/useTimeSim';
import { AcademicSection } from './sections/AcademicSection';
import { AppointmentsSection } from './sections/AppointmentsSection';
import { MonthSection, type MonthFocus } from './sections/MonthSection';
import { TodaySection } from './sections/TodaySection';
import { WeekSection } from './sections/WeekSection';
import { YearSection } from './sections/YearSection';

/** Módulo "Calendário e agenda": ano, mês, semana, plano do dia, compromissos, lembretes e calendário escolar (etapa 4). */
export function CalendarPage() {
  const { sim, running, isDemo } = useTimeSim();
  const [tab, setTab] = useState('month');
  /** Mês aberto pela visão anual; vale só até sair da aba "Mês". */
  const [monthFocus, setMonthFocus] = useState<MonthFocus | null>(null);
  const changeTab = (id: string) => {
    if (id !== 'month') setMonthFocus(null);
    setTab(id);
  };
  const openMonth = (focus: MonthFocus) => {
    setMonthFocus(focus);
    setTab('month');
  };
  if (!sim) return <TimeEmptyState isDemo={isDemo} title="Calendário indisponível" icon={<CalendarDays />} />;
  return (
    <div className="mx-auto max-w-6xl">
      <SectionHeader
        as="h1"
        eyebrow="Tempo e rotina"
        title="Calendário e agenda"
        description="Hoje mostra o plano real que o motor executa; dias futuros são previsões; dias passados mostram só os registros guardados."
        className="mb-5"
      />
      {running && <p role="status" className="mb-4 rounded-ww border border-accent/60 p-3 text-sm text-ink">Avanço do tempo em andamento: a agenda exibida é a do início do avanço e será atualizada ao final.</p>}
      <Tabs
        label="Seções do calendário"
        value={tab}
        onChange={changeTab}
        items={[
          { id: 'year', label: 'Ano', content: <YearSection sim={sim} onOpenMonth={openMonth} /> },
          { id: 'month', label: 'Mês', content: <MonthSection sim={sim} focus={monthFocus} /> },
          { id: 'week', label: 'Semana', content: <WeekSection sim={sim} /> },
          { id: 'today', label: 'Hoje e amanhã', content: <TodaySection sim={sim} /> },
          { id: 'appointments', label: 'Compromissos e lembretes', content: <AppointmentsSection sim={sim} /> },
          { id: 'academic', label: 'Calendário escolar', content: <AcademicSection sim={sim} /> },
        ]}
      />
    </div>
  );
}
