import { useState } from 'react';
import { Button } from '@/components/ui/Button';
import { SearchInput } from '@/components/ui/SearchInput';
import type { SchoolView } from '@/engine/school/view';
import { SchoolMessage } from './SchoolMessage';
import { useSchoolAction } from './useSchoolAction';

/** Biblioteca: empréstimos, pesquisa e catálogo visível. A Seção Reservada nunca é listada sem autorização. */
export function LibrarySection({ v }: { v: SchoolView }) {
  const act = useSchoolAction();
  const [q, setQ] = useState('');
  const lib = v.library;
  const enrolled = v.status.id === 'enrolled';
  return (
    <div className="flex flex-col gap-6">
      <section aria-labelledby="lib-loans" className="flex flex-col gap-2">
        <h3 id="lib-loans" className="font-display text-heading">Seus empréstimos</h3>
        {lib.loans.length ? (
          <ul className="flex flex-col gap-1 text-sm">
            {lib.loans.map((l) => (
              <li key={l.id} className="flex flex-wrap items-center justify-between gap-2 border-b border-line py-1">
                <span className="text-ink">{l.title} <span className={l.overdue ? 'text-danger' : 'text-ink-secondary'}>(devolver até {l.due}{l.overdue ? ': atrasado' : ''})</span></span>
                <Button size="sm" variant="secondary" disabled={act.disabled} onClick={() => void act.run({ type: 'return-book', bookId: l.id })}>Devolver</Button>
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-sm text-ink-secondary">Nenhum livro emprestado.</p>
        )}
        {lib.permissions.length > 0 && <p className="text-sm text-ink-secondary">Autorizações: {lib.permissions.join('; ')}.</p>}
      </section>
      <section aria-labelledby="lib-search" className="flex flex-col gap-2">
        <h3 id="lib-search" className="font-display text-heading">Pesquisar</h3>
        <form
          className="flex flex-wrap items-end gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            if (q.trim().length >= 3) void act.run({ type: 'library-search', query: q.trim() });
          }}
        >
          <SearchInput label="Assunto, título ou autor" value={q} onValueChange={setQ} className="min-w-0 flex-1" />
          <Button type="submit" disabled={act.disabled || !enrolled || q.trim().length < 3}>Pesquisar</Button>
        </form>
        {lib.lastSearch && <p className="text-sm text-ink">Última pesquisa (“{lib.lastSearch.query}”): {lib.lastSearch.results.length ? lib.lastSearch.results.join('; ') : 'nada encontrado no acervo aberto'}.</p>}
        <p className="text-xs text-ink-muted">{lib.restrictedNote}</p>
      </section>
      <section aria-labelledby="lib-catalog" className="flex flex-col gap-2">
        <h3 id="lib-catalog" className="font-display text-heading">Acervo aberto</h3>
        <ul className="flex flex-col gap-1 text-sm">
          {lib.catalog.map((b) => (
            <li key={b.id} className="flex flex-wrap items-center justify-between gap-2 border-b border-line py-1">
              <span className="text-ink">{b.title} <span className="text-ink-secondary">— {b.author} · {b.subject} · material {b.quality}</span></span>
              {b.canBorrow && <Button size="sm" variant="ghost" disabled={act.disabled} onClick={() => void act.run({ type: 'borrow-book', bookId: b.id })}>Emprestar</Button>}
            </li>
          ))}
        </ul>
      </section>
      <SchoolMessage text={act.message} />
    </div>
  );
}
