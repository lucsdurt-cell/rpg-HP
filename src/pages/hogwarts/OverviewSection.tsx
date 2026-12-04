import { Button } from '@/components/ui/Button';
import type { SchoolView } from '@/engine/school/view';
import { SchoolMessage } from './SchoolMessage';
import { useSchoolAction } from './useSchoolAction';

/** Situação escolar, aulas do dia, deveres, provas marcadas, carta de admissão e preparativos. */
export function OverviewSection({ v }: { v: SchoolView }) {
  const act = useSchoolAction();
  const o = v.overview;
  return (
    <div className="flex flex-col gap-6">
      <section aria-labelledby="hw-status" className="flex flex-col gap-2">
        <h3 id="hw-status" className="font-display text-heading">Situação</h3>
        <dl className="grid grid-cols-1 gap-x-6 gap-y-1 text-sm sm:grid-cols-2">
          <Row label="Matrícula" value={v.status.label} />
          <Row label="Ano" value={v.status.year ? `${v.status.year}º ano` : '—'} />
          <Row label="Casa" value={v.status.house ?? '—'} />
          <Row label="Conduta" value={v.status.standing} />
          <Row label="Direção" value={o.headmaster} />
          <Row label="Diretor(a) da casa" value={o.headOfHouse ?? '—'} />
          <Row label="Vira-Tempo" value={o.timeTurner} />
          <Row label="Cartas não lidas" value={String(o.unreadLetters)} />
        </dl>
        {o.closed && <p className="text-sm text-danger">A escola está fechada nesta linha temporal.</p>}
        {o.measures.length > 0 && (
          <ul className="flex list-disc flex-col gap-1 pl-5 text-sm text-ink">
            {o.measures.map((m) => <li key={m}>{m}</li>)}
          </ul>
        )}
      </section>
      {o.letterPending && (
        <section aria-labelledby="hw-letter" className="flex flex-col gap-2">
          <h3 id="hw-letter" className="font-display text-heading">Carta de admissão</h3>
          <p className="text-sm text-ink">A carta chegou. Responder decide a matrícula; sem resposta, a família responde por você no fim de agosto.</p>
          <div className="flex flex-wrap gap-2">
            <Button disabled={act.disabled} onClick={() => void act.run({ type: 'reply-letter', accept: true })}>Aceitar a vaga</Button>
            <Button variant="secondary" disabled={act.disabled} onClick={() => void act.run({ type: 'reply-letter', accept: false })}>Recusar</Button>
          </div>
        </section>
      )}
      {(v.status.id === 'letter-received' || v.status.id === 'enrolled') && (
        <section aria-labelledby="hw-prep" className="flex flex-col gap-2">
          <h3 id="hw-prep" className="font-display text-heading">Material escolar</h3>
          <ul className="flex flex-col gap-1 text-sm">
            {o.prep.map((p) => (
              <li key={p.id} className="flex flex-wrap items-center justify-between gap-2 border-b border-line py-1">
                <span className="text-ink">{p.label}</span>
                {p.acquired ? <span className="text-success">Providenciado</span> : <Button size="sm" variant="secondary" disabled={act.disabled} onClick={() => void act.run({ type: 'acquire-item', itemId: p.id })}>Marcar como providenciado</Button>}
              </li>
            ))}
          </ul>
        </section>
      )}
      <section aria-labelledby="hw-today" className="flex flex-col gap-2">
        <h3 id="hw-today" className="font-display text-heading">Aulas de hoje</h3>
        {o.todayClasses.length ? (
          <ul className="flex flex-col gap-1 text-sm text-ink">
            {o.todayClasses.map((c) => <li key={`${c.time}-${c.subject}`}>{c.time} · {c.subject} <span className="text-ink-secondary">({c.room})</span></li>)}
          </ul>
        ) : (
          <p className="text-sm text-ink-secondary">Nenhuma aula hoje.</p>
        )}
        <p className="text-sm text-ink-secondary">Deveres em aberto: {o.openHomework}. As aulas entram nas suas rotinas automaticamente; pausar uma rotina nunca a retoma sozinha.</p>
      </section>
      <section aria-labelledby="hw-exams" className="flex flex-col gap-2">
        <h3 id="hw-exams" className="font-display text-heading">Provas marcadas</h3>
        {o.upcomingExams.length ? (
          <ul className="flex flex-col gap-1 text-sm text-ink">
            {o.upcomingExams.map((e) => <li key={`${e.subject}-${e.when}-${e.component}`}>{e.when} · {e.subject} ({e.component})</li>)}
          </ul>
        ) : (
          <p className="text-sm text-ink-secondary">Nenhuma prova na agenda. As provas finais são marcadas em maio.</p>
        )}
      </section>
      <section aria-labelledby="hw-recent" className="flex flex-col gap-2">
        <h3 id="hw-recent" className="font-display text-heading">Acontecimentos recentes</h3>
        {o.recent.length ? (
          <ul className="flex flex-col gap-1 text-sm text-ink">
            {o.recent.map((e, i) => <li key={i}><span className="text-ink-secondary">{e.when}</span> · {e.text}</li>)}
          </ul>
        ) : (
          <p className="text-sm text-ink-secondary">Nada registrado ainda.</p>
        )}
      </section>
      <SchoolMessage text={act.message} />
    </div>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex justify-between gap-3 border-b border-line py-1">
      <dt className="text-ink-secondary">{label}</dt>
      <dd className="text-right text-ink">{value}</dd>
    </div>
  );
}
