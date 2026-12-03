import { useMemo, useState } from 'react';
import { LineChart } from '@/components/mechanics/LineChart';
import { DevelopmentReportPanel } from '@/components/time/DevelopmentReportPanel';
import { SummaryTable } from '@/components/time/SummaryTable';
import { TimelineList } from '@/components/time/TimelineList';
import { Select } from '@/components/ui/Select';
import { Tabs } from '@/components/ui/Tabs';
import type { TimeSim } from '@/engine/time/advance';
import { dateOf, type WorldDate } from '@/engine/time/calendar';
import { developmentReportFor, type PeriodKind } from '@/engine/time/presentation/periodReport';
import { chartSeriesOptions, historyChart, summaryRows, timelineView, type TimelineFilter } from '@/engine/time/presentation/reportView';
import { useSettingsStore } from '@/stores/settingsStore';

const VALUE_FORMAT = {
  points: (v: number) => Math.round(v).toLocaleString('pt-BR'),
  hours: (v: number) => `${v.toLocaleString('pt-BR', { maximumFractionDigits: 1 })} h`,
  percent: (v: number) => `${Math.round(v).toLocaleString('pt-BR')}%`,
} as const;

/**
 * Aba "Histórico": linha do tempo pessoal, resumos agregados, relatório por período e gráficos
 * leves (atributos, horas por categoria e cumprimento das rotinas) a partir dos registros reais.
 */
export function HistorySection({ sim }: { sim: TimeSim }) {
  const economy = useSettingsStore((s) => s.preferences.economyMode);
  const [view, setView] = useState('timeline');
  const [filter, setFilter] = useState<TimelineFilter>({ category: 'all', milestonesOnly: false });
  const [attribute, setAttribute] = useState<string>('total');
  const [period, setPeriod] = useState<{ kind: PeriodKind; anchor: WorldDate; until: WorldDate }>(() => {
    const today = dateOf(sim.time.clock.now);
    return { kind: 'month', anchor: today, until: today };
  });
  const development = useMemo(
    () => (view === 'period' ? developmentReportFor(sim, period.kind, period.anchor, period.until) : null),
    [sim, view, period],
  );
  const timeline = useMemo(() => timelineView(sim.time, filter, economy ? 60 : 120), [sim, filter, economy]);
  const summaries = useMemo(() => summaryRows(sim.time, economy ? 30 : 60), [sim, economy]);
  // Modo econômico: menos pontos no gráfico (as séries já chegam agregadas e compactas).
  const chartOptions = useMemo(() => (view === 'chart' ? chartSeriesOptions(sim.time) : []), [sim, view]);
  const chart = useMemo(() => (view === 'chart' ? historyChart(sim.time, attribute, economy ? 60 : 240) : null), [sim, attribute, economy, view]);

  return (
    <Tabs
      label="Visões do histórico"
      value={view}
      onChange={setView}
      items={[
        {
          id: 'timeline', label: 'Linha do tempo',
          content: <TimelineList rows={timeline.rows} total={timeline.total} shown={timeline.shown} categories={timeline.categories} filter={filter} onFilterChange={setFilter} />,
        },
        { id: 'summaries', label: 'Resumos', content: <SummaryTable rows={summaries} /> },
        {
          id: 'period', label: 'Relatório por período',
          content: development && (
            <DevelopmentReportPanel
              kind={period.kind}
              anchor={period.anchor}
              until={period.until}
              onKindChange={(kind) => setPeriod({ ...period, kind })}
              onAnchorChange={(anchor) => setPeriod({ ...period, anchor })}
              onUntilChange={(until) => setPeriod({ ...period, until })}
              report={development}
            />
          ),
        },
        {
          id: 'chart', label: 'Evolução',
          content: chart && (
            <div className="flex flex-col gap-3">
              <Select label="Série" value={attribute} options={chartOptions} onChange={setAttribute} className="max-w-md" />
              <LineChart points={chart.points} title={chart.title} yLabel={chart.yLabel} format={VALUE_FORMAT[chart.unit]} />
              <p className="text-xs text-ink-muted">
                {chart.unit === 'points' ? 'Série mensal registrada pelo motor' : 'Um ponto por resumo do histórico'} ({chart.total.toLocaleString('pt-BR')} ponto(s){chart.sampled < chart.total ? `; exibindo ${chart.sampled.toLocaleString('pt-BR')}` : ''}).
              </p>
            </div>
          ),
        },
      ]}
    />
  );
}
