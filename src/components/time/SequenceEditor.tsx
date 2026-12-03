import { useMemo, useState } from 'react';
import { DateField } from '@/components/forms/DateField';
import { NumberField } from '@/components/forms/NumberField';
import { TextField } from '@/components/forms/TextField';
import { TimeField } from '@/components/forms/TimeField';
import { Button } from '@/components/ui/Button';
import { Modal } from '@/components/ui/Modal';
import { Select } from '@/components/ui/Select';
import { Switch } from '@/components/ui/Switch';
import { REPETITION_OPTIONS, SEQUENCE_LIMITS, sequenceSummary, type PhaseForm, type SequenceForm } from '@/engine/time/presentation/methodsView';
import { INTENSITY_OPTIONS } from '@/engine/time/presentation/options';
import type { ActivityOption } from '@/engine/time/presentation/planningView';

export interface SequenceEditorProps {
  open: boolean;
  initial: SequenceForm;
  activities: readonly ActivityOption[];
  now: number;
  busy: boolean;
  onSubmit: (form: SequenceForm) => Promise<boolean>;
  onClose: () => void;
}

/**
 * Sequência de fases de um método (§32): cada fase com duração, objetivo, atividade,
 * pré-requisitos, resultado esperado e repetição. As fases ficam em dias consecutivos de um ciclo
 * (uma por vez); o motor cria uma rotina por fase, tudo ou nada.
 */
export function SequenceEditor({ open, initial, activities, now, busy, onSubmit, onClose }: SequenceEditorProps) {
  const [f, setF] = useState<SequenceForm>(initial);
  const set = <K extends keyof SequenceForm>(key: K, value: SequenceForm[K]) => setF((prev) => ({ ...prev, [key]: value }));
  const setPhase = (i: number, patch: Partial<PhaseForm>) => setF((prev) => ({ ...prev, phases: prev.phases.map((p, j) => (j === i ? { ...p, ...patch } : p)) }));
  const summary = useMemo(() => sequenceSummary(f, now), [f, now]);
  const activityOptions = useMemo(
    () => [...activities].sort((a, b) => a.group.localeCompare(b.group, 'pt-BR') || a.label.localeCompare(b.label, 'pt-BR')).map((a) => ({ value: a.value, label: `${a.group} — ${a.label}` })),
    [activities],
  );
  return (
    <Modal
      open={open}
      onClose={onClose}
      size="lg"
      title={`Sequência: ${f.methodName}`}
      description="Cria uma rotina por fase. Cada fase acontece nos seus dias do ciclo, executada pelo planejador como qualquer rotina (sono, refeições, recursos e fadiga continuam valendo)."
      footer={
        <>
          {summary.problem && <p className="mr-auto self-center text-xs text-warning">{summary.problem}</p>}
          <Button variant="ghost" onClick={onClose}>Cancelar</Button>
          <Button variant="primary" disabled={!!summary.problem} loading={busy} loadingLabel="Criando…" onClick={() => void onSubmit(f)}>
            Criar sequência
          </Button>
        </>
      }
    >
      <div className="flex flex-col gap-4">
        <fieldset className="min-w-0 rounded-ww border border-line p-3">
          <legend className="px-1 text-sm font-semibold text-heading">Ciclo</legend>
          <div className="flex flex-col gap-3">
            <DateField legend="Primeiro dia do ciclo" value={f.startDate} onChange={(d) => set('startDate', d)} />
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <TimeField label="Horário preferido" value={f.startMinute} onChange={(v) => set('startMinute', v)} />
              <NumberField label="Pausa ao fim do ciclo" value={f.restDays} min={0} max={SEQUENCE_LIMITS.maxRestDays} suffix="dias" onChange={(v) => v !== null && set('restDays', v)} />
              <Select label="Intensidade" value={f.intensity} options={INTENSITY_OPTIONS} onChange={(v) => set('intensity', v)} />
            </div>
            <Switch label="Recomeçar o ciclo ao terminar" checked={f.recurring} onChange={(v) => set('recurring', v)} />
          </div>
        </fieldset>

        {f.phases.map((p, i) => (
          <fieldset key={p.key} className="min-w-0 rounded-ww border border-line p-3">
            <legend className="px-1 text-sm font-semibold text-heading">Fase {i + 1}: {p.label || '—'}</legend>
            <div className="flex flex-col gap-3">
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <TextField label="Nome da fase" value={p.label} onChange={(v) => setPhase(i, { label: v })} maxLength={40} required />
                <Select label="Atividade" value={p.activityId} options={activityOptions} onChange={(v) => setPhase(i, { activityId: v })} />
              </div>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                <NumberField label="Duração por sessão" value={p.durationMinutes} min={5} max={960} suffix="min" onChange={(v) => v !== null && setPhase(i, { durationMinutes: v })} />
                <NumberField label="Sessões (dias seguidos)" value={p.sessions} min={1} max={SEQUENCE_LIMITS.maxSessions} onChange={(v) => v !== null && setPhase(i, { sessions: v })} />
                <Select label="Repetição" value={p.repetition} options={REPETITION_OPTIONS} onChange={(v) => setPhase(i, { repetition: v })} />
              </div>
              <TextField label="Objetivo" value={p.objective} onChange={(v) => setPhase(i, { objective: v })} maxLength={200} />
              <TextField label="Pré-requisitos" value={p.prerequisites} onChange={(v) => setPhase(i, { prerequisites: v })} maxLength={200} />
              <TextField label="Resultado esperado" value={p.expectedResult} onChange={(v) => setPhase(i, { expectedResult: v })} maxLength={200} />
            </div>
          </fieldset>
        ))}

        <section aria-label="Resumo da sequência" className="rounded-ww border border-line bg-surface-raised p-3 text-sm">
          <h3 className="mb-1 font-semibold text-heading">Resumo</h3>
          {summary.start && <p className="text-ink">{summary.start}</p>}
          <p className="text-ink">{summary.cycle}</p>
          <ol className="mt-2 list-decimal pl-5 text-ink-secondary">
            {summary.phases.map((line, i) => <li key={i}>{line}</li>)}
          </ol>
          <p className="mt-2 text-xs text-ink-muted">
            Pré-requisitos, objetivo e resultado esperado são registrados na descrição de cada fase. O motor garante a ordem das fases no ciclo e os requisitos da atividade (livros, espaço, orientador); ele não verifica condições escritas em texto livre.
          </p>
        </section>
      </div>
    </Modal>
  );
}
