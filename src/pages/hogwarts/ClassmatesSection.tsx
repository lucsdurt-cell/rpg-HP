import type { SchoolView } from '@/engine/school/view';

/** Colegas de turma conhecidos pela vida social (só nomes e casa: notas alheias são privadas). */
export function ClassmatesSection({ v }: { v: SchoolView }) {
  if (!v.status.year) return <p className="text-sm text-ink-secondary">Sem turma neste momento.</p>;
  return (
    <div className="flex flex-col gap-3">
      <p className="text-sm text-ink-secondary">Estudantes do {v.status.year}º ano{v.status.house ? ` da ${v.status.house}` : ''} que a simulação social acompanha. As notas dos colegas não aparecem: são deles.</p>
      {v.classmates.length ? (
        <ul className="grid grid-cols-1 gap-1 text-sm text-ink sm:grid-cols-2">
          {v.classmates.map((c) => <li key={c.name} className="border-b border-line py-1">{c.name} <span className="text-ink-secondary">({c.house})</span></li>)}
        </ul>
      ) : (
        <p className="text-sm text-ink-secondary">Nenhum colega registrado ainda. Eles aparecem conforme a vida social os acompanha (página Relacionamentos).</p>
      )}
    </div>
  );
}
