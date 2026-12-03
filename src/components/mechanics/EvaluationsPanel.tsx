import { fmt, type EvaluationRow } from '@/engine/mechanics/presentation';
import type { CombatReadiness } from '@/engine/mechanics/evaluation';

/** Avaliações especializadas: indicadores derivados, não atributos treináveis. */
export function EvaluationsPanel({ rows, combat }: { rows: readonly EvaluationRow[]; combat: CombatReadiness }) {
  return (
    <div className="flex flex-col gap-4">
      <section aria-labelledby="ev-combat" className="rounded-ww border border-line bg-bg-secondary/40 p-4">
        <h3 id="ev-combat" className="font-display text-sm uppercase tracking-[0.18em] text-accent">Combate (avaliação preliminar)</h3>
        <dl className="mt-2 grid grid-cols-2 gap-2 text-sm sm:grid-cols-3">
          <div><dt className="text-xs text-ink-muted">Capacidade intrínseca</dt><dd className="tabular-nums">{fmt(combat.intrinsic)}</dd></div>
          <div><dt className="text-xs text-ink-muted">Prontidão atual</dt><dd className="tabular-nums">{fmt(combat.readiness)}</dd></div>
          <div><dt className="text-xs text-ink-muted">Condição atual</dt><dd className="tabular-nums">× {fmt(combat.conditionFactor, 2)}</dd></div>
        </dl>
        {combat.notes.length > 0 && <p className="mt-2 text-sm text-ink-muted">{combat.notes.join(' ')}</p>}
        <p className="mt-2 text-xs text-ink-muted">Índice comparativo. Não determina vencedores: combates dependerão de técnicas, estratégia e circunstâncias (etapa 12).</p>
      </section>
      <div className="overflow-x-auto">
        <table className="w-full text-ink min-w-[32rem] text-left text-sm">
          <caption className="ww-sr-only">Avaliações especializadas</caption>
          <thead className="text-xs uppercase tracking-wider text-ink-muted">
            <tr><th className="py-2 pr-3">Avaliação</th><th className="py-2 pr-3">Índice</th><th className="py-2 pr-3">Confiança</th><th className="py-2">Dados ausentes</th></tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.id} className="border-t border-line align-top">
                <th scope="row" className="py-2 pr-3 font-medium text-ink">{r.label}<span className="block text-xs font-normal text-ink-muted">{r.description}</span></th>
                <td className="py-2 pr-3 tabular-nums">{fmt(r.value)}</td>
                <td className="py-2 pr-3">{r.confidence}</td>
                <td className="py-2 text-ink-muted">{r.missing.length ? r.missing.join(', ') : '—'}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="text-xs text-ink-muted">Escala comparável à dos atributos (≈100 = adulto comum). Fórmulas em docs/BALANCING.md.</p>
    </div>
  );
}
