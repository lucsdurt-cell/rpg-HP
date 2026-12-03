import { Check, Clock } from 'lucide-react';
import { fmt, rankThresholdRows, type RankPanelView } from '@/engine/mechanics/presentation';
import { ProgressBar } from '@/components/ui/ProgressBar';

/** Rank consolidado, patamar numérico, próximo patamar e requisitos qualitativos. */
export function RankPanel({ rank }: { rank: RankPanelView }) {
  const req = rank.nextRequirements;
  return (
    <div className="grid gap-4 md:grid-cols-2">
      <section aria-labelledby="rank-now" className="min-w-0 rounded-ww border border-line bg-bg-secondary/40 p-4">
        <h3 id="rank-now" className="font-display text-sm uppercase tracking-[0.18em] text-accent">Rank atual</h3>
        <p className="mt-2 font-display text-3xl text-accent-strong">{rank.consolidated}</p>
        <p className="text-sm text-ink">{rank.meaning}</p>
        <p className="mt-2 text-sm text-ink">{rank.summary}</p>
        <dl className="mt-3 grid grid-cols-2 gap-2 text-sm">
          <div><dt className="text-xs text-ink-muted">Total de atributos</dt><dd className="tabular-nums">{fmt(rank.total)}</dd></div>
          <div><dt className="text-xs text-ink-muted">Patamar numérico</dt><dd>{rank.numeric} — {rank.numericMeaning}</dd></div>
          <div><dt className="text-xs text-ink-muted">Próximo patamar</dt><dd>{rank.next ?? '—'}</dd></div>
          <div><dt className="text-xs text-ink-muted">Pontos restantes</dt><dd className="tabular-nums">{rank.pointsRemaining === null ? '—' : fmt(rank.pointsRemaining)}</dd></div>
        </dl>
        {rank.intervalProgress !== null && (
          <div className="mt-3">
            <ProgressBar value={rank.intervalProgress * 100} max={100} label="Progresso numérico no intervalo atual" valueText={rank.thresholdText} />
            <p className="mt-1 text-xs text-ink-muted">Progresso numérico não garante promoção: ranks B e superiores exigem requisitos qualitativos.</p>
          </div>
        )}
        <p className="mt-3 text-xs text-ink-muted">Ranks pertencem ao sistema original deste RPG e medem desenvolvimento global, não poder de combate.</p>
      </section>
      <section aria-labelledby="rank-req" className="min-w-0 rounded-ww border border-line bg-bg-secondary/40 p-4">
        <h3 id="rank-req" className="font-display text-sm uppercase tracking-[0.18em] text-accent">Requisitos do próximo rank</h3>
        {!req ? (
          <p className="mt-2 text-sm text-ink-muted">Rank máximo.</p>
        ) : (
          <>
            <p className="mt-2 text-sm text-ink">Rank {req.rank}: {req.description}</p>
            {req.numericOnly ? null : (
              <ul className="mt-2 flex flex-col gap-2 text-sm">
                {req.paths.map((p) => (
                  <li key={p.id} className="rounded-ww border border-line p-2">
                    <p className="font-medium">{p.label} — {p.met ? 'cumprido' : 'pendente'}</p>
                    <ul className="mt-1">
                      {p.conditions.map((cnd) => (
                        <li key={cnd.label} className="flex items-start gap-1.5">
                          {cnd.met ? <Check aria-hidden className="mt-0.5 size-3.5 text-restore" /> : <Clock aria-hidden className="mt-0.5 size-3.5 text-ink-muted" />}
                          <span>{cnd.label} ({cnd.progress}) <span className="ww-sr-only">{cnd.met ? 'cumprido' : 'pendente'}</span></span>
                        </li>
                      ))}
                    </ul>
                  </li>
                ))}
              </ul>
            )}
            {!req.numericOnly && <p className="mt-2 text-xs text-ink-muted">Basta um caminho. Nenhuma conquista é inventada: evidências só vêm de sistemas validados.</p>}
          </>
        )}
        <h4 className="mt-4 text-xs uppercase tracking-wider text-ink-muted">Escala</h4>
        <ul className="grid grid-cols-3 gap-1 text-xs sm:grid-cols-5">
          {rankThresholdRows().map((r) => (
            <li key={r.id} className="rounded border border-line px-1.5 py-1" title={r.meaning}>
              <span className="font-semibold">{r.id}</span> {fmt(r.min)}
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
