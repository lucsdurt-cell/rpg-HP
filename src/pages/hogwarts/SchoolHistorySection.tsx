import { Button } from '@/components/ui/Button';
import type { SchoolView } from '@/engine/school/view';
import { SchoolMessage } from './SchoolMessage';
import { useSchoolAction } from './useSchoolAction';

/** Histórico escolar: acontecimentos conhecidos, cartas, disciplina e lugares do castelo. */
export function SchoolHistorySection({ v }: { v: SchoolView }) {
  const act = useSchoolAction();
  const h = v.history;
  return (
    <div className="flex flex-col gap-6">
      <section aria-labelledby="sh-letters" className="flex flex-col gap-2">
        <h3 id="sh-letters" className="font-display text-heading">Cartas</h3>
        {h.letters.length ? (
          h.letters.map((l) => (
            <details key={l.id} className="rounded-ww border border-line p-3 text-sm">
              <summary className="cursor-pointer text-ink">{l.read ? '' : '● '}{l.title} <span className="text-ink-secondary">— {l.from}, {l.when}</span></summary>
              <p className="mt-2 whitespace-pre-line text-ink">{l.text}</p>
              {!l.read && <Button className="mt-2" size="sm" variant="ghost" disabled={act.disabled} onClick={() => void act.run({ type: 'mark-letter-read', letterId: l.id })}>Marcar como lida</Button>}
            </details>
          ))
        ) : (
          <p className="text-sm text-ink-secondary">Nenhuma carta.</p>
        )}
      </section>
      <section aria-labelledby="sh-events" className="flex flex-col gap-2">
        <h3 id="sh-events" className="font-display text-heading">Acontecimentos</h3>
        {h.events.length ? <ul className="flex flex-col gap-1 text-sm text-ink">{h.events.map((e, i) => <li key={i}><span className="text-ink-secondary">{e.when}</span> · {e.text}</li>)}</ul> : <p className="text-sm text-ink-secondary">Nada registrado.</p>}
      </section>
      <section aria-labelledby="sh-disc" className="flex flex-col gap-2">
        <h3 id="sh-disc" className="font-display text-heading">Disciplina</h3>
        {h.violations.length ? (
          <ul className="flex flex-col gap-1 text-sm text-ink">{h.violations.map((x, i) => <li key={i}>{x.when} · {x.rule} — {x.discovered}{x.actions !== '—' ? ` (${x.actions})` : ''}</li>)}</ul>
        ) : (
          <p className="text-sm text-ink-secondary">Nenhuma infração registrada.</p>
        )}
        {h.detentions.length > 0 && <ul className="flex flex-col gap-1 text-sm text-ink">{h.detentions.map((d, i) => <li key={i}>Detenção {d.when}: {d.task} ({d.by})</li>)}</ul>}
      </section>
      <section aria-labelledby="sh-places" className="flex flex-col gap-1 text-sm">
        <h3 id="sh-places" className="font-display text-heading">Lugares conhecidos do castelo</h3>
        <p className="text-ink">{h.places.join(' · ')}</p>
      </section>
      <SchoolMessage text={act.message} />
    </div>
  );
}
