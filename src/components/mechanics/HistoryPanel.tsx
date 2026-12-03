import { useState } from 'react';
import { fmt, type HistorySeries } from '@/engine/mechanics/presentation';
import { Select } from '@/components/ui/Select';
import { LineChart } from './LineChart';

interface Props {
  total: HistorySeries;
  attributes: readonly HistorySeries[];
  growth: ReadonlyArray<{ id: string; label: string; initial: number; current: number; growth: number }>;
  events: ReadonlyArray<{ id: string; label: string; reason: string; count: number; date: string | null }>;
  rankChanges: ReadonlyArray<{ seq: number; from: string; to: string; kind: string }>;
}

/** Histórico de evolução: só dados registrados desde a criação (nada é inventado). */
export function HistoryPanel({ total, attributes, growth, events, rankChanges }: Props) {
  const [view, setView] = useState('total');
  const [period, setPeriod] = useState('all');
  const series = view === 'total' ? total : attributes.find((a) => a.id === view);
  const pts = series?.points ?? [];
  const sliced = period === 'all' ? pts : pts.slice(-Number(period));
  const onlyInitial = total.points.length <= 1;
  return (
    <div className="flex flex-col gap-4">
      {onlyInitial && (
        <p className="rounded-ww border border-line bg-bg-secondary/40 p-3 text-sm text-ink">
          {events.length === 0
            ? 'Campanha recém-criada: apenas os valores iniciais existem. A evolução aparece aqui conforme o tempo passa e o personagem estuda e treina (Tempo e rotina → Passagem do tempo e Rotinas).'
            : 'Nenhum ponto inteiro mudou ainda. O progresso fracionário aparece no detalhe de cada atributo.'}
        </p>
      )}
      <div className="grid gap-3 sm:grid-cols-2">
        <Select
          label="Mostrar"
          value={view}
          onChange={setView}
          options={[{ value: 'total', label: 'Total geral' }, { value: 'all', label: 'Todos os atributos (tabela)' }, ...attributes.map((a) => ({ value: a.id, label: a.label }))]}
        />
        <Select
          label="Período"
          value={period}
          onChange={setPeriod}
          options={[{ value: 'all', label: 'Todo o histórico disponível' }, { value: '20', label: 'Últimos 20 registros' }, { value: '5', label: 'Últimos 5 registros' }]}
        />
      </div>
      {view === 'all' ? (
        <div className="overflow-x-auto">
          <table className="w-full text-ink min-w-[28rem] text-left text-sm">
            <caption className="ww-sr-only">Crescimento por atributo</caption>
            <thead className="text-xs uppercase tracking-wider text-ink-muted">
              <tr><th className="py-2 pr-3">Atributo</th><th className="py-2 pr-3">Inicial</th><th className="py-2 pr-3">Atual</th><th className="py-2">Crescimento</th></tr>
            </thead>
            <tbody>
              {growth.map((g) => (
                <tr key={g.id} className="border-t border-line">
                  <th scope="row" className="py-1.5 pr-3 font-medium">{g.label}</th>
                  <td className="py-1.5 pr-3 tabular-nums">{fmt(g.initial)}</td>
                  <td className="py-1.5 pr-3 tabular-nums">{fmt(g.current)}</td>
                  <td className="py-1.5 tabular-nums">{g.growth > 0 ? `+${fmt(g.growth)}` : fmt(g.growth)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <LineChart points={sliced} title={`Evolução — ${series?.label ?? ''}`} yLabel="Valores consolidados registrados após cada operação que alterou pontos inteiros." />
      )}
      <div className="grid gap-4 md:grid-cols-2">
        <section aria-labelledby="hist-rank" className="min-w-0">
          <h3 id="hist-rank" className="text-xs uppercase tracking-wider text-ink-muted">Mudanças de rank</h3>
          {rankChanges.length === 0 ? <p className="text-sm text-ink-muted">Nenhuma.</p> : (
            <ul className="text-sm">{rankChanges.map((r) => <li key={`${r.seq}-${r.kind}`}>{r.kind === 'numeric' ? 'Patamar' : 'Rank consolidado'}: {r.from} → {r.to}</li>)}</ul>
          )}
        </section>
        <section aria-labelledby="hist-events" className="min-w-0">
          <h3 id="hist-events" className="text-xs uppercase tracking-wider text-ink-muted">Atividades e eventos recentes</h3>
          {events.length === 0 ? <p className="text-sm text-ink-muted">Nenhum evento registrado.</p> : (
            <ul className="text-sm">
              {events.map((e) => <li key={e.id}>{e.label}{e.count > 1 ? ` (×${e.count})` : ''}: {e.reason}</li>)}
            </ul>
          )}
        </section>
      </div>
    </div>
  );
}
