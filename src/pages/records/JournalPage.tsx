import { useState } from 'react';
import { BookOpenText, NotebookPen } from 'lucide-react';
import { Link } from 'react-router-dom';
import { Button } from '@/components/ui/Button';
import { SectionHeader } from '@/components/ui/SectionHeader';
import { Select } from '@/components/ui/Select';
import { Tabs } from '@/components/ui/Tabs';
import { buttonClasses } from '@/components/ui/buttonStyles';
import { summaryPeriod } from '@/engine/memory/presentation';
import { useRouteTab } from '@/hooks/useRouteTab';
import * as actions from '@/services/persistence/actions';
import { useUiStore } from '@/stores/uiStore';
import { EntryDetail } from './EntryDetail';
import { NoteEditor } from './NoteEditor';
import { QueryList } from './QueryList';
import { RecordsUnavailable } from './RecordsUnavailable';
import { SearchSection } from './SearchSection';
import { TimelineSection } from './TimelineSection';
import { useRecords, type RecordsContext } from './useRecords';

const TABS = ['linha-do-tempo', 'capitulos', 'notas', 'resumos', 'pesquisa'] as const;

/** Módulo "Diário" (§104–§105): grimório com linha do tempo, capítulos, anotações, resumos e pesquisa. */
export function JournalPage() {
  const { ctx, reason } = useRecords();
  const [tab, setTab] = useRouteTab(TABS, 'linha-do-tempo');
  const [open, setOpen] = useState<string | null>(null);
  const [refresh, setRefresh] = useState(0);
  if (!ctx) return <RecordsUnavailable reason={reason} title="Diário indisponível" icon={<NotebookPen />} />;
  const bump = () => setRefresh((n) => n + 1);
  return (
    <div className="mx-auto max-w-4xl">
      <SectionHeader as="h1" eyebrow="Registros" title="Diário" className="mb-5"
        description="A memória permanente da campanha: o que aconteceu, o que foi decidido e o que você anotou. Mostra apenas o que o protagonista conhece." />
      <div className="ww-frame rounded-ww bg-surface p-3 sm:p-5">
        <Tabs
          label="Seções do diário"
          value={tab}
          onChange={setTab}
          items={[
            { id: 'linha-do-tempo', label: 'Linha do tempo', content: <TimelineSection key={refresh} ctx={ctx} onOpen={setOpen} /> },
            {
              id: 'capitulos',
              label: 'Capítulos',
              content: (
                <QueryList ctx={ctx} filter={{ kinds: ['chapter'], sort: 'oldest' }} onOpen={setOpen} refreshKey={refresh}
                  emptyTitle="Nenhum capítulo registrado ainda"
                  emptyText="Capítulos narrativos são produzidos pelo mestre de RPG (etapa 6). Nada é inventado para preencher esta biblioteca." />
              ),
            },
            {
              id: 'notas',
              label: 'Anotações',
              content: (
                <div className="flex flex-col gap-4">
                  <NoteEditor ctx={ctx} onDone={bump} />
                  <QueryList ctx={ctx} filter={{ kinds: ['journal'], sort: 'recent' }} onOpen={setOpen} refreshKey={refresh} emptyTitle="Nenhuma anotação" emptyText="Use o formulário acima para criar a primeira." />
                </div>
              ),
            },
            { id: 'resumos', label: 'Resumos e relatórios', content: <SummariesSection ctx={ctx} onOpen={setOpen} refresh={refresh} onCreated={bump} /> },
            { id: 'pesquisa', label: 'Pesquisa', content: <SearchSection ctx={ctx} onOpen={setOpen} /> },
          ]}
        />
      </div>
      <EntryDetail ctx={ctx} id={open} onClose={() => setOpen(null)} onChanged={bump} />
    </div>
  );
}

function SummariesSection({ ctx, onOpen, refresh, onCreated }: { ctx: RecordsContext; onOpen: (id: string) => void; refresh: number; onCreated: () => void }) {
  const notify = useUiStore((s) => s.notify);
  const [level, setLevel] = useState<'week' | 'month' | 'year' | 'decade'>('month');
  const [busy, setBusy] = useState(false);
  async function generate() {
    setBusy(true);
    try {
      const p = summaryPeriod(level, ctx.campaign.state.time.clock.now);
      await actions.summarize(ctx.campaignId, level, p.start, p.end, p.label, ctx.viewer);
      notify({ title: 'Resumo gerado', message: 'Gerado por regras a partir dos registros (os originais continuam guardados).', tone: 'success' });
      onCreated();
    } catch (e) {
      notify({ title: 'Resumo não gerado', message: e instanceof Error ? e.message : 'Erro desconhecido.', tone: 'danger' });
    } finally {
      setBusy(false);
    }
  }
  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-col gap-2 rounded-ww border border-line bg-surface p-3">
        <p className="text-sm text-ink-secondary">Resumos condensam períodos longos sem apagar nada. Relatórios de avanço do tempo ficam em Passagem do tempo.</p>
        <div className="flex flex-wrap items-end gap-2">
          <Select<'week' | 'month' | 'year' | 'decade'> label="Período até hoje" value={level} onChange={setLevel}
            options={[{ value: 'week', label: 'Última semana' }, { value: 'month', label: 'Último mês (30 dias)' }, { value: 'year', label: 'Último ano (365 dias)' }, { value: 'decade', label: 'Última década' }]} />
          <Button size="sm" variant="primary" loading={busy} disabled={!!ctx.readOnly} onClick={() => void generate()}>
            Gerar resumo
          </Button>
          <Link to="../tempo?aba=report" relative="path" className={buttonClasses('ghost', 'sm')}>
            <BookOpenText aria-hidden className="mr-1.5 size-4" /> Relatórios do tempo
          </Link>
        </div>
      </div>
      <QueryList ctx={ctx} filter={{ kinds: ['summary'], sort: 'recent' }} onOpen={onOpen} refreshKey={refresh} emptyTitle="Nenhum resumo ainda" emptyText="Gere um resumo acima quando houver registros no período." />
    </div>
  );
}
