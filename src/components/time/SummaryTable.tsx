import { DataTable } from '@/components/ui/DataTable';
import type { SummaryRowView } from '@/engine/time/presentation/reportView';

/** Resumos agregados (dia → mês → ano) que mantêm o histórico leve em campanhas longas. */
export function SummaryTable({ rows }: { rows: readonly SummaryRowView[] }) {
  return (
    <DataTable
      caption="Resumos do período vivido (mais recentes primeiro)"
      rows={rows}
      rowKey={(r) => r.id}
      emptyTitle="Nenhum resumo ainda"
      emptyDescription="Os resumos aparecem à medida que os dias passam."
      columns={[
        { key: 'scale', header: 'Escala', render: (r) => r.scaleLabel },
        { key: 'period', header: 'Período', render: (r) => r.period },
        { key: 'hours', header: 'Principais áreas', render: (r) => (r.hours.length ? r.hours.map((h) => `${h.label} ${h.text}`).join(' · ') : '—') },
        { key: 'gains', header: 'Ganhos (pontos)', align: 'right', render: (r) => r.gains },
        { key: 'events', header: 'Acontecimentos', align: 'right', render: (r) => r.events },
        { key: 'exceptions', header: 'Exceções', render: (r) => (r.exceptions.length ? r.exceptions.join('; ') : '—') },
      ]}
    />
  );
}
