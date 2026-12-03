import type { ReactNode } from 'react';
import { FileText } from 'lucide-react';
import { EmptyState } from '@/components/feedback/EmptyState';
import { Badge, type BadgeTone } from '@/components/ui/Badge';
import { DataTable } from '@/components/ui/DataTable';
import { ProgressBar } from '@/components/ui/ProgressBar';
import { Select } from '@/components/ui/Select';
import { BreakdownTable } from '@/components/time/BreakdownTable';
import { REPORT_DETAIL_OPTIONS } from '@/engine/time/presentation/options';
import { GROUP_BY_LABEL, GROUP_BY_OPTIONS, type BreakdownView, type GroupBy } from '@/engine/time/presentation/periodReport';
import type { ReportListItem, ReportView } from '@/engine/time/presentation/reportView';
import type { Relevance } from '@/data/rules/timeRules';
import type { ReportDetail } from '@/services/validation/timeSchemas';

const RELEVANCE_TONE: Record<Relevance, BadgeTone> = { routine: 'neutral', informative: 'neutral', relevant: 'accent', important: 'warning', critical: 'danger' };
const LIST_LIMIT = 100;

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="mt-6">
      <h3 className="mb-2 font-display text-lg text-heading">{title}</h3>
      {children}
    </section>
  );
}

function EntryList({ title, items }: { title: string; items: ReadonlyArray<{ at: string; text: string }> }) {
  if (items.length === 0) return null;
  return (
    <details className="mt-3 rounded-ww border border-line p-3">
      <summary className="cursor-pointer text-sm font-medium text-ink">
        {title} ({items.length.toLocaleString('pt-BR')})
      </summary>
      <ul className="mt-2 flex flex-col gap-1 text-sm">
        {items.slice(0, LIST_LIMIT).map((e, i) => (
          <li key={`${e.at}-${i}`} className="text-ink"><span className="text-ink-muted">{e.at} — </span>{e.text}</li>
        ))}
      </ul>
      {items.length > LIST_LIMIT && <p className="mt-2 text-xs text-ink-muted">Mostrando {LIST_LIMIT} de {items.length.toLocaleString('pt-BR')}.</p>}
    </details>
  );
}

export interface ReportPanelProps {
  reports: readonly ReportListItem[];
  selectedId: string | null;
  onSelect: (id: string) => void;
  report: ReportView | null;
  breakdown: BreakdownView | null;
  /** Agrupamento padrão da política do avanço. */
  defaultGroupBy: GroupBy | null;
  onDetailChange: (detail: ReportDetail) => void;
  onGroupByChange: (groupBy: GroupBy) => void;
}

const plural = (n: number, one: string, many: string) => `${n.toLocaleString('pt-BR')} ${n === 1 ? one : many}`;

/** Relatório de um avanço: horas por área, ganhos por atributo com a origem de cada ganho, rotinas e acontecimentos. */
export function ReportPanel({ reports, selectedId, onSelect, report, breakdown, defaultGroupBy, onDetailChange, onGroupByChange }: ReportPanelProps) {
  if (!report) return <EmptyState icon={<FileText />} title="Nenhum relatório ainda" description="Cada avanço do tempo gera um relatório com o que aconteceu no período." />;
  const changed = report.attributes.filter((a) => a.deltaUnits !== 0 || a.contributions.length > 0);
  const unchanged = report.attributes.filter((a) => a.deltaUnits === 0 && a.contributions.length === 0);
  return (
    <div>
      <div className="grid grid-cols-1 gap-4 md:grid-cols-[minmax(0,1fr)_minmax(0,1.4fr)]">
        <Select label="Relatório" value={selectedId ?? report.id} options={reports.map((r) => ({ value: r.id, label: `${r.label} — ${r.status}` }))} onChange={onSelect} />
        <dl className="grid grid-cols-1 gap-x-6 gap-y-2 text-sm sm:grid-cols-2">
          <div><dt className="text-xs uppercase tracking-wider text-ink-muted">Período</dt><dd className="text-ink">{report.period}</dd></div>
          <div><dt className="text-xs uppercase tracking-wider text-ink-muted">Tempo vivido</dt><dd className="text-ink">{report.elapsed}</dd></div>
          <div><dt className="text-xs uppercase tracking-wider text-ink-muted">Situação</dt><dd className="text-ink">{report.statusLabel}</dd></div>
          <div>
            <dt className="text-xs uppercase tracking-wider text-ink-muted">Processamento</dt>
            <dd className="text-ink">
              {report.blocks.toLocaleString('pt-BR')} bloco(s){report.batchedWeeks > 0 && ` · ${report.batchedWeeks.toLocaleString('pt-BR')} semana(s) agrupada(s)`}
            </dd>
          </div>
          {report.requested && <div className="sm:col-span-2"><dd className="text-xs text-ink-muted">{report.requested}</dd></div>}
        </dl>
      </div>
      <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
        <Select<ReportDetail>
          label="Detalhe"
          value={report.detail}
          options={REPORT_DETAIL_OPTIONS}
          onChange={onDetailChange}
          description={`Escolhido no avanço: ${report.storedDetail === 'summary' ? 'resumido' : 'detalhado'}. Só muda a apresentação.`}
        />
        {breakdown && (
          <Select<GroupBy>
            label="Agrupar por"
            value={breakdown.groupBy}
            options={GROUP_BY_OPTIONS}
            onChange={onGroupByChange}
            description={`Padrão da política “${report.policyLabel}”${defaultGroupBy ? `: ${GROUP_BY_LABEL[defaultGroupBy].toLowerCase()}` : ''}. Nenhum resultado muda.`}
          />
        )}
      </div>
      {report.pendingDecisions > 0 && <p className="mt-3 text-sm text-warning">{report.pendingDecisions} decisão(ões) ficaram pendentes neste período.</p>}

      <Section title={`Tempo dedicado (${report.totalHours})`}>
        {report.hours.length === 0 ? (
          <p className="text-sm text-ink-muted">Nenhum tempo registrado.</p>
        ) : (
          <ul className="flex flex-col gap-2">
            {report.hours.map((h) => (
              <li key={h.id}>
                <ProgressBar value={Math.round(h.share * 1000)} max={1000} label={h.label} valueText={`${h.text} (${Math.round(h.share * 100)}%)`} size="sm" />
              </li>
            ))}
          </ul>
        )}
      </Section>

      <Section title="Atributos e origem dos ganhos">
        {changed.length === 0 ? (
          <p className="text-sm text-ink-muted">Nenhum atributo mudou neste período.</p>
        ) : (
          <ul className="flex flex-col gap-3">
            {changed.map((a) => (
              <li key={a.id} className="rounded-ww border border-line p-3">
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <span className="font-medium text-ink">{a.label}</span>
                  <span className="text-sm tabular-nums text-ink">
                    {a.start} → {a.end} <strong className={a.deltaUnits < 0 ? 'text-danger' : 'text-success'}>({a.delta})</strong>
                  </span>
                </div>
                {a.contributions.length > 0 && (
                  <ul className="mt-2 grid grid-cols-1 gap-x-6 gap-y-1 text-sm sm:grid-cols-2">
                    {a.contributions.map((c) => (
                      <li key={c.activityId} className="flex justify-between gap-3">
                        <span className={c.consolidation ? 'text-ink-muted' : 'text-ink'}>{c.label}</span>
                        <span className="tabular-nums text-ink">{c.value}</span>
                      </li>
                    ))}
                  </ul>
                )}
              </li>
            ))}
          </ul>
        )}
        {unchanged.length > 0 && <p className="mt-2 text-xs text-ink-muted">Sem variação: {unchanged.map((a) => a.label).join(', ')}.</p>}
        {report.hidden.contributions > 0 && (
          <p className="mt-2 text-xs text-ink-muted">Modo resumido: {plural(report.hidden.contributions, 'origem menor omitida', 'origens menores omitidas')} (veja no detalhado).</p>
        )}
        <p className="mt-2 text-xs text-ink-muted">“Consolidação” é o ganho fixado pelo sono e descanso a partir do que foi praticado — nunca cria conhecimento novo.</p>
      </Section>

      <Section title="Rotinas">
        <DataTable
          caption="Ocorrências das rotinas no período"
          rows={report.routines}
          rowKey={(r) => r.id}
          emptyTitle="Nenhuma rotina neste período"
          columns={[
            { key: 'name', header: 'Rotina', render: (r) => r.name },
            { key: 'planned', header: 'Planejadas', align: 'right', render: (r) => r.planned },
            { key: 'done', header: 'Realizadas', align: 'right', render: (r) => r.done },
            { key: 'missed', header: 'Perdidas', align: 'right', render: (r) => r.missed },
            { key: 'rescheduled', header: 'Reagendadas', align: 'right', render: (r) => r.rescheduled },
            { key: 'blocked', header: 'Bloqueadas', align: 'right', render: (r) => r.blocked },
            { key: 'hours', header: 'Horas', align: 'right', render: (r) => r.hours },
          ]}
        />
        {report.hidden.routines > 0 && <p className="mt-2 text-xs text-ink-muted">Modo resumido: mais {plural(report.hidden.routines, 'rotina', 'rotinas')} no detalhado.</p>}
      </Section>

      {breakdown && (
        <Section title={`Por ${GROUP_BY_LABEL[breakdown.groupBy].toLowerCase()}`}>
          <BreakdownTable key={`${report.id}-${breakdown.groupBy}`} view={breakdown} detailed={report.detail === 'detailed'} />
        </Section>
      )}

      {report.projects.length > 0 && (
        <Section title="Projetos">
          <DataTable
            caption="Projetos no período"
            rows={report.projects}
            rowKey={(r) => r.id}
            columns={[
              { key: 'name', header: 'Projeto', render: (r) => r.name },
              { key: 'hours', header: 'Horas', align: 'right', render: (r) => r.hours },
              { key: 'status', header: 'Estado', render: (r) => (r.before === r.after ? r.after : `${r.before} → ${r.after}`) },
            ]}
          />
        </Section>
      )}

      <Section title="Rank e condição">
        <dl className="grid grid-cols-1 gap-x-6 gap-y-2 text-sm sm:grid-cols-2 lg:grid-cols-4">
          <div>
            <dt className="text-xs uppercase tracking-wider text-ink-muted">Rank</dt>
            <dd className="text-ink">{report.rank.changed ? `${report.rank.before} → ${report.rank.after}` : `${report.rank.after} (sem mudança)`}</dd>
          </div>
          <div><dt className="text-xs uppercase tracking-wider text-ink-muted">Energia mágica</dt><dd className="tabular-nums text-ink">{report.vitals.energy}</dd></div>
          <div><dt className="text-xs uppercase tracking-wider text-ink-muted">Fadiga</dt><dd className="tabular-nums text-ink">{report.vitals.fatigue}</dd></div>
          <div><dt className="text-xs uppercase tracking-wider text-ink-muted">Conhecimento consolidado</dt><dd className="tabular-nums text-ink">{report.knowledgeConsolidated}</dd></div>
        </dl>
      </Section>

      <Section title="Acontecimentos e marcos">
        {report.events.length === 0 ? (
          <p className="text-sm text-ink-muted">Nenhum acontecimento visível no período.</p>
        ) : (
          <ul className="flex flex-col gap-1.5 text-sm">
            {report.events.slice(0, LIST_LIMIT).map((e, i) => (
              <li key={`${e.at}-${i}`} className="flex flex-wrap items-center gap-2">
                <span className="text-ink-muted">{e.at}</span>
                <Badge tone={RELEVANCE_TONE[e.relevance]}>{e.relevanceLabel}</Badge>
                <span className="min-w-0 text-ink">{e.text}</span>
              </li>
            ))}
          </ul>
        )}
        {report.events.length > LIST_LIMIT && <p className="mt-2 text-xs text-ink-muted">Mostrando {LIST_LIMIT} de {report.events.length.toLocaleString('pt-BR')}.</p>}
        {report.hidden.events > 0 && <p className="mt-2 text-xs text-ink-muted">Modo resumido: {plural(report.hidden.events, 'acontecimento de rotina ou informativo omitido', 'acontecimentos de rotina ou informativos omitidos')}.</p>}
        {report.hidden.missed + report.hidden.rescheduled + report.hidden.adaptations > 0 && (
          <p className="mt-2 text-sm text-ink">
            {plural(report.hidden.missed, 'atividade perdida', 'atividades perdidas')} · {plural(report.hidden.rescheduled, 'reagendada', 'reagendadas')} ·{' '}
            {plural(report.hidden.adaptations, 'adaptação automática', 'adaptações automáticas')} — listas completas no modo detalhado.
          </p>
        )}
        <EntryList title="Atividades perdidas" items={report.missed} />
        <EntryList title="Atividades reagendadas" items={report.rescheduled} />
        <EntryList title="Adaptações automáticas" items={report.adaptations} />
      </Section>
    </div>
  );
}
