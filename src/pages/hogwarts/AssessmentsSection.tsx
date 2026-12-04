import { DataTable } from '@/components/ui/DataTable';
import type { SchoolView } from '@/engine/school/view';

/** Provas marcadas e realizadas, com os fatores que formaram cada nota. */
export function AssessmentsSection({ v }: { v: SchoolView }) {
  return (
    <div className="flex flex-col gap-6">
      <section aria-labelledby="hw-up" className="flex flex-col gap-2">
        <h3 id="hw-up" className="font-display text-heading">Próximas provas</h3>
        <DataTable
          caption="Provas marcadas"
          rows={v.exams.upcoming}
          rowKey={(r) => `${r.subject}-${r.when}-${r.component}`}
          emptyTitle="Nenhuma prova marcada"
          emptyDescription="As provas finais entram na agenda em maio; N.O.M.s no 5º ano e N.I.E.M.s no 7º."
          columns={[
            { key: 'w', header: 'Quando', render: (r) => r.when },
            { key: 's', header: 'Disciplina', render: (r) => r.subject },
            { key: 'k', header: 'Tipo', render: (r) => `${r.kind} (${r.component})` },
          ]}
        />
      </section>
      <section aria-labelledby="hw-done" className="flex flex-col gap-2">
        <h3 id="hw-done" className="font-display text-heading">Provas realizadas</h3>
        <p className="text-sm text-ink-secondary">A nota vem do domínio das unidades (teoria e prática separadas), da experiência, da preparação, dos atributos (com limite), da fadiga e de um pouco de acaso. Nenhum atributo sozinho aprova.</p>
        <DataTable
          caption="Provas realizadas"
          rows={v.exams.done}
          rowKey={(r) => `${r.subject}-${r.when}-${r.component}`}
          emptyTitle="Nenhuma prova realizada"
          columns={[
            { key: 'w', header: 'Data', render: (r) => r.when },
            { key: 's', header: 'Disciplina', render: (r) => `${r.subject} (${r.component})` },
            { key: 'g', header: 'Nota', render: (r) => r.grade },
            { key: 'f', header: 'Fatores (pontos)', render: (r) => <span className="text-ink-secondary">{r.factors}</span> },
          ]}
        />
      </section>
    </div>
  );
}
