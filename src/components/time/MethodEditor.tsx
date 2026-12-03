import { useState } from 'react';
import { ChipSelect } from '@/components/forms/ChipSelect';
import { TextField } from '@/components/forms/TextField';
import { Button } from '@/components/ui/Button';
import { Modal } from '@/components/ui/Modal';
import { Select } from '@/components/ui/Select';
import {
  EVALUATION_STRATEGY_OPTIONS,
  METHOD_STEP_OPTIONS,
  REST_STRATEGY_OPTIONS,
  REVIEW_STRATEGY_OPTIONS,
  type MethodForm,
} from '@/engine/time/presentation/methodsView';
import { INTENSITY_OPTIONS } from '@/engine/time/presentation/options';

export interface MethodEditorProps {
  open: boolean;
  title: string;
  initial: MethodForm;
  busy: boolean;
  onSubmit: (form: MethodForm) => Promise<boolean>;
  onClose: () => void;
}

/** Criação/edição de um método de treino (dados validados pelo motor de progressão). */
export function MethodEditor({ open, title, initial, busy, onSubmit, onClose }: MethodEditorProps) {
  const [f, setF] = useState<MethodForm>(initial);
  const set = <K extends keyof MethodForm>(key: K, value: MethodForm[K]) => setF((prev) => ({ ...prev, [key]: value }));
  const problems = [!f.name.trim() && 'Informe um nome.', f.steps.length === 0 && 'Escolha ao menos uma etapa.'].filter((x): x is string => !!x);
  return (
    <Modal
      open={open}
      onClose={onClose}
      size="lg"
      title={title}
      description="O método só descreve COMO treinar. O efeito vem das etapas escolhidas (pequeno e limitado pelas regras); o nome não muda nada."
      footer={
        <>
          {problems.length > 0 && <p className="mr-auto self-center text-xs text-warning">{problems[0]}</p>}
          <Button variant="ghost" onClick={onClose}>Cancelar</Button>
          <Button variant="primary" disabled={problems.length > 0} loading={busy} loadingLabel="Salvando…" onClick={() => void onSubmit(f)}>
            Salvar método
          </Button>
        </>
      }
    >
      <div className="flex flex-col gap-3">
        <TextField label="Nome" value={f.name} onChange={(v) => set('name', v)} maxLength={80} required />
        <TextField label="Objetivos (separe por ponto e vírgula)" value={f.objective} onChange={(v) => set('objective', v)} maxLength={400} />
        <ChipSelect legend="Etapas do método (na ordem: observação → … → consolidação)" values={f.steps} options={METHOD_STEP_OPTIONS} onChange={(v) => set('steps', v)} />
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <Select label="Intensidade sugerida" value={f.intensity} options={INTENSITY_OPTIONS} onChange={(v) => set('intensity', v)} />
          <Select label="Descanso" value={f.restStrategy} options={REST_STRATEGY_OPTIONS} onChange={(v) => set('restStrategy', v)} />
          <Select label="Revisão" value={f.reviewStrategy} options={REVIEW_STRATEGY_OPTIONS} onChange={(v) => set('reviewStrategy', v)} />
          <Select label="Avaliação" value={f.evaluationStrategy} options={EVALUATION_STRATEGY_OPTIONS} onChange={(v) => set('evaluationStrategy', v)} />
        </div>
        <TextField label="Requisitos (texto; separe por ponto e vírgula)" value={f.requirements} onChange={(v) => set('requirements', v)} maxLength={400} />
      </div>
    </Modal>
  );
}
