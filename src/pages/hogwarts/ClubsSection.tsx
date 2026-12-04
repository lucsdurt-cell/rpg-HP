import { Button } from '@/components/ui/Button';
import type { SchoolView } from '@/engine/school/view';
import { SchoolMessage } from './SchoolMessage';
import { useSchoolAction } from './useSchoolAction';

/** Clubes da época; participar cria uma rotina semanal real. Times de quadribol ficam para a etapa 14. */
export function ClubsSection({ v }: { v: SchoolView }) {
  const act = useSchoolAction();
  const enrolled = v.status.id === 'enrolled';
  return (
    <div className="flex flex-col gap-4">
      <ul className="flex flex-col gap-3">
        {v.clubs.available.map((c) => (
          <li key={c.id} className="rounded-ww border border-line p-3 text-sm">
            <p className="font-display text-heading">{c.name}</p>
            <p className="text-ink">{c.goal}</p>
            <p className="text-ink-secondary">{c.entry} · {c.when}{c.note ? ` · ${c.note}` : ''}</p>
            {c.contract ? (
              <p className="mt-1 text-warning">Indisponível nesta etapa: depende de um sistema futuro.</p>
            ) : enrolled ? (
              <Button className="mt-2" size="sm" variant={c.member ? 'ghost' : 'secondary'} disabled={act.disabled} onClick={() => void act.run({ type: c.member ? 'leave-club' : 'join-club', clubId: c.id })}>
                {c.member ? 'Sair' : 'Participar'}
              </Button>
            ) : null}
          </li>
        ))}
      </ul>
      {v.clubs.created.length > 0 && (
        <section aria-labelledby="cl-created" className="flex flex-col gap-1 text-sm">
          <h3 id="cl-created" className="font-display text-heading">Clubes que você fundou</h3>
          {v.clubs.created.map((c) => <p key={c.id} className="text-ink">{c.name} — {c.goal} ({c.status})</p>)}
        </section>
      )}
      <SchoolMessage text={act.message} />
    </div>
  );
}
