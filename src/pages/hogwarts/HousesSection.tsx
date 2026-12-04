import type { SchoolView } from '@/engine/school/view';

/** Pontos das casas no ano, lançamentos conhecidos, taças anteriores e a casa do protagonista. */
export function HousesSection({ v }: { v: SchoolView }) {
  const h = v.houses;
  return (
    <div className="flex flex-col gap-6">
      <section aria-labelledby="hs-standing" className="flex flex-col gap-2">
        <h3 id="hs-standing" className="font-display text-heading">Taça das Casas — placar</h3>
        <ol className="flex flex-col gap-1 text-sm">
          {h.standings.map((s, i) => (
            <li key={s.house} className="flex justify-between border-b border-line py-1 text-ink">
              <span>{i + 1}. {s.house}{s.mine ? ' (sua casa)' : ''}</span>
              <span>{s.points} pontos</span>
            </li>
          ))}
        </ol>
        <p className="text-xs text-ink-muted">Pontos vêm de aulas, conduta e infrações reais; a taça não tem vencedor predefinido.</p>
      </section>
      <section aria-labelledby="hs-ledger" className="flex flex-col gap-2">
        <h3 id="hs-ledger" className="font-display text-heading">Lançamentos conhecidos</h3>
        {h.ledger.length ? (
          <ul className="flex flex-col gap-1 text-sm">
            {h.ledger.map((l, i) => (
              <li key={i} className="flex justify-between gap-2 border-b border-line py-1">
                <span className="text-ink"><span className="text-ink-secondary">{l.when}</span> · {l.text}</span>
                <span className={l.delta >= 0 ? 'text-success' : 'text-danger'}>{l.delta >= 0 ? `+${l.delta}` : l.delta}</span>
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-sm text-ink-secondary">Nenhum lançamento neste ano.</p>
        )}
      </section>
      <section aria-labelledby="hs-cups" className="flex flex-col gap-2">
        <h3 id="hs-cups" className="font-display text-heading">Taças anteriores</h3>
        {h.cups.length ? <ul className="flex flex-col gap-1 text-sm text-ink">{h.cups.map((c) => <li key={c.year}>{c.year}: {c.winner}</li>)}</ul> : <p className="text-sm text-ink-secondary">Nenhuma taça vivida nesta campanha.</p>}
        {h.roles.length > 0 && <p className="text-sm text-ink">{h.roles.join(' · ')}</p>}
      </section>
      {h.mine && (
        <section aria-labelledby="hs-mine" className="flex flex-col gap-1 text-sm">
          <h3 id="hs-mine" className="font-display text-heading">{h.mine.name}</h3>
          <p className="text-ink">Valores tradicionais: {h.mine.values}. Valores orientam, não determinam ninguém.</p>
          <p className="text-ink-secondary">{h.mine.commonRoom}</p>
          <ul className="list-disc pl-5 text-ink">{h.mine.traditions.map((t) => <li key={t}>{t}</li>)}</ul>
        </section>
      )}
    </div>
  );
}
