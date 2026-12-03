import { useMemo, useState } from 'react';
import { ReportPanel } from '@/components/time/ReportPanel';
import type { TimeSim } from '@/engine/time/advance';
import { defaultGroupBy, reportBreakdown, type GroupBy } from '@/engine/time/presentation/periodReport';
import { reportList, reportView } from '@/engine/time/presentation/reportView';
import type { ReportDetail } from '@/services/validation/timeSchemas';

/** Aba "Relatório": relatórios dos avanços (os 30 mais recentes ficam guardados), com detalhe e agrupamento ajustáveis. */
export function ReportSection({ sim, selectedId, onSelect }: { sim: TimeSim; selectedId: string | null; onSelect: (id: string) => void }) {
  const reports = useMemo(() => reportList(sim.time), [sim]);
  const valid = selectedId && reports.some((r) => r.id === selectedId) ? selectedId : null;
  // Escolhas de apresentação por relatório (null = padrão gravado no avanço / da política).
  const [view, setView] = useState<{ id: string | null; detail: ReportDetail | null; groupBy: GroupBy | null }>({ id: null, detail: null, groupBy: null });
  const stored = useMemo(() => (valid ? sim.time.reports.find((r) => r.id === valid) : sim.time.reports.at(-1)) ?? null, [sim, valid]);
  const own = view.id === (stored?.id ?? null) ? view : { id: stored?.id ?? null, detail: null, groupBy: null };
  const report = useMemo(() => reportView({ time: sim.time }, stored?.id, own.detail ?? undefined), [sim, stored, own.detail]);
  const groupDefault = stored ? defaultGroupBy(stored.policy) : null;
  const groupBy = own.groupBy ?? groupDefault;
  const breakdown = useMemo(() => (stored && groupBy ? reportBreakdown(sim.time, stored, groupBy) : null), [sim, stored, groupBy]);
  return (
    <ReportPanel
      reports={reports}
      selectedId={valid ?? report?.id ?? null}
      onSelect={onSelect}
      report={report}
      breakdown={breakdown}
      defaultGroupBy={groupDefault}
      onDetailChange={(detail) => setView({ ...own, detail })}
      onGroupByChange={(g) => setView({ ...own, groupBy: g })}
    />
  );
}
