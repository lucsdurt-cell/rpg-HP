import { useEffect, useState, type ReactNode } from 'react';
import { TextField } from '@/components/forms/TextField';
import { Button } from './Button';
import { Modal } from './Modal';

export interface PromptDialogProps {
  open: boolean;
  title: string;
  description?: ReactNode;
  label: string;
  initialValue?: string;
  maxLength?: number;
  confirmLabel?: string;
  /** Segundo campo opcional (ex.: descrição de um salvamento). */
  secondary?: { label: string; maxLength: number; initialValue?: string };
  busy?: boolean;
  onConfirm: (value: string, secondary: string) => void;
  onCancel: () => void;
}

/** Diálogo com campo de texto (renomear, nomear salvamento/ramificação). */
export function PromptDialog({ open, title, description, label, initialValue = '', maxLength = 120, confirmLabel = 'Confirmar', secondary, busy, onConfirm, onCancel }: PromptDialogProps) {
  const [value, setValue] = useState(initialValue);
  const [second, setSecond] = useState(secondary?.initialValue ?? '');
  useEffect(() => {
    if (open) {
      setValue(initialValue);
      setSecond(secondary?.initialValue ?? '');
    }
  }, [open, initialValue, secondary?.initialValue]);
  const empty = value.trim().length === 0;
  return (
    <Modal
      open={open}
      onClose={onCancel}
      title={title}
      description={description}
      size="sm"
      footer={
        <>
          <Button variant="ghost" onClick={onCancel}>
            Cancelar
          </Button>
          <Button variant="primary" disabled={empty} loading={busy} onClick={() => onConfirm(value.trim(), second.trim())}>
            {confirmLabel}
          </Button>
        </>
      }
    >
      <form
        className="flex flex-col gap-3"
        onSubmit={(e) => {
          e.preventDefault();
          if (!empty) onConfirm(value.trim(), second.trim());
        }}
      >
        <TextField label={label} value={value} onChange={setValue} maxLength={maxLength} required error={empty ? 'Informe um nome.' : undefined} />
        {secondary && <TextField label={secondary.label} value={second} onChange={setSecond} maxLength={secondary.maxLength} multiline />}
      </form>
    </Modal>
  );
}
