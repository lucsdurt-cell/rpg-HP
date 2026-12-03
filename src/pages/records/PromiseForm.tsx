import { useMemo, useState } from 'react';
import { DateField } from '@/components/forms/DateField';
import { TextField } from '@/components/forms/TextField';
import { Button } from '@/components/ui/Button';
import { Checkbox } from '@/components/ui/Checkbox';
import { Select } from '@/components/ui/Select';
import { dateOf, minuteOfDate } from '@/engine/time/calendar';
import * as actions from '@/services/persistence/actions';
import { useUiStore } from '@/stores/uiStore';
import { newOpId } from './opId';
import type { RecordsContext } from './useRecords';

/**
 * Registrar promessa feita AGORA pelo protagonista (a data é o instante atual do mundo; promessas
 * não podem ser inventadas no passado). Destinatários: pessoas que a campanha conhece de verdade.
 */
export function PromiseForm({ ctx, people, onDone }: { ctx: RecordsContext; people: { id: string; name: string }[]; onDone: () => void }) {
  const notify = useUiStore((s) => s.notify);
  const now = ctx.campaign.state.time.clock.now;
  const [recipient, setRecipient] = useState(people[0]?.id ?? '');
  const [content, setContent] = useState('');
  const [context, setContext] = useState('');
  const [hasDeadline, setHasDeadline] = useState(false);
  const today = useMemo(() => dateOf(now), [now]);
  const [deadline, setDeadline] = useState({ ...today, year: today.year + 1 });
  const [busy, setBusy] = useState(false);

  if (people.length === 0)
    return <p className="text-sm text-ink-secondary">Ainda não há pessoas conhecidas registradas nesta campanha para receber uma promessa. Pessoas encontradas passam a aparecer aqui.</p>;

  async function submit() {
    setBusy(true);
    const r = await actions.memoryCommand(ctx.campaignId, {
      type: 'record-promise',
      operationId: newOpId('prom'),
      at: now,
      authorId: ctx.campaign.protagonistId,
      recipientId: recipient,
      content: content.trim(),
      context: context.trim(),
      conditions: '',
      deadline: hasDeadline ? minuteOfDate(deadline, 23, 59) : null,
      witnesses: [],
    });
    setBusy(false);
    if (!r.ok) notify({ title: 'Promessa não registrada', message: r.message, tone: 'warning' });
    else {
      notify({ title: 'Promessa registrada', message: 'Ela permanece ativa até ser cumprida, quebrada, cancelada ou expirar.', tone: 'success' });
      setContent('');
      setContext('');
      onDone();
    }
  }

  return (
    <form
      className="flex flex-col gap-3 rounded-ww border border-line bg-surface p-3"
      onSubmit={(e) => {
        e.preventDefault();
        if (content.trim() && recipient) void submit();
      }}
    >
      <Select<string> label="Para quem" value={recipient} onChange={setRecipient} options={people.map((p) => ({ value: p.id, label: p.name }))} />
      <TextField label="O que foi prometido" value={content} onChange={setContent} maxLength={600} required multiline />
      <TextField label="Contexto (opcional)" value={context} onChange={setContext} maxLength={600} />
      <Checkbox label="Tem prazo" checked={hasDeadline} onChange={setHasDeadline} />
      {hasDeadline && <DateField legend="Prazo" value={deadline} onChange={setDeadline} />}
      <Button type="submit" size="sm" variant="primary" className="w-fit" loading={busy} disabled={!content.trim() || !!ctx.readOnly}>
        Registrar promessa
      </Button>
    </form>
  );
}
