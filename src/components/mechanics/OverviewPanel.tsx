import { fmt, type OverviewView } from '@/engine/mechanics/presentation';
import { StatCard } from '@/components/ui/StatCard';

/** Potencial, talentos com efeito estruturado, conhecimento e experiência (separados de atributos). */
export function OverviewPanel({ data }: { data: OverviewView }) {
  return (
    <div className="flex flex-col gap-4">
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <StatCard label="Total consolidado" value={fmt(data.total)} />
        <StatCard label="Total efetivo" value={fmt(data.effectiveTotal)} hint="Com modificadores e fadiga" />
        <StatCard label="Potencial" value={data.potentialLabel} />
        <StatCard label="Velocidade de aprendizado" value={`× ${fmt(data.learningSpeed, 2)}`} />
      </div>
      <p className="text-sm text-ink-muted">{data.potentialDetail}</p>
      <div className="grid gap-4 md:grid-cols-2">
        <section aria-labelledby="ov-talents" className="min-w-0 rounded-ww border border-line bg-bg-secondary/40 p-4">
          <h3 id="ov-talents" className="font-display text-sm uppercase tracking-[0.18em] text-accent">Talentos conhecidos</h3>
          {data.talents.length === 0 ? <p className="mt-2 text-sm text-ink-muted">Nenhum talento conhecido.</p> : (
            <ul className="mt-2 flex flex-col gap-2 text-sm">
              {data.talents.map((t) => (
                <li key={t.id}>
                  <p className="font-medium">{t.label} <span className="font-normal text-ink-muted">— {t.status}</span></p>
                  {t.effects.length > 0 && <ul className="list-disc pl-5 text-ink-muted">{t.effects.map((e) => <li key={e}>{e}</li>)}</ul>}
                </li>
              ))}
            </ul>
          )}
          {data.capabilities.length > 0 && <p className="mt-2 text-sm">Capacidades: {data.capabilities.join(', ')}</p>}
        </section>
        <section aria-labelledby="ov-know" className="min-w-0 rounded-ww border border-line bg-bg-secondary/40 p-4">
          <h3 id="ov-know" className="font-display text-sm uppercase tracking-[0.18em] text-accent">Conhecimento e experiência</h3>
          <p className="mt-1 text-xs text-ink-muted">Conhecimento (teoria × prática) é separado dos atributos: saber como funciona não é dominar.</p>
          {data.knowledge.length === 0 ? <p className="mt-2 text-sm text-ink-muted">Nenhum conhecimento registrado ainda.</p> : (
            <ul className="mt-2 text-sm">
              {data.knowledge.map((k) => <li key={k.id}>{k.label}: {k.stage} (teoria {fmt(k.theory, 1)}, prática {fmt(k.practice, 1)})</li>)}
            </ul>
          )}
          <h4 className="mt-3 text-xs uppercase tracking-wider text-ink-muted">Experiência contextual</h4>
          {data.experience.length === 0 ? <p className="text-sm text-ink-muted">Nenhuma experiência registrada.</p> : (
            <ul className="text-sm">{data.experience.map((e) => <li key={e.id}>{e.label}: {fmt(e.points, 1)}</li>)}</ul>
          )}
        </section>
      </div>
    </div>
  );
}
