import { useState } from 'react';
import { TextField } from '@/components/forms/TextField';
import { Button } from '@/components/ui/Button';
import { Select } from '@/components/ui/Select';
import * as actions from '@/services/persistence/actions';
import { useUiStore } from '@/stores/uiStore';
import { newOpId } from './opId';
import type { RecordsContext } from './useRecords';

type Horizon = 'immediate' | 'short' | 'long' | 'life' | 'undefined';
const HORIZON: { value: Horizon; label: string }[] = [
  { value: 'immediate', label: 'Imediato' },
  { value: 'short', label: 'Curto prazo' },
  { value: 'long', label: 'Longo prazo' },
  { value: 'life', label: 'Objetivo de vida' },
  { value: 'undefined', label: 'Sem prazo definido' },
];

/** Objetivo definido pelo jogador (§70): nunca inventado pelo sistema. */
export function ObjectiveForm({ ctx, onDone }: { ctx: RecordsContext; onDone: () => void }) {
  const notify = useUiStore((s) => s.notify);
  const [title, setTitle] = useState('');
  const [text, setText] = useState('');
  const [horizon, setHorizon] = useState<Horizon>('long');
  const [busy, setBusy] = useState(false);
  async function submit() {
    setBusy(true);
    const r = await actions.memoryCommand(ctx.campaignId, { type: 'record-objective', operationId: newOpId('obj'), at: ctx.campaign.state.time.clock.now, ownerId: ctx.campaign.protagonistId, title: title.trim(), text: text.trim(), horizon });
    setBusy(false);
    if (!r.ok) notify({ title: 'Objetivo não registrado', message: r.message, tone: 'warning' });
    else {
      setTitle('');
      setText('');
      onDone();
    }
  }
  return (
    <form className="flex flex-col gap-3 rounded-ww border border-line bg-surface p-3" onSubmit={(e) => { e.preventDefault(); if (title.trim()) void submit(); }}>
      <TextField label="Novo objetivo" value={title} onChange={setTitle} maxLength={200} required />
      <TextField label="Detalhes (opcional)" value={text} onChange={setText} maxLength={2000} multiline />
      <Select<Horizon> label="Horizonte" value={horizon} onChange={setHorizon} options={HORIZON} />
      <Button type="submit" size="sm" variant="primary" className="w-fit" loading={busy} disabled={!title.trim() || !!ctx.readOnly}>
        Registrar objetivo
      </Button>
    </form>
  );
}
