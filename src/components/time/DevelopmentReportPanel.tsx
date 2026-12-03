import { DateField } from '@/components/forms/DateField';
import { DataTable } from '@/components/ui/DataTable';
import { ProgressBar } from '@/components/ui/ProgressBar';
import { Select } from '@/components/ui/Select';
import type { WorldDate } from '@/engine/time/calendar';
import { PERIOD_KIND_OPTIONS, type DevelopmentReportView, type PeriodKind } from '@/engine/time/presentation/periodReport';

export interface DevelopmentReportPanelProps {
  kind: PeriodKind;
  anchor: WorldDate;
  until: WorldDate;
  onKindChange: (kind: PeriodKind) => void;
  onAnchorChange: (d: WorldDate) => void;
  onUntilChange: (d: WorldDate) => void;
  report: DevelopmentReportView;
}

function Block({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="mt-5">
      <h3 className="mb-2 font-display text-lg text-heading">{title}</h3>
      {children}
    </section>
  );
}

/** Relatório de desenvolvimento de um período (dia a década): só valores observados no histórico. */
export function DevelopmentReportPanel({ kind, anchor, until, onKindChange, onAnchorChange, onUntilChange, report }: DevelopmentReportPanelProps) {
  return (
    <div>
      <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
        <Select<PeriodKind> label="Período" value={kind} options={PERIOD_KIND_OPTIONS} onChange={onKindChange} />
        <DateField legend={kind === 'custom' ? 'De' : 'Data de referência'} value={anchor} onChange={(d) => onAnchorChange(d)} />
        {kind === 'custom' && <DateField legend="Até (inclusive)" value={until} onChange={(d) => onUntilChange(d)} />}
      </div>

      <h2 className="mt-5 font-display text-xl text-heading">{report.title}</h2>
      <p className="text-sm text-ink-secondary">
        {report.covered ? `Histórico usado: ${report.covered}; resolução: ${report.resolution}.` : 'Nenhum resumo do histórico dentro deste período.'}
      </p>
      {report.notes.map((n) => (
        <p key={n} className="mt-1 text-xs text-ink-muted">{n}</p>
      ))}

      {report.attributes && (
        <Block title="Atributos (amostras registradas)">
          <dl className="grid grid-cols-1 gap-x-6 gap-y-2 text-sm sm:grid-cols-3">
            <div><dt className="text-xs uppercase tracking-wider text-ink-muted">Soma inicial ({report.attributes.startAt})</dt><dd className="tabular-nums text-ink">{report.attributes.start}</dd></div>
            <div><dt className="text-xs uppercase tracking-wider text-ink-muted">Soma final ({report.attributes.endAt})</dt><dd className="tabular-nums text-ink">{report.attributes.end}</dd></div>
            <div><dt className="text-xs uppercase tracking-wider text-ink-muted">Crescimento</dt><dd className="tabular-nums text-ink">{report.attributes.growth} ({report.attributes.relative})</dd></div>
          </dl>
          <DataTable
            className="mt-3"
            caption="Atributos no início e no fim do período (pontos)"
            rows={report.attributes.rows}
            rowKey={(r) => r.id}
            columns={[
              { key: 'label', header: 'Atributo', render: (r) => r.label },
              { key: 'start', header: 'Inicial', align: 'right', render: (r) => r.start },
              { key: 'end', header: 'Final', align: 'right', render: (r) => r.end },
              { key: 'growth', header: 'Crescimento', align: 'right', render: (r) => r.growth },
              { key: 'relative', header: 'Relativo', align: 'right', render: (r) => r.relative },
            ]}
          />
          <p className="mt-2 text-xs text-ink-muted">A origem de cada ganho por atividade fica nos relatórios de cada avanço; aqui não se atribui causa sem registro.</p>
        </Block>
      )}

      {report.hasData && (
        <>
          <Block title={`Distribuição do tempo registrado (${report.totalHours})`}>
            <ul className="grid grid-cols-1 gap-x-6 gap-y-2 text-sm sm:grid-cols-2 lg:grid-cols-3">
              {report.hours.map((h) => (
                <li key={h.id} className="min-w-0">
                  <ProgressBar value={h.permille} max={1000} label={h.label} valueText={`${h.text} (${h.share})`} size="sm" />
                </li>
              ))}
            </ul>
          </Block>
          <Block title={`Ganhos registrados (${report.totalGain} pontos)`}>
            {report.gains.length === 0 ? (
              <p className="text-sm text-ink-muted">Nenhum ganho registrado nos resumos do período.</p>
            ) : (
              <ul className="grid grid-cols-1 gap-x-6 gap-y-1 text-sm sm:grid-cols-2 lg:grid-cols-3">
                {report.gains.map((g) => (
                  <li key={g.id} className="flex justify-between gap-3">
                    <span className="text-ink">{g.label}</span>
                    <span className="tabular-nums text-ink">{g.value}</span>
                  </li>
                ))}
              </ul>
            )}
          </Block>
          <Block title="Rotinas">
            <DataTable
              caption="Cumprimento das rotinas no período"
              rows={report.routines}
              rowKey={(r) => r.id}
              emptyTitle="Nenhuma rotina registrada no período"
              columns={[
                { key: 'name', header: 'Rotina', render: (r) => r.name },
                { key: 'done', header: 'Realizadas', align: 'right', render: (r) => r.done },
                { key: 'missed', header: 'Perdidas', align: 'right', render: (r) => r.missed },
                { key: 'rescheduled', header: 'Adiadas', align: 'right', render: (r) => r.rescheduled },
                { key: 'rate', header: 'Cumprimento', align: 'right', render: (r) => r.rate },
                { key: 'hours', header: 'Horas', align: 'right', render: (r) => r.hours },
              ]}
            />
            <p className="mt-2 text-xs text-ink-muted">Cumprimento = realizadas ÷ (realizadas + perdidas). Uma ocorrência adiada e depois realizada conta uma única vez.</p>
            {report.routines.some((r) => !r.basic && r.ratePermille !== null) && (
              <ul className="mt-3 grid grid-cols-1 gap-x-6 gap-y-2 text-sm sm:grid-cols-2" aria-label="Cumprimento por rotina (sem necessidades básicas)">
                {report.routines.filter((r) => !r.basic && r.ratePermille !== null).map((r) => (
                  <li key={r.id} className="min-w-0">
                    <ProgressBar value={r.ratePermille ?? 0} max={1000} label={r.name} valueText={`${r.rate} (${r.done} de ${r.done + r.missed})`} size="sm" tone="health" />
                  </li>
                ))}
              </ul>
            )}
          </Block>
          <p className="mt-4 text-sm text-ink">
            Acontecimentos registrados: {report.events.toLocaleString('pt-BR')}
            {report.exceptions.length > 0 && <span className="text-ink-secondary"> · Exceções: {report.exceptions.slice(0, 5).join('; ')}</span>}
          </p>
        </>
      )}
    </div>
  );
}
