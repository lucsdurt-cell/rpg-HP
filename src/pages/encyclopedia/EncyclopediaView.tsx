import { useMemo, useState } from 'react';
import { ENCYCLOPEDIA_CATEGORIES, SOURCE_TIERS } from '@/data/encyclopedia/structure';
import { Badge } from '@/components/ui/Badge';
import { DataTable } from '@/components/ui/DataTable';
import { SearchInput } from '@/components/ui/SearchInput';
import { Tabs } from '@/components/ui/Tabs';

/** Estrutura inicial da Enciclopédia (sem verbetes até a etapa 7). */
export function EncyclopediaView() {
  const [tab, setTab] = useState('categorias');
  const [query, setQuery] = useState('');

  const filtered = useMemo(() => {
    const q = query.trim().toLocaleLowerCase('pt-BR');
    if (!q) return ENCYCLOPEDIA_CATEGORIES;
    return ENCYCLOPEDIA_CATEGORIES.filter((c) => `${c.label} ${c.description}`.toLocaleLowerCase('pt-BR').includes(q));
  }, [query]);

  return (
    <>
      <p className="mb-4 rounded-ww border border-line bg-bg-secondary/60 px-3 py-2 text-sm text-ink-muted">
        A Enciclopédia ainda não possui verbetes. O banco de conhecimento começa a ser preenchido na <strong className="text-ink">etapa 7</strong>.
      </p>
      <Tabs
        label="Seções da enciclopédia"
        value={tab}
        onChange={setTab}
        items={[
          {
            id: 'categorias',
            label: 'Categorias',
            content: (
              <div className="flex flex-col gap-3">
                <SearchInput label="Filtrar categorias" value={query} onValueChange={setQuery} />
                <DataTable
                  caption="Categorias da enciclopédia"
                  rows={filtered}
                  rowKey={(c) => c.id}
                  emptyTitle="Nenhuma categoria corresponde à busca."
                  columns={[
                    {
                      key: 'label',
                      header: 'Categoria',
                      render: (c) => (
                        <>
                          <span className="font-medium">{c.label}</span>
                          <span className="block text-xs text-ink-muted">{c.description}</span>
                        </>
                      ),
                    },
                    { key: 'entries', header: 'Verbetes', align: 'right', render: (c) => c.entries },
                    { key: 'stage', header: 'Previsto', align: 'right', render: (c) => <Badge>Etapa {c.stage}</Badge> },
                  ]}
                />
              </div>
            ),
          },
          {
            id: 'fontes',
            label: 'Política de fontes',
            content: (
              <div className="flex flex-col gap-3">
                <p className="text-sm text-ink-muted">Todo verbete indicará a natureza da informação:</p>
                <ul className="grid gap-2 sm:grid-cols-2">
                  {SOURCE_TIERS.map((t) => (
                    <li key={t.id} className="rounded-ww border border-line bg-surface p-3">
                      <p className="font-medium text-ink">{t.label}</p>
                      <p className="mt-1 text-sm text-ink-muted">{t.description}</p>
                    </li>
                  ))}
                </ul>
              </div>
            ),
          },
        ]}
      />
    </>
  );
}
