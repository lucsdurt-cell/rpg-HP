import { useState } from 'react';
import { DateField } from '@/components/forms/DateField';
import { NumberField } from '@/components/forms/NumberField';
import { TextField } from '@/components/forms/TextField';
import { TimeField } from '@/components/forms/TimeField';
import { Button } from '@/components/ui/Button';
import { Modal } from '@/components/ui/Modal';
import { Select } from '@/components/ui/Select';
import { Switch } from '@/components/ui/Switch';
import type { AppointmentForm } from '@/engine/time/presentation/forms';
import { APPOINTMENT_CATEGORY_OPTIONS, EXECUTION_OPTIONS, INTENSITY_OPTIONS, PRIORITY_OPTIONS, RELEVANCE_OPTIONS } from '@/engine/time/presentation/options';
import type { ActivityOption } from '@/engine/time/presentation/planningView';

export interface AppointmentEditorProps {
  open: boolean;
  initial: AppointmentForm;
  activities: readonly ActivityOption[];
  locations: ReadonlyArray<{ value: string; label: string }>;
  onSubmit: (form: AppointmentForm) => Promise<boolean>;
  onClose: () => void;
  busy: boolean;
  /** Edição de um compromisso futuro (título do diálogo e do botão mudam). */
  editingTitle?: string;
}

/** Novo compromisso pontual (aula extra, encontro, consulta…) ou edição de um futuro. O motor recusa datas passadas. */
export function AppointmentEditor({ open, initial, activities, locations, onSubmit, onClose, busy, editingTitle }: AppointmentEditorProps) {
  const [f, setF] = useState<AppointmentForm>(initial);
  const set = <K extends keyof AppointmentForm>(key: K, value: AppointmentForm[K]) => setF((prev) => ({ ...prev, [key]: value }));
  const activityOptions = [...activities].sort((a, b) => a.group.localeCompare(b.group, 'pt-BR') || a.label.localeCompare(b.label, 'pt-BR')).map((a) => ({ value: a.value, label: `${a.group} — ${a.label}` }));
  const problem = !f.title.trim() ? 'Informe um título.' : null;
  return (
    <Modal
      open={open}
      onClose={onClose}
      size="lg"
      title={editingTitle ? `Editar: ${editingTitle}` : 'Novo compromisso'}
      description={
        editingTitle
          ? 'Só compromissos futuros podem ser editados. Mudar o horário de um compromisso confirmado pede nova confirmação.'
          : 'Compromissos entram no plano do dia com prioridade e podem interromper avanços do tempo.'
      }
      footer={
        <>
          {problem && <p className="mr-auto self-center text-xs text-warning">{problem}</p>}
          <Button variant="ghost" onClick={onClose}>Cancelar</Button>
          <Button variant="primary" disabled={!!problem} loading={busy} loadingLabel="Salvando…" onClick={() => void onSubmit(f)}>
            {editingTitle ? 'Salvar alterações' : 'Marcar compromisso'}
          </Button>
        </>
      }
    >
      <div className="flex flex-col gap-4">
        <TextField label="Título" value={f.title} onChange={(v) => set('title', v)} maxLength={120} required />
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <Select label="Categoria" value={f.category} options={APPOINTMENT_CATEGORY_OPTIONS} onChange={(v) => set('category', v)} />
          <Select label="Atividade" value={f.activityId} options={activityOptions} onChange={(v) => set('activityId', v)} />
        </div>
        <div className="grid grid-cols-1 items-end gap-3 md:grid-cols-[1fr_auto_auto]">
          <DateField legend="Data" value={f.date} onChange={(v) => set('date', v)} />
          <TimeField label="Início" value={f.startMinute} onChange={(v) => set('startMinute', v)} />
          <NumberField label="Duração" value={f.durationMinutes} min={5} max={960} suffix="min" onChange={(v) => v !== null && set('durationMinutes', v)} />
        </div>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <Select label="Local" value={f.locationId ?? ''} options={[{ value: '', label: 'Onde o personagem estiver' }, ...locations]} onChange={(v) => set('locationId', v || null)} />
          <Select label="Prioridade" value={f.priority} options={PRIORITY_OPTIONS} onChange={(v) => set('priority', v)} />
          <Select label="Execução" value={f.execution} options={EXECUTION_OPTIONS} onChange={(v) => set('execution', v)} />
          <Select label="Interrompe avanços como" value={f.interruption} options={RELEVANCE_OPTIONS} onChange={(v) => set('interruption', v)} description="Relevância usada pela política de interrupção." />
          <Select label="Intensidade" value={f.intensity} options={INTENSITY_OPTIONS} onChange={(v) => set('intensity', v)} />
          <Switch label="Horário fixo" checked={f.fixed} onChange={(v) => set('fixed', v)} description="Desligado: o planejador pode deslocá-lo dentro do dia." />
        </div>
        <TextField label="Anotações (opcional)" value={f.notes} onChange={(v) => set('notes', v)} maxLength={400} multiline />
      </div>
    </Modal>
  );
}
