import { useMemo, useState } from 'react';
import { DateField } from '@/components/forms/DateField';
import { ErrorState } from '@/components/feedback/ErrorState';
import { LoadingState } from '@/components/feedback/LoadingState';
import { Button } from '@/components/ui/Button';
import { Checkbox } from '@/components/ui/Checkbox';
import { Select } from '@/components/ui/Select';
import { IMPORTANCE_LABEL, entryRow } from '@/engine/memory/presentation';
import { dateOf, minuteOfDate } from '@/engine/time/calendar';
import { useAsync } from '@/hooks/useAsync';
import * as actions from '@/services/persistence/actions';
import type { TimelineGroup } from '@/services/persistence/memoryDb';
import { IMPORTANCE_IDS, type Importance } from '@/services/validation/memorySchemas';
import { EntryList } from './EntryList';
import type { RecordsContext } from './useRecords';

const GROUPS: { value: TimelineGroup; label: string }[] = [
  { value: 'day', label: 'Por dia' },
  { value: 'month', label: 'Por mês' },
  { value: 'year', label: 'Por ano' },
  { value: 'decade', label: 'Por década' },
  { value: 'arc', label: 'Por saga' },
];

/** Linha do tempo pessoal (§98): ordem cronológica decrescente, paginada pelo índice de data. */
export function TimelineSection({ ctx, onOpen }: { ctx: RecordsContext; onOpen: (id: string) => void }) {
  const [group, setGroup] = useState<TimelineGroup>('month');
  const [minImportance, setMinImportance] = useState<Importance>('trivial');
  const [usePeriod, setUsePeriod] = useState(false);
  const today = useMemo(() => dateOf(ctx.campaign.state.time.clock.now), [ctx.campaign.state.time.clock.now]);
  const [until, setUntil] = useState(today);
  const [cursor, setCursor] = useState<(number | null)[]>([null]);
  const before = cursor[cursor.length - 1] ?? (usePeriod ? minuteOfDate(until, 23, 59) + 1 : null);
  const page = useAsync(() => actions.timeline(ctx.campaignId, ctx.viewer, group, { before, limit: 60, minImportance }), [ctx.campaignId, ctx.version, group, before, minImportance]);
  const resetPages = () => setCursor([null]);

  return (
    <div className="flex flex-col gap-3">
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <Select<TimelineGroup> label="Agrupar" value={group} onChange={(g) => { setGroup(g); resetPages(); }} options={GROUPS} />
        <Select<Importance> label="Importância mínima" value={minImportance} onChange={(v) => { setMinImportance(v); resetPages(); }} options={IMPORTANCE_IDS.map((i) => ({ value: i, label: IMPORTANCE_LABEL[i] }))} />
      </div>
      <Checkbox label="Filtrar período (mostrar até uma data)" checked={usePeriod} onChange={(v) => { setUsePeriod(v); resetPages(); }} />
      {usePeriod && <DateField legend="Até" value={until} onChange={(d) => { setUntil(d); resetPages(); }} />}
      {page.status === 'loading' && <LoadingState label="Carregando linha do tempo…" />}
      {page.status === 'error' && <ErrorState message={page.message} />}
      {page.status === 'ready' && (
        <>
          {page.data.groups.length === 0 && <EntryList rows={[]} onOpen={onOpen} emptyTitle="Nada registrado neste período" emptyText="Acontecimentos, decisões, promessas e marcos aparecem aqui conforme a vida do personagem avança." />}
          {page.data.groups.map((g) => (
            <section key={g.key} aria-label={g.label} className="flex flex-col gap-2">
              <h3 className="border-b border-accent/40 pb-1 font-display text-base text-heading">{g.label}</h3>
              <EntryList rows={g.items.map((v) => entryRow(v))} onOpen={onOpen} emptyTitle="Vazio" />
            </section>
          ))}
          <div className="flex flex-wrap gap-2">
            {cursor.length > 1 && (
              <Button size="sm" variant="ghost" onClick={() => setCursor((c) => c.slice(0, -1))}>
                Mais recentes
              </Button>
            )}
            {page.data.nextBefore !== null && (
              <Button size="sm" variant="ghost" onClick={() => setCursor((c) => [...c, page.data.nextBefore])}>
                Mais antigos
              </Button>
            )}
          </div>
        </>
      )}
    </div>
  );
}
