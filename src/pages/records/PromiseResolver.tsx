import { useState } from 'react';
import { TextField } from '@/components/forms/TextField';
import { Button } from '@/components/ui/Button';
import { Checkbox } from '@/components/ui/Checkbox';
import { Select } from '@/components/ui/Select';
import { PROMISE_STATE_LABEL } from '@/engine/memory/promises';
import { entryRow } from '@/engine/memory/presentation';
import { useAsync } from '@/hooks/useAsync';
import * as actions from '@/services/persistence/actions';
import { useUiStore } from '@/stores/uiStore';
import { newOpId } from './opId';
import type { RecordsContext } from './useRecords';

type To = 'fulfilled' | 'broken' | 'cancelled' | 'expired' | 'impossible';

/**
 * Resolver promessa (§106). "Cumprida" exige um acontecimento registrado como evidência — ou uma
 * correção com motivo. Prazos só expiram depois de vencidos. O motor valida tudo; aqui só se escolhe.
 */
export function PromiseResolver({ ctx, promiseId, onDone }: { ctx: RecordsContext; promiseId: string; onDone: () => void }) {
  const notify = useUiStore((s) => s.notify);
  const [to, setTo] = useState<To>('fulfilled');
  const [note, setNote] = useState('');
  const [evidence, setEvidence] = useState('');
  const [correction, setCorrection] = useState(false);
  const [busy, setBusy] = useState(false);
  // Evidência: acontecimentos ou decisões confirmados que o protagonista conhece (o serviço confere a existência).
  const events = useAsync(() => actions.queryEntries(ctx.campaignId, ctx.viewer, { kinds: ['event', 'decision'], limit: 60, sort: 'recent' }), [ctx.campaignId, ctx.version]);
  const options = events.status === 'ready' ? events.data.items.map((v) => entryRow(v)) : [];
  const evidenceRow = options.find((o) => o.id === evidence);

  async function submit() {
    setBusy(true);
    const r = await actions.memoryCommand(ctx.campaignId, {
      type: 'resolve-promise',
      operationId: newOpId('prom-res'),
      id: promiseId,
      to,
      at: ctx.campaign.state.time.clock.now,
      note: note.trim(),
      // Só "Cumprida" leva evidência; outros estados não citam um registro como cumprimento.
      evidence: to === 'fulfilled' && evidenceRow ? [{ kind: evidenceRow.kind === 'decision' ? 'decision' : 'event', id: evidenceRow.id, rel: 'resolves' }] : [],
      correction,
    });
    setBusy(false);
    if (!r.ok) notify({ title: 'Promessa não alterada', message: r.message, tone: 'warning' });
    else {
      notify({ title: 'Promessa atualizada', message: `Novo estado: ${PROMISE_STATE_LABEL[to]}.`, tone: 'success' });
      onDone();
    }
  }

  return (
    <fieldset className="flex flex-col gap-3 rounded-ww border border-line p-3">
      <legend className="px-1 text-sm font-medium text-heading">Atualizar promessa</legend>
      <Select<To>
        label="Novo estado"
        value={to}
        onChange={setTo}
        options={(['fulfilled', 'broken', 'cancelled', 'expired', 'impossible'] as const).map((v) => ({ value: v, label: PROMISE_STATE_LABEL[v] }))}
      />
      {to === 'fulfilled' && (
        <Select<string>
          label="Acontecimento ou decisão que cumpre a promessa"
          value={evidence}
          onChange={setEvidence}
          description="Obrigatório, a menos que seja uma correção com motivo."
          options={[{ value: '', label: '— nenhum selecionado —' }, ...options.map((o) => ({ value: o.id, label: `${o.date} — ${o.kindLabel}: ${o.title}`.slice(0, 120) }))]}
        />
      )}
      <TextField label="O que aconteceu" value={note} onChange={setNote} maxLength={300} multiline />
      <Checkbox label="É uma correção (registro anterior estava errado)" description="Correções exigem motivo descrito e ficam no histórico." checked={correction} onChange={setCorrection} />
      <Button size="sm" variant="primary" className="w-fit" loading={busy} onClick={() => void submit()}>
        Confirmar
      </Button>
    </fieldset>
  );
}
