import { Button } from '@/components/ui/Button';
import type { SchoolView } from '@/engine/school/view';
import { SchoolMessage } from './SchoolMessage';
import { useSchoolAction } from './useSchoolAction';

/** Professores da época (cânone corrigido pela linha temporal da campanha) e estilo de cada um. */
export function TeachersSection({ v }: { v: SchoolView }) {
  const act = useSchoolAction();
  const enrolled = v.status.id === 'enrolled';
  return (
    <div className="flex flex-col gap-4">
      <p className="text-sm text-ink-secondary">O estilo de cada professor muda a aula: clareza, rigor, quanta prática permite e se tem tempo para orientar alguém. As faixas são estimativas do sistema.</p>
      <ul className="flex flex-col gap-3">
        {v.teachers.map((t) => {
          const subj = v.subjects.find((s) => s.name === t.subject);
          return (
            <li key={t.subject} className="rounded-ww border border-line p-3 text-sm">
              <p className="font-display text-heading">{t.name}</p>
              <p className="text-ink-secondary">{t.subject} · {t.source}</p>
              <p className="mt-1 text-ink">{t.style}</p>
              <p className="mt-1 text-ink-secondary">Métodos: {t.methods}. Clareza {t.clarity}; rigor {t.strictness}; acolhimento {t.warmth}; {t.practice}; disponibilidade {t.availability}.</p>
              {enrolled && subj && (
                <Button className="mt-2" size="sm" variant="secondary" disabled={act.disabled} onClick={() => void act.run({ type: 'ask-teacher-help', subjectId: subj.id })}>
                  Pedir orientação
                </Button>
              )}
            </li>
          );
        })}
      </ul>
      <SchoolMessage text={act.message} />
    </div>
  );
}
