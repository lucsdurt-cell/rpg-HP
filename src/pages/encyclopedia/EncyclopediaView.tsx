import { useEffect, useMemo, useState } from 'react';
import { SOURCE_TIERS } from '@/data/encyclopedia/structure';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { DataTable } from '@/components/ui/DataTable';
import { Modal } from '@/components/ui/Modal';
import { SearchInput } from '@/components/ui/SearchInput';
import { Select } from '@/components/ui/Select';
import { Tabs } from '@/components/ui/Tabs';
import { KIND_GROUPS, encyclopediaEntry, encyclopediaRows } from '@/engine/lore/encyclopedia';
import { momentOf } from '@/engine/lore/canon';
import { useCampaignStore } from '@/stores/campaignStore';
import type { LoreEntity } from '@/types/lore';

const PAGE = 40;

/**
 * Enciclopédia (etapa 7F): verbetes da biblioteca canônica, carregada sob demanda. Dentro de uma
 * campanha, esconde o que ainda não aconteceu na data da campanha. Nunca mostra segredos.
 */
export function EncyclopediaView({ inGame = false }: { inGame?: boolean }) {
  const [tab, setTab] = useState('verbetes');
  const [query, setQuery] = useState('');
  const [group, setGroup] = useState('');
  const [limit, setLimit] = useState(PAGE);
  const [openId, setOpenId] = useState<string | null>(null);
  const [entities, setEntities] = useState<readonly LoreEntity[] | null>(null);
  const [failed, setFailed] = useState(false);
  const now = useCampaignStore((s) => (inGame ? (s.campaign?.state.time.clock.now ?? null) : null));
  const until = useMemo(() => (now === null ? null : momentOf(now)), [now]);

  useEffect(() => {
    let alive = true;
    import('@/data/lore')
      .then((m) => alive && setEntities(m.LORE_ENTITIES))
      .catch(() => alive && setFailed(true));
    return () => {
      alive = false;
    };
  }, []);

  const rows = useMemo(() => (entities ? encyclopediaRows(entities, { query, group: group || undefined, until }) : []), [entities, query, group, until]);
  const counts = useMemo(() => (entities ? KIND_GROUPS.map((g) => ({ ...g, n: encyclopediaRows(entities, { group: g.id, until }).length })) : []), [entities, until]);
  const entry = openId && entities ? encyclopediaEntry(entities, openId, until) : null;

  const list = (
    <div className="flex flex-col gap-3">
      {until && (
        <p className="text-sm text-ink-secondary">
          Mostrando o que se sabe até {String(until.day).padStart(2, '0')}/{String(until.month).padStart(2, '0')}/{until.year} nesta campanha. Acontecimentos posteriores ficam ocultos.
        </p>
      )}
      <div className="grid gap-3 sm:grid-cols-[2fr_1fr]">
        <SearchInput label="Pesquisar verbetes" value={query} onValueChange={(v) => { setQuery(v); setLimit(PAGE); }} />
        <Select label="Categoria" value={group} onChange={(v) => { setGroup(v); setLimit(PAGE); }} options={[{ value: '', label: 'Todas' }, ...KIND_GROUPS.map((g) => ({ value: g.id, label: g.label }))]} />
      </div>
      {failed ? (
        <p className="text-sm text-danger">Não foi possível carregar a biblioteca. Recarregue a página.</p>
      ) : !entities ? (
        <p className="text-sm text-ink-secondary" role="status">Carregando a biblioteca…</p>
      ) : (
        <>
          <p className="text-sm text-ink-secondary" role="status">{rows.length} verbete(s)</p>
          <DataTable
            caption="Verbetes da enciclopédia"
            rows={rows.slice(0, limit)}
            rowKey={(r) => r.id}
            emptyTitle="Nenhum verbete corresponde à busca."
            columns={[
              {
                key: 'name',
                header: 'Verbete',
                render: (r) => (
                  <>
                    <button type="button" className="text-left font-medium text-accent-strong underline-offset-2 hover:underline" onClick={() => setOpenId(r.id)}>
                      {r.name}
                    </button>
                    <span className="block text-xs text-ink-secondary">{r.summary}</span>
                  </>
                ),
              },
              { key: 'group', header: 'Categoria', render: (r) => <Badge>{r.group}</Badge> },
            ]}
          />
          {rows.length > limit && (
            <Button variant="secondary" onClick={() => setLimit((l) => l + PAGE)}>
              Mostrar mais ({rows.length - limit} restantes)
            </Button>
          )}
        </>
      )}
    </div>
  );

  return (
    <>
      <p className="mb-4 rounded-ww border border-line bg-bg-secondary px-3 py-2 text-sm text-ink-secondary">
        Verbetes escritos a partir dos sete livros, em resumos próprios. Segredos da história nunca aparecem aqui.
      </p>
      <Tabs
        label="Seções da enciclopédia"
        value={tab}
        onChange={setTab}
        items={[
          { id: 'verbetes', label: 'Verbetes', content: list },
          {
            id: 'categorias',
            label: 'Categorias',
            content: (
              <ul className="grid gap-2 sm:grid-cols-2">
                {counts.map((g) => (
                  <li key={g.id}>
                    <button
                      type="button"
                      className="flex w-full items-center justify-between rounded-ww border border-line bg-surface p-3 text-left text-ink hover:border-line-control"
                      onClick={() => {
                        setGroup(g.id);
                        setTab('verbetes');
                      }}
                    >
                      <span className="font-medium">{g.label}</span>
                      <Badge>{g.n}</Badge>
                    </button>
                  </li>
                ))}
              </ul>
            ),
          },
          {
            id: 'fontes',
            label: 'Política de fontes',
            content: (
              <div className="flex flex-col gap-3">
                <p className="text-sm text-ink-secondary">Todo verbete indica a natureza da informação:</p>
                <ul className="grid gap-2 sm:grid-cols-2">
                  {SOURCE_TIERS.map((t) => (
                    <li key={t.id} className="rounded-ww border border-line bg-surface p-3">
                      <p className="font-medium text-ink">{t.label}</p>
                      <p className="mt-1 text-sm text-ink-secondary">{t.description}</p>
                    </li>
                  ))}
                </ul>
              </div>
            ),
          },
        ]}
      />
      <Modal open={!!entry} onClose={() => setOpenId(null)} title={entry?.name ?? ''} description={entry?.group} size="md">
        {entry && (
          <div className="flex flex-col gap-3 text-sm">
            {entry.aliases.length > 0 && <p className="text-ink-secondary">Também: {entry.aliases.join(', ')}</p>}
            <p className="text-ink">{entry.summary}</p>
            {entry.facts.length > 0 && (
              <ul className="list-disc pl-5 text-ink">
                {entry.facts.map((f) => (
                  <li key={f}>{f}</li>
                ))}
              </ul>
            )}
            {entry.futureNote && <p className="text-warning">{entry.futureNote}</p>}
            <p className="text-ink-secondary">
              Fonte: {entry.sources.join('; ') || 'não registrada'} · {entry.checked ? 'conferido no texto' : 'não conferido linha a linha'}
            </p>
          </div>
        )}
      </Modal>
    </>
  );
}
