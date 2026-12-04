import type { SchoolView } from '@/engine/school/view';

/** Boletins por ano, qualificações (N.O.M./N.I.E.M.) e relatórios escolares. */
export function ReportCardSection({ v }: { v: SchoolView }) {
  return (
    <div className="flex flex-col gap-6">
      {v.reportCard.length === 0 && <p className="text-sm text-ink-secondary">Nenhum ano letivo registrado.</p>}
      {v.reportCard.map((y) => (
        <section key={y.startYear} aria-label={`${y.year}º ano`} className="rounded-ww border border-line p-3 text-sm">
          <h3 className="font-display text-heading">{y.year}º ano ({y.startYear}–{y.startYear + 1})</h3>
          <p className="text-ink-secondary">{y.status} · {y.outcome}</p>
          {y.finals.length > 0 ? (
            <ul className="mt-2 grid grid-cols-1 gap-1 sm:grid-cols-2">
              {y.finals.map((f) => <li key={f.subject} className="flex justify-between border-b border-line py-1 text-ink"><span>{f.subject}</span><span>{f.grade}</span></li>)}
            </ul>
          ) : (
            <p className="mt-2 text-ink-secondary">Sem notas finais registradas.</p>
          )}
          <p className="mt-2 text-ink-secondary">Deveres: {y.homework}</p>
        </section>
      ))}
      <section aria-labelledby="hw-quals" className="flex flex-col gap-2">
        <h3 id="hw-quals" className="font-display text-heading">Qualificações</h3>
        {v.qualifications.length ? (
          <ul className="flex flex-col gap-1 text-sm text-ink">
            {v.qualifications.map((q) => <li key={`${q.kind}-${q.subject}`}>{q.kind} {q.year}: {q.subject} — {q.grade}</li>)}
          </ul>
        ) : (
          <p className="text-sm text-ink-secondary">Nenhuma qualificação ainda.</p>
        )}
        <p className="text-xs text-ink-muted">Escala: O (Ótimo), E (Excede Expectativas), A (Aceitável) aprovam; P (Péssimo), D (Deplorável), T (Trasgo) reprovam.</p>
      </section>
      <section aria-labelledby="hw-reports" className="flex flex-col gap-2">
        <h3 id="hw-reports" className="font-display text-heading">Relatórios</h3>
        {v.reports.length ? (
          v.reports.map((r) => (
            <details key={r.id} className="rounded-ww border border-line p-3 text-sm">
              <summary className="cursor-pointer text-ink">{r.title} <span className="text-ink-secondary">({r.when})</span></summary>
              <ul className="mt-2 flex flex-col gap-1 text-ink">{r.lines.map((l, i) => <li key={i}>{l}</li>)}</ul>
            </details>
          ))
        ) : (
          <p className="text-sm text-ink-secondary">Nenhum relatório ainda.</p>
        )}
      </section>
    </div>
  );
}
