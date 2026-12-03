import { FolderKanban, Lock } from 'lucide-react';
import { Badge, type BadgeTone } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { ProgressBar } from '@/components/ui/ProgressBar';
import type { ProjectActionView, ProjectRowView } from '@/engine/time/presentation/planningView';
import type { ProjectStatus } from '@/services/validation/timeSchemas';

const STATUS_TONE: Record<ProjectStatus, BadgeTone> = { planned: 'neutral', active: 'success', paused: 'neutral', blocked: 'warning', completed: 'accent', failed: 'danger', abandoned: 'danger' };

export interface ProjectCardProps {
  row: ProjectRowView;
  onAction: (row: ProjectRowView, action: ProjectActionView) => void;
  busyKey: string | null;
}

/** Projeto de longo prazo: etapas, tempo investido (sem progresso inventado), bloqueios e rotinas vinculadas. */
export function ProjectCard({ row, onAction, busyKey }: ProjectCardProps) {
  return (
    <article className="rounded-ww border border-line bg-surface p-4" aria-label={`Projeto ${row.name}`}>
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="min-w-0">
          <h3 className="flex items-center gap-2 font-display text-lg text-heading">
            <FolderKanban aria-hidden className="size-4 shrink-0 text-accent" />
            <span className="min-w-0">{row.name}</span>
          </h3>
          <p className="text-xs text-ink-muted">{row.category} · Prioridade {row.priority.toLowerCase()}</p>
        </div>
        <Badge tone={STATUS_TONE[row.status]}>{row.statusLabel}</Badge>
      </div>
      {row.objective && <p className="mt-2 text-sm text-ink"><span className="text-ink-muted">Objetivo: </span>{row.objective}</p>}
      {row.description && <p className="mt-1 text-sm text-ink">{row.description}</p>}
      {row.statusReason && <p className="mt-1 text-xs text-ink-muted">Motivo: {row.statusReason}</p>}

      {row.resolutionNotice && (
        <p role="note" className="mt-2 rounded-ww border border-info/60 p-2 text-sm text-ink">
          <strong className="font-semibold">{row.resolutionNotice}</strong>{' '}
          <span className="text-ink-secondary">Nesta etapa o projeto registra só tempo investido, etapas, dependências e bloqueios reais; descobertas, criações ou lucros não são gerados.</span>
        </p>
      )}

      <p className="mt-3 text-sm text-ink">{row.invested} investidas · {row.stagesDone}</p>
      <dl className="mt-1 grid grid-cols-1 gap-x-6 gap-y-1 text-sm sm:grid-cols-2">
        <div className="min-w-0"><dt className="text-xs text-ink-muted">Etapa atual</dt><dd className="text-ink">{row.currentStage ?? 'Todas as etapas concluídas'}</dd></div>
        <div className="min-w-0"><dt className="text-xs text-ink-muted">Próxima sessão</dt><dd className="text-ink">{row.nextSession ?? (row.final ? '—' : 'Nenhuma rotina ativa vinculada')}</dd></div>
      </dl>
      {row.progress ? (
        <ProgressBar className="mt-1" value={row.progress.value} max={row.progress.max} label={row.progress.label} valueText={`${Math.round((row.progress.value / row.progress.max) * 100)}%`} size="sm" />
      ) : (
        <p className="text-xs text-ink-muted">Sem progresso percentual: há etapas sem duração definida (só concluem por decisão ou acontecimento).</p>
      )}

      {row.blockers.length > 0 && (
        <ul className="mt-3 flex flex-col gap-1 rounded-ww border border-warning/60 p-2 text-sm">
          {row.blockers.map((b) => (
            <li key={b.id} className="flex items-start gap-1.5 text-ink">
              <Lock aria-hidden className="mt-0.5 size-3.5 shrink-0 text-warning" />
              <span>{b.reason} <span className="text-xs text-ink-muted">(desde {b.since})</span></span>
            </li>
          ))}
        </ul>
      )}

      <details className="mt-3">
        <summary className="cursor-pointer text-sm text-ink-muted hover:text-ink">Etapas, requisitos e histórico</summary>
        <ol className="mt-2 flex flex-col gap-2">
          {row.stages.map((s, i) => (
            <li key={s.id} className="rounded-ww border border-line p-2">
              <p className="text-sm text-ink">
                {i + 1}. {s.label} {s.done && <Badge tone="success" className="ml-1">Concluída</Badge>}
              </p>
              <p className="text-xs text-ink-muted">{s.invested} de {s.required}</p>
              {s.progress && <ProgressBar className="mt-1" value={s.progress.value} max={s.progress.max} label={s.progress.label} size="xs" />}
            </li>
          ))}
        </ol>
        <dl className="mt-3 grid grid-cols-1 gap-2 text-sm sm:grid-cols-2">
          <div><dt className="text-xs text-ink-muted">Depende de</dt><dd className="text-ink">{row.dependencies.length ? row.dependencies.map((d) => `${d.name} (${d.status})`).join(', ') : 'Nenhum projeto'}</dd></div>
          <div><dt className="text-xs text-ink-muted">Conhecimento exigido</dt><dd className="text-ink">{row.knowledge.length ? row.knowledge.join(', ') : 'Nenhum'}</dd></div>
          <div><dt className="text-xs text-ink-muted">Recursos</dt><dd className="text-ink">{row.resources.length ? row.resources.join(', ') : 'Nenhum'}</dd></div>
          <div><dt className="text-xs text-ink-muted">Rotinas vinculadas</dt><dd className="text-ink">{row.routines.length ? row.routines.map((r) => `${r.name} (${r.status})`).join(', ') : 'Nenhuma — vincule pela edição de uma rotina'}</dd></div>
        </dl>
        {row.history.length > 0 && (
          <ul className="mt-3 flex flex-col gap-1 text-xs">
            {row.history.map((h, i) => <li key={`${h.at}-${i}`} className="text-ink"><span className="text-ink-muted">{h.at} — </span>{h.text}</li>)}
          </ul>
        )}
      </details>

      {row.actions.length > 0 && (
        <div className="mt-3 flex flex-wrap gap-2">
          {row.actions.map((a) => (
            <Button
              key={a.id}
              size="sm"
              variant={a.tone === 'danger' ? 'danger' : a.tone === 'primary' ? 'primary' : 'secondary'}
              onClick={() => onAction(row, a)}
              disabled={!!busyKey}
              loading={busyKey === `project-${row.id}-${a.id}`}
              loadingLabel="Aplicando…"
            >
              {a.label}
            </Button>
          ))}
        </div>
      )}
    </article>
  );
}
