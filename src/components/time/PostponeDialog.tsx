import { useState } from 'react';
import { DateField } from '@/components/forms/DateField';
import { TextField } from '@/components/forms/TextField';
import { TimeField } from '@/components/forms/TimeField';
import { Button } from '@/components/ui/Button';
import { Modal } from '@/components/ui/Modal';
import type { WorldDate } from '@/engine/time/calendar';

export interface PostponeValue {
  date: WorldDate;
  minute: number;
  reason: string;
}

export interface PostponeDialogProps {
  open: boolean;
  title: string;
  initial: PostponeValue;
  onConfirm: (value: PostponeValue) => Promise<boolean>;
  onClose: () => void;
  busy: boolean;
}

/** Nova data de um compromisso adiado (precisa estar no futuro; o motor confere). */
export function PostponeDialog({ open, title, initial, onConfirm, onClose, busy }: PostponeDialogProps) {
  const [v, setV] = useState<PostponeValue>(initial);
  return (
    <Modal
      open={open}
      onClose={onClose}
      title={title}
      description="O compromisso volta a ficar planejado na nova data."
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>Cancelar</Button>
          <Button variant="primary" loading={busy} loadingLabel="Adiando…" onClick={() => void onConfirm(v)}>Adiar</Button>
        </>
      }
    >
      <div className="flex flex-col gap-4">
        <DateField legend="Nova data" value={v.date} onChange={(date) => setV({ ...v, date })} />
        <TimeField label="Novo horário" value={v.minute} onChange={(minute) => setV({ ...v, minute })} />
        <TextField label="Motivo (opcional)" value={v.reason} onChange={(reason) => setV({ ...v, reason })} maxLength={180} />
      </div>
    </Modal>
  );
}
