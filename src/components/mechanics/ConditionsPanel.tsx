import { fmt, type VitalsView } from '@/engine/mechanics/presentation';
import { ProgressBar } from '@/components/ui/ProgressBar';

/** Saúde, energia, fadigas e condições. Atualiza apenas quando o estado muda (sem timers). */
export function ConditionsPanel({ vitals }: { vitals: VitalsView }) {
  return (
    <div className="grid gap-4 md:grid-cols-2">
      <section aria-labelledby="cond-vitals" className="min-w-0 rounded-ww border border-line bg-bg-secondary/40 p-4">
        <h3 id="cond-vitals" className="font-display text-sm uppercase tracking-[0.18em] text-accent">Saúde e energia</h3>
        <div className="mt-3 flex flex-col gap-3">
          <ProgressBar value={vitals.health.current} max={vitals.health.max} label={`Saúde — ${vitals.health.state}`} valueText={`${fmt(vitals.health.current)} / ${fmt(vitals.health.max)}`} tone="health" />
          <ProgressBar value={vitals.energy.available} max={vitals.energy.max} label={`Energia mágica disponível — ${vitals.energy.state}`} valueText={`${fmt(vitals.energy.available, 1)} / ${fmt(vitals.energy.max, 1)} PM`} tone="magic" />
          <p className="text-xs text-ink-muted">
            Energia atual {fmt(vitals.energy.current, 1)} PM · reservada para efeitos sustentados {fmt(vitals.energy.reserved, 1)} PM. A energia máxima vem da Reserva mágica; poder mágico não aumenta a quantidade de energia.
          </p>
        </div>
        <h4 className="mt-4 text-xs uppercase tracking-wider text-ink-muted">Fadiga — estado geral: {vitals.overall}</h4>
        <div className="mt-2 flex flex-col gap-2">
          {vitals.fatigue.map((f) => (
            <ProgressBar key={f.id} value={f.value} max={100} label={`${f.label} — ${f.state}`} valueText={`${fmt(f.value, 0)} / 100`} tone="fatigue" />
          ))}
        </div>
      </section>
      <section aria-labelledby="cond-list" className="min-w-0 rounded-ww border border-line bg-bg-secondary/40 p-4">
        <h3 id="cond-list" className="font-display text-sm uppercase tracking-[0.18em] text-accent">Condições e recuperação</h3>
        <h4 className="mt-3 text-xs uppercase tracking-wider text-ink-muted">Ferimentos</h4>
        <List items={vitals.injuries.map((i) => i.label)} empty="Nenhum ferimento." />
        <h4 className="mt-3 text-xs uppercase tracking-wider text-ink-muted">Modificadores e condições temporárias</h4>
        <List items={vitals.conditions.map((c) => `${c.label} — ${c.effect} (${c.duration})`)} empty="Nenhum ativo." />
        <h4 className="mt-3 text-xs uppercase tracking-wider text-ink-muted">Efeitos sustentados</h4>
        <List items={vitals.sustained.map((s) => `${s.label}: ${fmt(s.energy, 1)} PM reservados`)} empty="Nenhum." />
        <h4 className="mt-3 text-xs uppercase tracking-wider text-ink-muted">Recuperação necessária</h4>
        <List items={vitals.recovery} empty="" />
        <p className="mt-3 text-xs text-ink-muted">A recuperação só acontece com a passagem de tempo dentro do jogo (Tempo e rotina → Passagem do tempo), nunca pelo relógio real.</p>
      </section>
    </div>
  );
}

function List({ items, empty }: { items: string[]; empty: string }) {
  if (items.length === 0) return <p className="text-sm text-ink-muted">{empty}</p>;
  return (
    <ul className="list-disc pl-5 text-sm text-ink">
      {items.map((i) => <li key={i}>{i}</li>)}
    </ul>
  );
}
