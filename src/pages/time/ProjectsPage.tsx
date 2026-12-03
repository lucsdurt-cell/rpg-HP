import { useMemo, useState } from 'react';
import { FolderKanban, Plus } from 'lucide-react';
import { EmptyState } from '@/components/feedback/EmptyState';
import { ProjectCard } from '@/components/time/ProjectCard';
import { ProjectEditor } from '@/components/time/ProjectEditor';
import { ProjectEffortChart } from '@/components/time/ProjectEffortChart';
import { TimeEmptyState } from '@/components/time/TimeEmptyState';
import { Button } from '@/components/ui/Button';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import { SectionHeader } from '@/components/ui/SectionHeader';
import { Tabs } from '@/components/ui/Tabs';
import { defaultProjectForm, projectInputFromForm, type ProjectForm } from '@/engine/time/presentation/forms';
import { projectEffortView, projectLists, type ProjectActionView, type ProjectRowView } from '@/engine/time/presentation/planningView';
import { useTimeActions } from '@/hooks/useTimeActions';
import { useTimeSim } from '@/hooks/useTimeSim';

/** Módulo "Projetos": objetivos de longo prazo alimentados pelo tempo das rotinas vinculadas (etapa 4). */
export function ProjectsPage() {
  const { sim, running, isDemo } = useTimeSim();
  const { run, pending } = useTimeActions();
  const [tab, setTab] = useState('open');
  const [creating, setCreating] = useState(false);
  const [confirm, setConfirm] = useState<{ row: ProjectRowView; action: ProjectActionView } | null>(null);
  const lists = useMemo(() => (sim ? projectLists(sim) : null), [sim]);
  const effort = useMemo(() => (sim && tab === 'effort' ? projectEffortView(sim) : []), [sim, tab]);
  if (!sim || !lists) return <TimeEmptyState isDemo={isDemo} title="Projetos indisponíveis" icon={<FolderKanban />} />;

  const apply = (row: ProjectRowView, action: ProjectActionView) => {
    setConfirm(null);
    void run(`project-${row.id}-${action.id}`, (operationId) => ({ type: 'set-project-status', operationId, projectId: row.id, status: action.status, reason: '' }), `${row.name}: ${action.label.toLowerCase()}.`);
  };

  const create = async (form: ProjectForm) => {
    const ok = await run('project-create', (operationId) => ({ type: 'create-project', operationId, characterId: sim.tc.id, project: projectInputFromForm(form) }), `Projeto criado: ${form.name.trim()}. Vincule rotinas a ele para investir tempo.`);
    if (ok) setCreating(false);
    return ok;
  };

  const cards = (rows: readonly ProjectRowView[], empty: string) =>
    rows.length === 0 ? (
      <EmptyState compact title={empty} />
    ) : (
      <div className="grid grid-cols-1 gap-3 lg:grid-cols-2">
        {rows.map((p) => <ProjectCard key={p.id} row={p} busyKey={pending} onAction={(row, a) => (a.confirm ? setConfirm({ row, action: a }) : apply(row, a))} />)}
      </div>
    );

  return (
    <div className="mx-auto max-w-6xl">
      <SectionHeader
        as="h1"
        eyebrow="Tempo e rotina"
        title="Projetos"
        description="Projetos avançam com o tempo investido pelas rotinas vinculadas. Etapas sem duração definida nunca se concluem sozinhas, e bloqueios impedem progresso — nada é inventado."
        actions={<Button variant="primary" leftIcon={<Plus aria-hidden className="size-4" />} onClick={() => setCreating(true)} disabled={running}>Novo projeto</Button>}
        className="mb-5"
      />
      {running && <p role="status" className="mb-4 rounded-ww border border-accent/60 p-3 text-sm text-ink">Avanço do tempo em andamento: os projetos exibidos são os do início do avanço.</p>}
      <Tabs
        label="Projetos"
        value={tab}
        onChange={setTab}
        items={[
          { id: 'open', label: `Em aberto (${lists.open.length})`, content: cards(lists.open, 'Nenhum projeto em aberto.') },
          { id: 'closed', label: `Encerrados (${lists.closed.length})`, content: cards(lists.closed, 'Nenhum projeto encerrado.') },
          { id: 'effort', label: 'Tempo investido', content: <ProjectEffortChart rows={effort} /> },
        ]}
      />
      {creating && (
        <ProjectEditor
          open
          initial={defaultProjectForm()}
          projects={lists.open.map((p) => ({ value: p.id, label: p.name }))}
          busy={pending === 'project-create'}
          onSubmit={create}
          onClose={() => setCreating(false)}
        />
      )}
      <ConfirmDialog
        open={!!confirm}
        tone="danger"
        title={confirm?.action.confirm?.title ?? ''}
        description={confirm?.action.confirm?.description ?? ''}
        confirmLabel={confirm?.action.confirm?.confirmLabel}
        onConfirm={() => confirm && apply(confirm.row, confirm.action)}
        onCancel={() => setConfirm(null)}
      />
    </div>
  );
}
