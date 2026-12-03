import { useState, type ReactNode } from 'react';
import { ChipSelect } from '@/components/forms/ChipSelect';
import { DateField } from '@/components/forms/DateField';
import { NumberField } from '@/components/forms/NumberField';
import { TextField } from '@/components/forms/TextField';
import { TimeField } from '@/components/forms/TimeField';
import { Button } from '@/components/ui/Button';
import { Modal } from '@/components/ui/Modal';
import { Select } from '@/components/ui/Select';
import { Switch } from '@/components/ui/Switch';
import type { WorldDate } from '@/engine/time/calendar';
import { withActivity, type PatternKind, type RoutineForm } from '@/engine/time/presentation/forms';
import {
  ACADEMIC_FILTER_OPTIONS,
  ATTRIBUTE_OPTIONS,
  CONDITION_FAIL_OPTIONS,
  CONFLICT_OPTIONS,
  INTENSITY_OPTIONS,
  KNOWLEDGE_OPTIONS,
  MONTH_OPTIONS,
  OBJECTIVE_KIND_OPTIONS,
  ON_REACHED_OPTIONS,
  PATTERN_OPTIONS,
  PRIORITY_OPTIONS,
  ROUTINE_CATEGORY_OPTIONS,
  SEASON_OPTIONS,
  TIMING_OPTIONS,
  WEEKDAY_OPTIONS,
} from '@/engine/time/presentation/options';
import type { ActivityOption } from '@/engine/time/presentation/planningView';
import { CYCLE_MAX_DAYS, cycleDayOptions } from '@/engine/time/presentation/options';

type Option = { value: string; label: string };

export interface RoutineEditorProps {
  open: boolean;
  title: string;
  initial: RoutineForm;
  activities: readonly ActivityOption[];
  locations: readonly Option[];
  projects: readonly Option[];
  /** Métodos de treino do personagem (etapa 3); vazio = nenhum método criado. */
  methods?: readonly Option[];
  /** Rotinas básicas: atividade e categoria são fixas (necessidades do personagem). */
  basic?: boolean;
  /** Sugestão de último dia quando o jogador liga "Tem data final". */
  defaultEndDate: WorldDate;
  onSubmit: (form: RoutineForm) => Promise<boolean>;
  onClose: () => void;
  busy: boolean;
}

const parseDecimal = (raw: string): number | null => {
  const n = Number(raw.trim().replace(',', '.'));
  return raw.trim() !== '' && Number.isFinite(n) ? n : null;
};

function Group({ title, children }: { title: string; children: ReactNode }) {
  return (
    <fieldset className="min-w-0 rounded-ww border border-line p-3">
      <legend className="px-1 text-sm font-semibold text-heading">{title}</legend>
      <div className="flex flex-col gap-3">{children}</div>
    </fieldset>
  );
}

/** Criação/edição de rotina permanente. Só monta a entrada do comando; o motor valida tudo. */
export function RoutineEditor({ open, title, initial, activities, locations, projects, methods = [], basic = false, defaultEndDate, onSubmit, onClose, busy }: RoutineEditorProps) {
  const [f, setF] = useState<RoutineForm>(initial);
  const set = <K extends keyof RoutineForm>(key: K, value: RoutineForm[K]) => setF((prev) => ({ ...prev, [key]: value }));
  const activity = activities.find((a) => a.value === f.activityId);
  const activityOptions = [...activities].sort((a, b) => a.group.localeCompare(b.group, 'pt-BR') || a.label.localeCompare(b.label, 'pt-BR')).map((a) => ({ value: a.value, label: `${a.group} — ${a.label}` }));
  const problems = [
    !f.name.trim() && 'Informe um nome.',
    f.pattern === 'weekdays' && f.days.length === 0 && 'Escolha ao menos um dia da semana.',
    f.pattern === 'cycle' && !f.cycleDays.some((d) => d < f.cycleLength) && 'Escolha ao menos um dia do ciclo.',
    f.timingKind === 'flexible' && f.windowEnd <= f.windowStart && 'O fim da janela precisa ser depois do início.',
    f.objectiveKind !== 'none' && f.objectiveKind !== 'hours' && !f.objectiveTarget && 'Escolha o alvo do objetivo.',
    f.objectiveKind !== 'none' && f.objectiveValue <= 0 && 'O objetivo precisa de um valor maior que zero.',
  ].filter((x): x is string => !!x);

  return (
    <Modal
      open={open}
      onClose={onClose}
      size="lg"
      title={title}
      description="A rotina é executada automaticamente pelo motor durante os avanços do tempo, respeitando sono, refeições, deslocamentos e prioridades."
      footer={
        <>
          {problems.length > 0 && <p className="mr-auto self-center text-xs text-warning">{problems[0]}</p>}
          <Button variant="ghost" onClick={onClose}>Cancelar</Button>
          <Button variant="primary" disabled={problems.length > 0} loading={busy} loadingLabel="Salvando…" onClick={() => void onSubmit(f)}>
            Salvar rotina
          </Button>
        </>
      }
    >
      <div className="flex flex-col gap-4">
        <Group title="Identificação">
          <TextField label="Nome" value={f.name} onChange={(v) => set('name', v)} maxLength={80} required />
          <TextField label="Descrição (opcional)" value={f.description} onChange={(v) => set('description', v)} maxLength={400} multiline />
          {!basic && (
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <Select label="Atividade" value={f.activityId} options={activityOptions} onChange={(id) => setF((prev) => withActivity(prev, id))} />
              <Select label="Categoria" value={f.category} options={ROUTINE_CATEGORY_OPTIONS} onChange={(v) => set('category', v)} />
            </div>
          )}
          {!basic && activity?.acceptsMethod && (
            <Select
              label="Método de treino"
              value={f.methodId ?? ''}
              options={[{ value: '', label: 'Sem método (treino comum)' }, ...methods]}
              onChange={(v) => set('methodId', v || null)}
              description={methods.length ? 'A eficiência vem das etapas do método (limitada pelas regras), nunca do nome.' : 'Nenhum método criado ainda: crie um em "Métodos de treino", nesta página.'}
            />
          )}
          {activity && (
            <p className="text-xs text-ink-muted">
              {activity.description} Duração típica: {activity.duration.min}–{activity.duration.max} min.
              {activity.requires && ` Requer: ${activity.requires}.`}
            </p>
          )}
        </Group>

        <Group title="Recorrência">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <Select<PatternKind> label="Repetição" value={f.pattern} options={PATTERN_OPTIONS} onChange={(v) => set('pattern', v)} />
            <Select label="Época do ano letivo" value={f.academic} options={ACADEMIC_FILTER_OPTIONS} onChange={(v) => set('academic', v)} />
          </div>
          {f.pattern === 'weekdays' && (
            <ChipSelect legend="Dias da semana" values={f.days.map(String)} options={WEEKDAY_OPTIONS} onChange={(v) => set('days', v.map(Number).sort((a, b) => a - b))} />
          )}
          {f.pattern === 'weekly' && (
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <NumberField label="A cada quantas semanas" value={f.weeklyInterval} min={1} max={52} onChange={(v) => v !== null && set('weeklyInterval', v)} />
              <Select label="Dia da semana" value={String(f.weeklyDay)} options={WEEKDAY_OPTIONS} onChange={(v) => set('weeklyDay', Number(v))} />
            </div>
          )}
          {f.pattern === 'monthly' && (
            <NumberField label="Dia do mês" value={f.dayOfMonth} min={1} max={31} description="Em meses mais curtos, usa o último dia válido." onChange={(v) => v !== null && set('dayOfMonth', v)} />
          )}
          {f.pattern === 'yearly' && (
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <NumberField label="Dia" value={f.yearDay} min={1} max={31} onChange={(v) => v !== null && set('yearDay', v)} />
              <Select label="Mês" value={String(f.yearMonth)} options={MONTH_OPTIONS} onChange={(v) => set('yearMonth', Number(v))} />
            </div>
          )}
          {f.pattern === 'interval' && (
            <NumberField label="A cada quantos dias" value={f.everyDays} min={1} max={3650} onChange={(v) => v !== null && set('everyDays', v)} />
          )}
          {f.pattern === 'cycle' && (
            <>
              <NumberField
                label="Tamanho do ciclo"
                value={f.cycleLength}
                min={2}
                max={CYCLE_MAX_DAYS}
                suffix="dias"
                description="Contado a partir do início da rotina; ao terminar, o ciclo recomeça."
                onChange={(v) => v !== null && setF((prev) => ({ ...prev, cycleLength: v, cycleDays: prev.cycleDays.filter((d) => d < v) }))}
              />
              <ChipSelect
                legend="Dias do ciclo em que a rotina ocorre"
                values={f.cycleDays.filter((d) => d < f.cycleLength).map(String)}
                options={cycleDayOptions(f.cycleLength)}
                onChange={(v) => set('cycleDays', v.map(Number).sort((a, b) => a - b))}
              />
            </>
          )}
          <ChipSelect legend="Estações (nenhuma marcada = todas)" values={f.seasons} options={SEASON_OPTIONS} onChange={(v) => set('seasons', v)} />
          <div className="flex flex-col gap-2">
            <Switch label="Tem data final" checked={f.endDate !== null} onChange={(on) => set('endDate', on ? (initial.endDate ?? defaultEndDate) : null)} />
            {f.endDate && <DateField legend="Último dia da rotina" value={f.endDate} onChange={(d) => set('endDate', d)} />}
          </div>
        </Group>

        <Group title="Horário e esforço">
          <Select label="Tipo de horário" value={f.timingKind} options={TIMING_OPTIONS} onChange={(v) => set('timingKind', v)} />
          {f.timingKind === 'fixed' ? (
            <TimeField label="Início" value={f.start} onChange={(v) => set('start', v)} />
          ) : (
            <>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                <TimeField label="Preferência" value={f.start} onChange={(v) => set('start', v)} />
                <TimeField label="Janela: de" value={f.windowStart} onChange={(v) => set('windowStart', v)} />
                <TimeField label="Janela: até" value={f.windowEnd} allowEndOfDay onChange={(v) => set('windowEnd', v)} />
              </div>
              <div className="grid grid-cols-1 items-end gap-3 sm:grid-cols-2">
                <NumberField label="Duração mínima útil" value={f.minUseful} min={5} max={1440} suffix="min" onChange={(v) => v !== null && set('minUseful', v)} description="Abaixo disso a ocorrência não acontece." />
                <Switch label="Pode ser dividida em partes" checked={f.divisible} onChange={(v) => set('divisible', v)} />
              </div>
            </>
          )}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <NumberField label="Duração" value={f.durationMinutes} min={5} max={960} suffix="min" onChange={(v) => v !== null && set('durationMinutes', v)} />
            <Select label="Intensidade" value={f.intensity} options={INTENSITY_OPTIONS} onChange={(v) => set('intensity', v)} />
            <Select label="Prioridade" value={f.priority} options={PRIORITY_OPTIONS} onChange={(v) => set('priority', v)} />
          </div>
        </Group>

        <Group title="Conflitos e condições">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <Select label="Em conflito de horário" value={f.conflict} options={CONFLICT_OPTIONS} onChange={(v) => set('conflict', v)} />
            <Select label="Se uma condição falhar" value={f.onConditionFail} options={CONDITION_FAIL_OPTIONS} onChange={(v) => set('onConditionFail', v)} />
          </div>
          {f.onConditionFail === 'substitute' && (
            <Select
              label="Atividade substituta"
              value={f.substituteActivityId ?? ''}
              options={[{ value: '', label: 'Escolha uma atividade' }, ...activityOptions]}
              onChange={(v) => set('substituteActivityId', v || null)}
            />
          )}
          {locations.length > 0 && (
            <ChipSelect legend="Locais permitidos (nenhum = qualquer local com os recursos necessários)" values={f.locationIds} options={locations} max={20} onChange={(v) => set('locationIds', v)} />
          )}
          {projects.length > 0 && <ChipSelect legend="Projetos que esta rotina alimenta" values={f.projectIds} options={projects} max={20} onChange={(v) => set('projectIds', v)} />}
        </Group>

        <Group title="Objetivo (opcional)">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <Select label="Tipo de objetivo" value={f.objectiveKind} options={OBJECTIVE_KIND_OPTIONS} onChange={(v) => setF((prev) => ({ ...prev, objectiveKind: v, objectiveTarget: v === 'hours' ? 'hours' : '' }))} />
            {f.objectiveKind === 'attribute' && (
              <Select label="Atributo" value={f.objectiveTarget} options={[{ value: '', label: 'Escolha um atributo' }, ...ATTRIBUTE_OPTIONS]} onChange={(v) => set('objectiveTarget', v)} />
            )}
            {f.objectiveKind === 'knowledge' && (
              <Select label="Área de conhecimento" value={f.objectiveTarget} options={[{ value: '', label: 'Escolha uma área' }, ...KNOWLEDGE_OPTIONS]} onChange={(v) => set('objectiveTarget', v)} />
            )}
          </div>
          {f.objectiveKind !== 'none' && (
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <NumberField
                label={f.objectiveKind === 'hours' ? 'Horas a dedicar' : f.objectiveKind === 'attribute' ? 'Valor do atributo (pontos)' : 'Nível de conhecimento'}
                value={f.objectiveValue}
                parse={parseDecimal}
                min={0}
                max={1_000_000}
                onChange={(v) => v !== null && set('objectiveValue', v)}
              />
              <Select label="Ao alcançar" value={f.objectiveOnReached} options={ON_REACHED_OPTIONS} onChange={(v) => set('objectiveOnReached', v)} />
            </div>
          )}
        </Group>
      </div>
    </Modal>
  );
}
