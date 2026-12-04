import type { SchoolView } from '@/engine/school/view';

/** Grade semanal da turma do protagonista (a mesma que gera as rotinas de aula). */
export function TimetableSection({ v }: { v: SchoolView }) {
  const t = v.timetable;
  if (!t.year) return <p className="text-sm text-ink-secondary">Sem ano letivo em andamento: não há grade para mostrar.</p>;
  return (
    <div className="flex flex-col gap-4">
      <p className="text-sm text-ink-secondary">{t.year}º ano{t.house ? ` · ${t.house}` : ''}. Aulas diurnas com duas casas por turma; Astronomia à noite.</p>
      {t.conflicts.length > 0 && <p className="text-sm text-warning">Choque de horário: {t.conflicts.join('; ')}. Sem Vira-Tempo, só uma das aulas pode ser assistida.</p>}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {t.days.map((d) => (
          <section key={d.day} aria-label={d.day} className="rounded-ww border border-line p-3">
            <h3 className="mb-2 font-display text-heading capitalize">{d.day}</h3>
            {d.slots.length ? (
              <ul className="flex flex-col gap-2 text-sm">
                {d.slots.map((s) => (
                  <li key={`${s.time}-${s.subject}`}>
                    <span className="text-ink">{s.time} · {s.subject}</span>
                    <span className="block text-ink-secondary">{s.room} · {s.houses}</span>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-sm text-ink-secondary">Sem aulas.</p>
            )}
          </section>
        ))}
      </div>
    </div>
  );
}
