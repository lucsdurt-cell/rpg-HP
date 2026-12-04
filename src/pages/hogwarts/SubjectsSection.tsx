import { useState } from 'react';
import { Button } from '@/components/ui/Button';
import { Checkbox } from '@/components/ui/Checkbox';

import { ELECTIVE_SUBJECTS, subjectDef } from '@/data/school/subjects';
import type { SchoolView } from '@/engine/school/view';
import { SchoolMessage } from './SchoolMessage';
import { StudyPlanForm } from './StudyPlanForm';
import { useSchoolAction } from './useSchoolAction';

/** Disciplinas cursadas: domínio por unidade (teoria ≠ prática), frequência, optativas e planos de estudo. */
export function SubjectsSection({ v }: { v: SchoolView }) {
  const act = useSchoolAction();
  const [open, setOpen] = useState<string | null>(null);
  const s = v.school;
  const [electives, setElectives] = useState<string[]>(s.student.electives);
  const enrolled = v.status.id === 'enrolled';
  const plans = s.studyPlans.filter((p) => p.status !== 'ended');
  return (
    <div className="flex flex-col gap-6">
      {v.subjects.length === 0 && <p className="text-sm text-ink-secondary">Nenhuma disciplina em curso neste momento.</p>}
      <ul className="flex flex-col gap-3">
        {v.subjects.map((x) => (
          <li key={x.id} className="rounded-ww border border-line p-3 text-sm">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <h3 className="font-display text-heading">{x.name}</h3>
              <span className="text-ink-secondary">{x.level} · {x.teacher}</span>
            </div>
            <p className="text-ink">Unidade atual: {x.currentUnit ?? '—'}</p>
            <p className="text-ink-secondary">
              Domínio do ano: teoria {x.theory}, prática {x.practice} ({x.masteryLabel}) · aulas assistidas {x.attended}, faltas {x.missed}, recuperadas {x.recovered}
              {x.missedUnits ? ` · ${x.missedUnits} unidade(s) com conteúdo perdido` : ''} · deveres em aberto {x.openHomework} · planos ativos {x.plans}
            </p>
            <Button className="mt-2" size="sm" variant="ghost" aria-expanded={open === x.id} onClick={() => setOpen(open === x.id ? null : x.id)}>
              {open === x.id ? 'Ocultar unidades' : 'Ver unidades'}
            </Button>
            {open === x.id && (
              <ul className="mt-2 flex flex-col gap-1">
                {x.units.map((u) => (
                  <li key={u.id} className="flex flex-wrap justify-between gap-2 border-b border-line py-1">
                    <span className="text-ink">{u.name}{u.advanced ? ' (nível N.I.E.M.)' : ''}</span>
                    <span className="text-ink-secondary">{u.state} · teoria {u.theory} · prática {u.practice}{u.missingPrereq.length ? ' · pré-requisitos pendentes' : ''}</span>
                  </li>
                ))}
              </ul>
            )}
          </li>
        ))}
      </ul>
      {enrolled && (
        <section aria-labelledby="hw-plans" className="flex flex-col gap-3">
          <h3 id="hw-plans" className="font-display text-heading">Planos de estudo</h3>
          <p className="text-sm text-ink-secondary">Cada plano vira uma rotina permanente executada pelo motor do tempo. O ganho é medido pelo motor (rendimentos decrescentes); nenhum método tem multiplicador arbitrário.</p>
          {plans.length ? (
            <ul className="flex flex-col gap-2 text-sm">
              {plans.map((p) => (
                <li key={p.id} className="flex flex-wrap items-center justify-between gap-2 border-b border-line py-1">
                  <span className="text-ink">{p.label} <span className="text-ink-secondary">({p.status === 'active' ? 'ativo' : 'pausado'})</span></span>
                  <span className="flex gap-2">
                    <Button size="sm" variant="secondary" disabled={act.disabled} onClick={() => void act.run({ type: 'set-study-plan', planId: p.id, status: p.status === 'active' ? 'paused' : 'active' })}>
                      {p.status === 'active' ? 'Pausar' : 'Retomar'}
                    </Button>
                    <Button size="sm" variant="ghost" disabled={act.disabled} onClick={() => void act.run({ type: 'set-study-plan', planId: p.id, status: 'ended' })}>Encerrar</Button>
                  </span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-sm text-ink-secondary">Nenhum plano ativo.</p>
          )}
          <StudyPlanForm v={v} act={act} />
        </section>
      )}
      {enrolled && (v.status.year ?? 0) >= 2 && (
        <section aria-labelledby="hw-electives" className="flex flex-col gap-2">
          <h3 id="hw-electives" className="font-display text-heading">Optativas (a partir do 3º ano)</h3>
          <p className="text-sm text-ink-secondary">Escolha de duas a três. Optativas do mesmo bloco têm choque de horário: cursar todas exige o Vira-Tempo, que só a direção concede.</p>
          <div className="grid grid-cols-1 gap-1 sm:grid-cols-2">
            {ELECTIVE_SUBJECTS.map((sid) => (
              <Checkbox key={sid} label={subjectDef(sid).name} checked={electives.includes(sid)} disabled={act.disabled} onChange={(c) => setElectives(c ? [...electives, sid] : electives.filter((e) => e !== sid))} />
            ))}
          </div>
          <div className="flex flex-wrap gap-2">
            <Button size="sm" disabled={act.disabled} onClick={() => void act.run({ type: 'choose-electives', subjects: electives })}>Salvar optativas</Button>
            <Button size="sm" variant="secondary" disabled={act.disabled || s.student.timeTurner.status === 'granted' || s.student.timeTurner.status === 'requested'} onClick={() => void act.run({ type: 'request-time-turner', reason: 'Cursar optativas com choque de horário.' })}>
              Pedir o Vira-Tempo
            </Button>
          </div>
        </section>
      )}
      <SchoolMessage text={act.message} />
    </div>
  );
}

export type SchoolAct = ReturnType<typeof useSchoolAction>;
