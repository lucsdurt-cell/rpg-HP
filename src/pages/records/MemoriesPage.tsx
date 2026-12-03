import { useMemo, useState } from 'react';
import { Brain, CalendarDays, FolderKanban } from 'lucide-react';
import { Link } from 'react-router-dom';
import { EmptyState } from '@/components/feedback/EmptyState';
import { Badge } from '@/components/ui/Badge';
import { Panel } from '@/components/ui/Panel';
import { SectionHeader } from '@/components/ui/SectionHeader';
import { Select } from '@/components/ui/Select';
import { Tabs } from '@/components/ui/Tabs';
import { buttonClasses } from '@/components/ui/buttonStyles';
import { PROMISE_STATE_LABEL } from '@/engine/memory/promises';
import { commitmentsView, projectsListView, type CommitmentView } from '@/engine/memory/presentation';
import { useAsync } from '@/hooks/useAsync';
import { useRouteTab } from '@/hooks/useRouteTab';
import * as actions from '@/services/persistence/actions';
import { PROMISE_STATE_IDS, type PromiseState } from '@/services/validation/memorySchemas';
import { EntryDetail } from './EntryDetail';
import { NoteEditor } from './NoteEditor';
import { ObjectiveForm } from './ObjectiveForm';
import { PromiseForm } from './PromiseForm';
import { QueryList } from './QueryList';
import { RecordsUnavailable } from './RecordsUnavailable';
import { useRecords, type RecordsContext } from './useRecords';

const TABS = ['recentes', 'importantes', 'pessoas', 'promessas', 'compromissos', 'objetivos', 'projetos', 'descobertas', 'historicos', 'notas'] as const;

/** Módulo "Memórias" (§103): painel organizado, só com informações autorizadas ao jogador. */
export function MemoriesPage() {
  const { ctx, reason } = useRecords();
  const [tab, setTab] = useRouteTab(TABS, 'recentes');
  const [open, setOpen] = useState<string | null>(null);
  const [refresh, setRefresh] = useState(0);
  if (!ctx) return <RecordsUnavailable reason={reason} title="Memórias indisponíveis" icon={<Brain />} />;
  const bump = () => setRefresh((n) => n + 1);
  const q = (filter: Parameters<typeof QueryList>[0]['filter'], emptyTitle: string, emptyText: string) => (
    <QueryList ctx={ctx} filter={filter} onOpen={setOpen} refreshKey={refresh} emptyTitle={emptyTitle} emptyText={emptyText} />
  );
  return (
    <div className="mx-auto max-w-5xl">
      <SectionHeader as="h1" eyebrow="Registros" title="Memórias" className="mb-5"
        description="O que o protagonista viveu, sabe, prometeu e pretende. Informações que ele não conhece não aparecem aqui." />
      <Tabs
        label="Seções de memórias"
        value={tab}
        onChange={setTab}
        items={[
          { id: 'recentes', label: 'Recentes', content: q({ kinds: ['event', 'decision', 'promise', 'memory', 'knowledge', 'achievement', 'person', 'objective'], sort: 'recent' }, 'Nenhuma memória ainda', 'O que acontecer na campanha passa a ser lembrado aqui.') },
          { id: 'importantes', label: 'Importantes', content: q({ minImportance: 'important', sort: 'importance' }, 'Nenhuma memória importante', 'Marcos, decisões e promessas importantes aparecem aqui; fixe registros para mantê-los à vista.') },
          { id: 'pessoas', label: 'Pessoas', content: <PeopleSection ctx={ctx} onOpen={setOpen} refresh={refresh} /> },
          { id: 'promessas', label: 'Promessas', content: <PromisesSection ctx={ctx} onOpen={setOpen} refresh={refresh} onChanged={bump} /> },
          { id: 'compromissos', label: 'Compromissos', content: <CommitmentsSection ctx={ctx} /> },
          {
            id: 'objetivos',
            label: 'Objetivos',
            content: (
              <div className="flex flex-col gap-4">
                <ObjectiveForm ctx={ctx} onDone={bump} />
                {q({ kinds: ['objective'], sort: 'recent' }, 'Nenhum objetivo registrado', 'Objetivos são definidos pelo jogador — nunca inventados pelo sistema.')}
              </div>
            ),
          },
          { id: 'projetos', label: 'Projetos', content: <ProjectsSection ctx={ctx} /> },
          { id: 'descobertas', label: 'Descobertas', content: q({ kinds: ['knowledge', 'event'], tag: 'descoberta', sort: 'recent' }, 'Nenhuma descoberta registrada', 'Conhecimentos e descobertas aparecem conforme o personagem aprende algo novo.') },
          { id: 'historicos', label: 'Acontecimentos', content: q({ kinds: ['event', 'decision', 'achievement', 'consequence'], sort: 'recent' }, 'Nenhum acontecimento registrado', 'Acontecimentos processados pelo motor (avanços, ranks, projetos, compromissos) entram aqui.') },
          {
            id: 'notas',
            label: 'Anotações',
            content: (
              <div className="flex flex-col gap-4">
                <NoteEditor ctx={ctx} onDone={bump} />
                {q({ kinds: ['journal'], sort: 'recent' }, 'Nenhuma anotação', 'Crie notas pessoais acima.')}
              </div>
            ),
          },
        ]}
      />
      <EntryDetail ctx={ctx} id={open} onClose={() => setOpen(null)} onChanged={bump} />
    </div>
  );
}

function PeopleSection({ ctx, onOpen, refresh }: { ctx: RecordsContext; onOpen: (id: string) => void; refresh: number }) {
  const family = ctx.campaign.state.family;
  return (
    <div className="flex flex-col gap-4">
      <Panel title="Família (da criação do personagem)" count={family.length} collapsible>
        {family.length === 0 ? (
          <p className="text-sm text-ink-secondary">Nenhum familiar registrado na criação.</p>
        ) : (
          <ul className="flex flex-col gap-1 text-sm">
            {family.map((m) => (
              <li key={m.id} className="text-ink">{[m.firstName, m.lastName].filter(Boolean).join(' ') || 'Familiar sem nome'}</li>
            ))}
          </ul>
        )}
      </Panel>
      <QueryList ctx={ctx} filter={{ kinds: ['person'], sort: 'recent' }} onOpen={onOpen} refreshKey={refresh} emptyTitle="Nenhuma outra pessoa conhecida registrada" emptyText="Pessoas encontradas durante a história passam a ser lembradas aqui (NPCs autônomos chegam na etapa 9)." />
    </div>
  );
}

function PromisesSection({ ctx, onOpen, refresh, onChanged }: { ctx: RecordsContext; onOpen: (id: string) => void; refresh: number; onChanged: () => void }) {
  const [state, setState] = useState<PromiseState | 'all'>('active');
  const persons = useAsync(() => actions.queryEntries(ctx.campaignId, ctx.viewer, { kinds: ['person'], limit: 200 }), [ctx.campaignId, ctx.version, refresh]);
  const people = useMemo(() => {
    const fam = ctx.campaign.state.family.map((m) => ({ id: m.id, name: [m.firstName, m.lastName].filter(Boolean).join(' ') || 'Familiar sem nome' }));
    const known = persons.status === 'ready' ? persons.data.items.flatMap((v) => (v.entry.data.kind === 'person' ? [{ id: v.entry.data.characterId, name: v.title }] : [])) : [];
    return [...fam, ...known];
  }, [ctx.campaign.state.family, persons]);
  return (
    <div className="flex flex-col gap-4">
      <Panel title="Registrar promessa feita agora" collapsible defaultOpen={false}>
        <PromiseForm ctx={ctx} people={people} onDone={onChanged} />
      </Panel>
      <Select<PromiseState | 'all'> label="Mostrar" value={state} onChange={setState}
        options={[{ value: 'all', label: 'Todas' }, ...PROMISE_STATE_IDS.map((s) => ({ value: s, label: PROMISE_STATE_LABEL[s] }))]} />
      <QueryList ctx={ctx} filter={{ kinds: ['promise'], states: state === 'all' ? undefined : [state], sort: 'recent' }} onOpen={onOpen} refreshKey={refresh}
        emptyTitle="Nenhuma promessa neste estado" emptyText="Promessas ficam ativas até serem cumpridas (com evidência), quebradas, canceladas ou expirarem — o tempo sozinho não as apaga." />
    </div>
  );
}

function CommitmentList({ items, empty }: { items: CommitmentView[]; empty: string }) {
  if (items.length === 0) return <p className="text-sm text-ink-secondary">{empty}</p>;
  return (
    <ul className="flex flex-col gap-1.5">
      {items.map((c) => (
        <li key={c.id} className="flex flex-wrap items-center gap-2 rounded-ww border border-line bg-surface px-3 py-2 text-sm">
          <span className="min-w-0 break-words font-medium text-ink">{c.title}</span>
          <span className="text-ink-muted">{c.when}</span>
          <Badge tone="neutral">{c.status}</Badge>
          {c.participants > 0 && <span className="text-xs text-ink-muted">{c.participants} participante(s)</span>}
        </li>
      ))}
    </ul>
  );
}

function CommitmentsSection({ ctx }: { ctx: RecordsContext }) {
  const v = useMemo(() => commitmentsView(ctx.campaign.state.time), [ctx.campaign.state.time]);
  return (
    <div className="flex flex-col gap-4">
      <p className="text-sm text-ink-secondary">Compromissos vêm da agenda (fonte única, sem cópias). Para criar ou editar, use o Calendário.</p>
      <Panel title="Futuros" count={v.upcoming.length} collapsible>
        <CommitmentList items={v.upcoming} empty="Nenhum compromisso futuro." />
      </Panel>
      <Panel title="Concluídos e passados" count={v.past.length} collapsible defaultOpen={false}>
        <CommitmentList items={v.past} empty="Nenhum compromisso concluído ainda." />
      </Panel>
      <Link to="../calendario" relative="path" className={buttonClasses('secondary', 'sm') + ' w-fit'}>
        <CalendarDays aria-hidden className="mr-1.5 size-4" /> Abrir Calendário e agenda
      </Link>
    </div>
  );
}

function ProjectsSection({ ctx }: { ctx: RecordsContext }) {
  const list = useMemo(() => projectsListView(ctx.campaign.state.time), [ctx.campaign.state.time]);
  return (
    <div className="flex flex-col gap-3">
      {list.length === 0 ? (
        <EmptyState compact title="Nenhum projeto" description="Projetos de longo prazo são criados em Tempo e rotina → Projetos. Mudanças de estado ficam registradas na memória." />
      ) : (
        <ul className="flex flex-col gap-1.5">
          {list.map((p) => (
            <li key={p.id} className="flex flex-wrap items-center gap-2 rounded-ww border border-line bg-surface px-3 py-2 text-sm">
              <span className="font-medium text-ink">{p.title}</span>
              <Badge tone="neutral">{p.status}</Badge>
              {p.objective && <span className="min-w-0 break-words text-ink-secondary">{p.objective}</span>}
            </li>
          ))}
        </ul>
      )}
      <Link to="../projetos" relative="path" className={buttonClasses('secondary', 'sm') + ' w-fit'}>
        <FolderKanban aria-hidden className="mr-1.5 size-4" /> Abrir Projetos
      </Link>
    </div>
  );
}
