import { useMemo, useState } from 'react';
import { Plus, Repeat } from 'lucide-react';
import { EmptyState } from '@/components/feedback/EmptyState';
import { MethodEditor } from '@/components/time/MethodEditor';
import { MethodsPanel } from '@/components/time/MethodsPanel';
import { SequenceEditor } from '@/components/time/SequenceEditor';
import { RoutineCard } from '@/components/time/RoutineCard';
import { RoutineEditor } from '@/components/time/RoutineEditor';
import { TemplatePicker } from '@/components/time/TemplatePicker';
import { TimeEmptyState } from '@/components/time/TimeEmptyState';
import { Button } from '@/components/ui/Button';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import { SectionHeader } from '@/components/ui/SectionHeader';
import { Tabs } from '@/components/ui/Tabs';
import { dateOf } from '@/engine/time/calendar';
import { defaultRoutineForm, duplicateRoutineForm, routineFormFrom, routineInputFromForm, type RoutineForm } from '@/engine/time/presentation/forms';
import {
  activityOptions,
  locationOptions,
  routineGroups,
  templateViews,
  type RoutineActionView,
  type RoutineRowView,
  type TemplateView,
} from '@/engine/time/presentation/planningView';
import {
  defaultMethodForm,
  methodFormFrom,
  methodInputFromForm,
  methodOptions,
  methodRows,
  sequenceFormFrom,
  sequenceGroups,
  sequenceInputFromForm,
  type MethodForm,
  type SequenceForm,
} from '@/engine/time/presentation/methodsView';
import { useTimeActions } from '@/hooks/useTimeActions';
import { useTimeSim } from '@/hooks/useTimeSim';

type EditorState = { mode: 'create'; form: RoutineForm; copyOf?: string } | { mode: 'edit'; id: string; basic: boolean; form: RoutineForm };
type Pending = { row: RoutineRowView; action: RoutineActionView } | { template: TemplateView };

/** Módulo "Rotinas": rotinas permanentes executadas automaticamente durante a passagem do tempo (etapa 4). */
export function RoutinesPage() {
  const { sim, running, isDemo } = useTimeSim();
  const { run, runMechanics, pending } = useTimeActions();
  const [tab, setTab] = useState('current');
  const [editor, setEditor] = useState<EditorState | null>(null);
  const [confirm, setConfirm] = useState<Pending | null>(null);
  const [methodEditor, setMethodEditor] = useState<MethodForm | null>(null);
  const [sequenceEditor, setSequenceEditor] = useState<SequenceForm | null>(null);
  const methods = useMemo(() => sim?.char.mechanics.methods ?? [], [sim]);
  const methodList = useMemo(() => methodRows(methods), [methods]);
  const methodChoices = useMemo(() => methodOptions(methods), [methods]);
  const sequences = useMemo(() => (sim ? sequenceGroups(sim) : []), [sim]);
  const groups = useMemo(() => (sim ? routineGroups(sim) : null), [sim]);
  const templates = useMemo(() => templateViews(), []);
  const activities = useMemo(() => activityOptions(), []);
  const locations = useMemo(() => locationOptions(), []);
  const projects = useMemo(
    () => (sim ? sim.time.projects.filter((p) => p.characterId === sim.tc.id && !['completed', 'abandoned', 'failed'].includes(p.status)).map((p) => ({ value: p.id, label: p.name })) : []),
    [sim],
  );
  if (!sim || !groups) return <TimeEmptyState isDemo={isDemo} title="Rotinas indisponíveis" icon={<Repeat />} />;

  const applyAction = (row: RoutineRowView, action: RoutineActionView) => {
    setConfirm(null);
    if (action.status === null) {
      void run(`routine-${row.id}-${action.id}`, (operationId) => ({ type: 'reactivate-routine', operationId, routineId: row.id }), `Nova rotina criada a partir de “${row.name}”.`);
      return;
    }
    const status = action.status;
    void run(`routine-${row.id}-${action.id}`, (operationId) => ({ type: 'set-routine-status', operationId, routineId: row.id, status, reason: '' }), `${row.name}: ${action.label.toLowerCase()}.`);
  };

  const applyTemplate = (t: TemplateView) => {
    setConfirm(null);
    void run(`template-${t.id}`, (operationId) => ({ type: 'apply-template', operationId, characterId: sim.tc.id, templateId: t.id }), `Modelo aplicado: ${t.label} (${t.routines.length} rotinas).`);
  };

  const submit = async (form: RoutineForm): Promise<boolean> => {
    if (!editor) return false;
    if (editor.mode === 'create') {
      const ok = await run('routine-save', (operationId) => ({ type: 'create-routine', operationId, characterId: sim.tc.id, routine: routineInputFromForm(form) }), `Rotina criada: ${form.name.trim()}`);
      if (ok) setEditor(null);
      return ok;
    }
    const existing = sim.time.routines.find((r) => r.id === editor.id);
    const ok = await run('routine-save', (operationId) => ({ type: 'update-routine', operationId, routineId: editor.id, patch: routineInputFromForm(form, existing?.objectives ?? []) }), `Rotina alterada: ${form.name.trim()}`);
    if (ok) setEditor(null);
    return ok;
  };

  const saveMethod = async (form: MethodForm): Promise<boolean> => {
    const method = methodInputFromForm(form, methods.map((m) => m.id));
    const ok = await runMechanics('method-save', (operationId) => ({ type: 'define-method', operationId, method }), form.id ? `Método alterado: ${method.name}` : `Método criado: ${method.name}`);
    if (ok) setMethodEditor(null);
    return ok;
  };

  const createSequence = async (form: SequenceForm): Promise<boolean> => {
    if (!methods.some((m) => m.id === form.methodId)) return false;
    const ok = await run(
      'sequence-save',
      (operationId) => ({ type: 'create-method-sequence', operationId, characterId: sim.tc.id, sequence: sequenceInputFromForm(form) }),
      `Sequência criada: ${form.methodName} (${form.phases.length} fases)`,
    );
    if (ok) setSequenceEditor(null);
    return ok;
  };

  const edit = (row: RoutineRowView) => {
    const r = sim.time.routines.find((x) => x.id === row.id);
    if (r) setEditor({ mode: 'edit', id: r.id, basic: r.basic, form: routineFormFrom(r) });
  };

  /** Duplicar = criar uma rotina nova com a mesma configuração (revisável antes de salvar). */
  const duplicate = (row: RoutineRowView) => {
    const r = sim.time.routines.find((x) => x.id === row.id);
    if (r) setEditor({ mode: 'create', form: duplicateRoutineForm(r), copyOf: r.name });
  };

  const list = (rows: readonly RoutineRowView[], empty: string) =>
    rows.length === 0 ? (
      <EmptyState compact title={empty} />
    ) : (
      <div className="flex flex-col gap-3">
        {rows.map((r) => (
          <RoutineCard key={r.id} row={r} busyKey={pending} onEdit={edit} onDuplicate={duplicate} onAction={(row, a) => (a.confirm ? setConfirm({ row, action: a }) : applyAction(row, a))} />
        ))}
      </div>
    );

  const c = groups.counts;
  const confirmText = confirm && 'template' in confirm
    ? { title: `Aplicar o modelo “${confirm.template.label}”?`, description: `Serão criadas ${confirm.template.routines.length} rotinas: ${confirm.template.routines.map((r) => r.name).join(', ')}. Elas podem ser editadas, pausadas ou abandonadas depois.`, confirmLabel: 'Aplicar modelo', danger: false }
    : confirm?.action.confirm
      ? { ...confirm.action.confirm, danger: confirm.action.tone === 'danger' }
      : null;

  return (
    <div className="mx-auto max-w-6xl">
      <SectionHeader
        as="h1"
        eyebrow="Tempo e rotina"
        title="Rotinas"
        description="Rotinas ativas acontecem sozinhas durante os avanços do tempo, respeitando sono, refeições, deslocamentos, prioridades e a fadiga do personagem."
        actions={<Button variant="primary" leftIcon={<Plus aria-hidden className="size-4" />} onClick={() => setEditor({ mode: 'create', form: defaultRoutineForm() })} disabled={running}>Nova rotina</Button>}
        className="mb-5"
      />
      <p className="mb-4 text-sm text-ink-muted">
        {c.active} ativa(s) · {c.paused} pausada(s) · {c.blocked} bloqueada(s) · {c.suspended} suspensa(s) · {c.completed} concluída(s) · {c.abandoned} abandonada(s)
      </p>
      {running && <p role="status" className="mb-4 rounded-ww border border-accent/60 p-3 text-sm text-ink">Avanço do tempo em andamento: mudanças nas rotinas ficam disponíveis ao final.</p>}
      <Tabs
        label="Grupos de rotinas"
        value={tab}
        onChange={setTab}
        items={[
          { id: 'current', label: `Atuais (${groups.current.length})`, content: list(groups.current, 'Nenhuma rotina além das necessidades básicas. Crie uma ou aplique um modelo.') },
          { id: 'basic', label: `Necessidades básicas (${groups.basic.length})`, content: list(groups.basic, 'Nenhuma necessidade básica configurada.') },
          { id: 'finished', label: `Encerradas (${groups.finished.length})`, content: list(groups.finished, 'Nenhuma rotina concluída ou abandonada.') },
          { id: 'templates', label: 'Modelos', content: <TemplatePicker templates={templates} busyKey={pending} onApply={(t) => setConfirm({ template: t })} /> },
          {
            id: 'methods',
            label: `Métodos de treino (${methodList.length})`,
            content: (
              <MethodsPanel
                methods={methodList}
                sequences={sequences}
                busyKey={pending}
                disabled={running}
                onCreate={() => setMethodEditor(defaultMethodForm())}
                onEdit={(id) => {
                  const m = methods.find((x) => x.id === id);
                  if (m) setMethodEditor(methodFormFrom(m));
                }}
                onSequence={(id) => {
                  const m = methods.find((x) => x.id === id);
                  if (m) setSequenceEditor(sequenceFormFrom(m, sim.time.clock.now));
                }}
              />
            ),
          },
        ]}
      />

      {editor && (
        <RoutineEditor
          open
          title={editor.mode === 'edit' ? `Editar: ${editor.form.name}` : editor.copyOf ? `Duplicar: ${editor.copyOf}` : 'Nova rotina'}
          initial={editor.form}
          basic={editor.mode === 'edit' && editor.basic}
          activities={activities}
          locations={locations}
          projects={projects}
          methods={methodChoices}
          defaultEndDate={dateOf(sim.time.clock.now + 365 * 1440)}
          busy={pending === 'routine-save'}
          onSubmit={submit}
          onClose={() => setEditor(null)}
        />
      )}
      {methodEditor && (
        <MethodEditor
          open
          title={methodEditor.id ? `Editar método: ${methodEditor.name}` : 'Novo método de treino'}
          initial={methodEditor}
          busy={pending === 'method-save'}
          onSubmit={saveMethod}
          onClose={() => setMethodEditor(null)}
        />
      )}
      {sequenceEditor && (
        <SequenceEditor
          open
          initial={sequenceEditor}
          activities={activities}
          now={sim.time.clock.now}
          busy={pending === 'sequence-save'}
          onSubmit={createSequence}
          onClose={() => setSequenceEditor(null)}
        />
      )}
      <ConfirmDialog
        open={!!confirmText}
        tone={confirmText?.danger ? 'danger' : 'default'}
        title={confirmText?.title ?? ''}
        description={confirmText?.description ?? ''}
        confirmLabel={confirmText?.confirmLabel}
        onConfirm={() => {
          if (!confirm) return;
          if ('template' in confirm) applyTemplate(confirm.template);
          else applyAction(confirm.row, confirm.action);
        }}
        onCancel={() => setConfirm(null)}
      />
    </div>
  );
}
