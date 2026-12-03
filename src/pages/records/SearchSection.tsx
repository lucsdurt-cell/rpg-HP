import { useState } from 'react';
import { SearchInput } from '@/components/ui/SearchInput';
import { Select } from '@/components/ui/Select';
import { ENTRY_KIND_LABEL } from '@/engine/memory/presentation';
import type { EntryKind } from '@/services/validation/memorySchemas';
import { QueryList } from './QueryList';
import { useDebounced, type RecordsContext } from './useRecords';

const KINDS: EntryKind[] = ['event', 'decision', 'promise', 'objective', 'person', 'journal', 'chapter', 'summary', 'consequence', 'knowledge', 'memory', 'item', 'achievement'];

/**
 * Pesquisa (§107): nome, assunto, projeto, acontecimento ou palavra-chave. Debounce de 300 ms; a
 * correspondência é feita só sobre o texto autorizado (segredos nunca aparecem em trechos).
 */
export function SearchSection({ ctx, onOpen }: { ctx: RecordsContext; onOpen: (id: string) => void }) {
  const [text, setText] = useState('');
  const [kind, setKind] = useState<EntryKind | 'all'>('all');
  const q = useDebounced(text.trim(), 300);
  return (
    <div className="flex flex-col gap-3">
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-[minmax(0,1fr)_14rem]">
        <SearchInput label="Pesquisar registros" value={text} onValueChange={setText} placeholder="Nome, assunto, projeto, acontecimento…" />
        <Select<EntryKind | 'all'> label="Categoria" value={kind} onChange={setKind} options={[{ value: 'all', label: 'Todas' }, ...KINDS.map((k) => ({ value: k, label: ENTRY_KIND_LABEL[k] }))]} />
      </div>
      {q.length < 2 ? (
        <p className="text-sm text-ink-secondary">Digite pelo menos 2 letras. A busca ignora acentos e maiúsculas.</p>
      ) : (
        <QueryList ctx={ctx} filter={{ text: q, kinds: kind === 'all' ? undefined : [kind], sort: 'relevance' }} onOpen={onOpen} emptyTitle="Nada encontrado" emptyText="Nenhum registro conhecido corresponde à pesquisa." />
      )}
    </div>
  );
}
