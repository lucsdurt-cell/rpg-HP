import { useState } from 'react';
import { TextField } from '@/components/forms/TextField';
import { Button } from '@/components/ui/Button';
import { Select } from '@/components/ui/Select';
import * as actions from '@/services/persistence/actions';
import { useUiStore } from '@/stores/uiStore';
import { newOpId } from './opId';
import type { RecordsContext } from './useRecords';

type NoteKind = 'player-note' | 'character-note';

/**
 * Criar ou editar anotações (§72). Notas do jogador são externas: personagens nunca as conhecem.
 * Notas do personagem são o diário do protagonista. Edições ficam no histórico de alterações.
 */
export function NoteEditor({ ctx, edit, onDone }: { ctx: RecordsContext; edit?: { id: string; title: string; body: string; tags: string[] }; onDone: () => void }) {
  const notify = useUiStore((s) => s.notify);
  const [title, setTitle] = useState(edit?.title ?? '');
  const [body, setBody] = useState(edit?.body ?? '');
  const [tags, setTags] = useState((edit?.tags ?? []).join(', '));
  const [kind, setKind] = useState<NoteKind>('player-note');
  const [reason, setReason] = useState('');
  const [busy, setBusy] = useState(false);
  const [open, setOpen] = useState(!edit);

  if (edit && !open)
    return (
      <Button size="sm" variant="secondary" className="w-fit" onClick={() => setOpen(true)}>
        Editar anotação
      </Button>
    );

  async function submit() {
    setBusy(true);
    const tagList = tags.split(',').map((t) => t.trim()).filter(Boolean).slice(0, 30);
    const cmd = edit
      ? { type: 'edit-note', operationId: newOpId('edit'), id: edit.id, title: title.trim(), body, tags: tagList, reason: reason.trim() }
      : { type: 'create-note', operationId: newOpId('nota'), at: ctx.campaign.state.time.clock.now, title: title.trim(), body, entryKind: kind, tags: tagList };
    const r = await actions.memoryCommand(ctx.campaignId, cmd);
    setBusy(false);
    if (!r.ok) {
      notify({ title: 'Anotação não salva', message: r.message, tone: 'danger' });
      return;
    }
    notify({ title: edit ? 'Anotação atualizada' : 'Anotação criada', message: 'Gravada no diário da campanha.', tone: 'success' });
    if (!edit) {
      setTitle('');
      setBody('');
      setTags('');
    } else setOpen(false);
    onDone();
  }

  return (
    <form
      className="flex flex-col gap-3 rounded-ww border border-line bg-surface p-3"
      onSubmit={(e) => {
        e.preventDefault();
        if (title.trim()) void submit();
      }}
    >
      <TextField label="Título" value={title} onChange={setTitle} maxLength={200} required />
      <TextField label="Texto" value={body} onChange={setBody} maxLength={20_000} multiline />
      <TextField label="Etiquetas (separadas por vírgula)" value={tags} onChange={setTags} maxLength={400} />
      {!edit && (
        <Select<NoteKind>
          label="Tipo de anotação"
          value={kind}
          onChange={setKind}
          options={[
            { value: 'player-note', label: 'Nota do jogador (fora do mundo; personagens não sabem)' },
            { value: 'character-note', label: 'Diário do protagonista (o personagem escreveu)' },
          ]}
        />
      )}
      {edit && <TextField label="Motivo da edição (opcional)" value={reason} onChange={setReason} maxLength={200} />}
      <div className="flex flex-wrap gap-2">
        <Button type="submit" size="sm" variant="primary" loading={busy} disabled={!title.trim() || !!ctx.readOnly}>
          {edit ? 'Salvar edição' : 'Criar anotação'}
        </Button>
        {edit && (
          <Button size="sm" variant="ghost" onClick={() => setOpen(false)}>
            Cancelar
          </Button>
        )}
      </div>
      {ctx.readOnly && <p className="text-xs text-warning">{ctx.readOnly}</p>}
    </form>
  );
}
