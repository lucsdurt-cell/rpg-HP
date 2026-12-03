import { useState } from 'react';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { DataTable } from '@/components/ui/DataTable';
import { GROUP_BY_LABEL, type BreakdownRowView, type BreakdownView } from '@/engine/time/presentation/periodReport';

const PAGE = 30;

/** Quebra de um relatório por dia/semana/mês/ano (paginada; períodos longos nunca renderizam de uma vez). */
export function BreakdownTable({ view, detailed }: { view: BreakdownView; detailed: boolean }) {
  const [shown, setShown] = useState(PAGE);
  const rows = view.rows.slice(0, shown);
  const columns = [
    {
      key: 'period', header: GROUP_BY_LABEL[view.groupBy],
      render: (r: BreakdownRowView) => (
        <span className="flex flex-wrap items-center gap-1.5">
          <span>{r.period}</span>
          {r.coarser && <Badge tone="neutral">resolução do histórico</Badge>}
          {r.partial && <Badge tone="neutral">parcial</Badge>}
        </span>
      ),
    },
    { key: 'study', header: 'Estudo', align: 'right' as const, render: (r: BreakdownRowView) => r.study },
    { key: 'training', header: 'Treino', align: 'right' as const, render: (r: BreakdownRowView) => r.training },
    { key: 'research', header: 'Pesquisa', align: 'right' as const, render: (r: BreakdownRowView) => r.research },
    { key: 'rest', header: 'Descanso e sono', align: 'right' as const, render: (r: BreakdownRowView) => r.rest },
    { key: 'gains', header: 'Ganhos (pontos)', align: 'right' as const, render: (r: BreakdownRowView) => r.gains },
    ...(detailed
      ? [
          { key: 'done', header: 'Rotinas realizadas', align: 'right' as const, render: (r: BreakdownRowView) => r.done },
          { key: 'missed', header: 'Perdidas', align: 'right' as const, render: (r: BreakdownRowView) => r.missed },
          { key: 'events', header: 'Acontecimentos', align: 'right' as const, render: (r: BreakdownRowView) => r.events },
          { key: 'exceptions', header: 'Exceções', render: (r: BreakdownRowView) => (r.exceptions.length ? r.exceptions.join('; ') : '—') },
        ]
      : []),
  ];
  return (
    <div className="flex flex-col gap-2">
      <DataTable
        caption={`Período do relatório agrupado por ${GROUP_BY_LABEL[view.groupBy].toLowerCase()}`}
        rows={rows}
        rowKey={(r) => r.id}
        emptyTitle="Sem resumos neste período"
        emptyDescription="Os resumos são gravados quando cada dia termina."
        columns={columns}
      />
      {view.rows.length > shown && (
        <div className="flex flex-wrap items-center gap-3">
          <Button variant="secondary" size="sm" onClick={() => setShown((n) => n + PAGE)}>
            Mostrar mais {Math.min(PAGE, view.rows.length - shown).toLocaleString('pt-BR')}
          </Button>
          <span className="text-xs text-ink-muted">
            Mostrando {shown.toLocaleString('pt-BR')} de {view.rows.length.toLocaleString('pt-BR')} linhas.
          </span>
        </div>
      )}
      {view.notes.map((n) => (
        <p key={n} className="text-xs text-ink-muted">{n}</p>
      ))}
    </div>
  );
}
