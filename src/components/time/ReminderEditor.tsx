import { useState } from 'react';
import { DateField } from '@/components/forms/DateField';
import { TextField } from '@/components/forms/TextField';
import { TimeField } from '@/components/forms/TimeField';
import { Button } from '@/components/ui/Button';
import { Modal } from '@/components/ui/Modal';
import { Select } from '@/components/ui/Select';
import type { ReminderForm } from '@/engine/time/presentation/forms';
import { EVENT_INTERRUPTION_OPTIONS, RELEVANCE_OPTIONS } from '@/engine/time/presentation/options';

export interface ReminderEditorProps {
  open: boolean;
  initial: ReminderForm;
  onSubmit: (form: ReminderForm) => Promise<boolean>;
  onClose: () => void;
  busy: boolean;
}

/** Lembrete pessoal: um acontecimento visível na data escolhida, que pode interromper avanços. */
export function ReminderEditor({ open, initial, onSubmit, onClose, busy }: ReminderEditorProps) {
  const [f, setF] = useState<ReminderForm>(initial);
  const problem = !f.title.trim() ? 'Informe um título.' : null;
  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Novo lembrete"
      description="O lembrete aparece no calendário e nos próximos acontecimentos. Não muda nada no mundo por si só."
      footer={
        <>
          {problem && <p className="mr-auto self-center text-xs text-warning">{problem}</p>}
          <Button variant="ghost" onClick={onClose}>Cancelar</Button>
          <Button variant="primary" disabled={!!problem} loading={busy} loadingLabel="Salvando…" onClick={() => void onSubmit(f)}>Criar lembrete</Button>
        </>
      }
    >
      <div className="flex flex-col gap-4">
        <TextField label="Título" value={f.title} onChange={(title) => setF({ ...f, title })} maxLength={120} required />
        <div className="grid grid-cols-1 items-end gap-3 sm:grid-cols-[1fr_auto]">
          <DateField legend="Data" value={f.date} onChange={(date) => setF({ ...f, date })} />
          <TimeField label="Horário" value={f.minute} onChange={(minute) => setF({ ...f, minute })} />
        </div>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <Select label="Relevância" value={f.relevance} options={RELEVANCE_OPTIONS} onChange={(relevance) => setF({ ...f, relevance })} />
          <Select label="Interrupção do avanço" value={f.interruption} options={EVENT_INTERRUPTION_OPTIONS} onChange={(interruption) => setF({ ...f, interruption })} />
        </div>
      </div>
    </Modal>
  );
}
