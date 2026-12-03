import { useState } from 'react';
import { Plus, Trash2 } from 'lucide-react';
import { ChipSelect } from '@/components/forms/ChipSelect';
import { NumberField } from '@/components/forms/NumberField';
import { TextField } from '@/components/forms/TextField';
import { Button } from '@/components/ui/Button';
import { IconButton } from '@/components/ui/IconButton';
import { Modal } from '@/components/ui/Modal';
import { Select } from '@/components/ui/Select';
import { Switch } from '@/components/ui/Switch';
import type { ProjectForm } from '@/engine/time/presentation/forms';
import { PRIORITY_OPTIONS, PROJECT_CATEGORY_OPTIONS } from '@/engine/time/presentation/options';

export interface ProjectEditorProps {
  open: boolean;
  initial: ProjectForm;
  /** Projetos existentes que podem ser dependências. */
  projects: ReadonlyArray<{ value: string; label: string }>;
  onSubmit: (form: ProjectForm) => Promise<boolean>;
  onClose: () => void;
  busy: boolean;
}

const MAX_STAGES = 24;

/** Novo projeto de longo prazo. Etapas sem horas definidas nunca se concluem sozinhas. */
export function ProjectEditor({ open, initial, projects, onSubmit, onClose, busy }: ProjectEditorProps) {
  const [f, setF] = useState<ProjectForm>(initial);
  const setStage = (i: number, patch: Partial<ProjectForm['stages'][number]>) => setF({ ...f, stages: f.stages.map((s, j) => (j === i ? { ...s, ...patch } : s)) });
  const problem = !f.name.trim() ? 'Informe um nome.' : f.stages.some((s) => !s.label.trim()) ? 'Toda etapa precisa de um nome.' : null;
  return (
    <Modal
      open={open}
      onClose={onClose}
      size="lg"
      title="Novo projeto"
      description="Projetos avançam com o tempo dedicado pelas rotinas vinculadas. Dependências e conhecimento exigido podem bloqueá-los — o motor nunca inventa progresso."
      footer={
        <>
          {problem && <p className="mr-auto self-center text-xs text-warning">{problem}</p>}
          <Button variant="ghost" onClick={onClose}>Cancelar</Button>
          <Button variant="primary" disabled={!!problem} loading={busy} loadingLabel="Salvando…" onClick={() => void onSubmit(f)}>Criar projeto</Button>
        </>
      }
    >
      <div className="flex flex-col gap-4">
        <TextField label="Nome" value={f.name} onChange={(name) => setF({ ...f, name })} maxLength={80} required />
        <TextField label="Objetivo" value={f.objective} onChange={(objective) => setF({ ...f, objective })} maxLength={200} />
        <TextField label="Descrição (opcional)" value={f.description} onChange={(description) => setF({ ...f, description })} maxLength={400} multiline />
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <Select label="Categoria" value={f.category} options={PROJECT_CATEGORY_OPTIONS} onChange={(category) => setF({ ...f, category })} />
          <Select label="Prioridade" value={f.priority} options={PRIORITY_OPTIONS} onChange={(priority) => setF({ ...f, priority })} />
        </div>
        <fieldset className="min-w-0 rounded-ww border border-line p-3">
          <legend className="px-1 text-sm font-semibold text-heading">Etapas</legend>
          <ol className="flex flex-col gap-3">
            {f.stages.map((s, i) => (
              <li key={i} className="grid grid-cols-[minmax(0,1fr)_auto] items-end gap-2 sm:grid-cols-[minmax(0,1fr)_10rem_auto]">
                <TextField label={`Etapa ${i + 1}`} value={s.label} onChange={(label) => setStage(i, { label })} maxLength={80} />
                <NumberField label="Horas" value={s.hours} allowEmpty min={1} max={100_000} suffix="h" onChange={(hours) => setStage(i, { hours })} className="col-span-2 row-start-2 sm:col-span-1 sm:row-start-auto" />
                <IconButton label={`Remover etapa ${i + 1}`} icon={<Trash2 />} onClick={() => setF({ ...f, stages: f.stages.filter((_, j) => j !== i) })} disabled={f.stages.length <= 1} />
              </li>
            ))}
          </ol>
          <p className="mt-2 text-xs text-ink-muted">Deixe “Horas” vazio para uma etapa sem duração definida (não conclui sozinha).</p>
          <Button className="mt-2" size="sm" variant="ghost" leftIcon={<Plus aria-hidden className="size-3.5" />} disabled={f.stages.length >= MAX_STAGES}
            onClick={() => setF({ ...f, stages: [...f.stages, { label: `Etapa ${f.stages.length + 1}`, hours: 10 }] })}>
            Adicionar etapa
          </Button>
        </fieldset>
        {projects.length > 0 && <ChipSelect legend="Depende dos projetos" values={f.dependencies} options={projects} max={20} onChange={(dependencies) => setF({ ...f, dependencies })} />}
        <Switch label="Começar agora" checked={f.startNow} onChange={(startNow) => setF({ ...f, startNow })} description="Desligado: o projeto fica planejado até você iniciá-lo." />
      </div>
    </Modal>
  );
}
