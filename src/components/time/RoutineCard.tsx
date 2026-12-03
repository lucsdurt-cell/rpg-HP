import { Copy, Pencil, Repeat } from 'lucide-react';
import { Badge, type BadgeTone } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { ProgressBar } from '@/components/ui/ProgressBar';
import type { RoutineActionView, RoutineRowView } from '@/engine/time/presentation/planningView';
import type { RoutineStatus } from '@/services/validation/timeSchemas';

const STATUS_TONE: Record<RoutineStatus, BadgeTone> = { active: 'success', paused: 'neutral', blocked: 'warning', suspended: 'warning', completed: 'accent', abandoned: 'danger' };

export interface RoutineCardProps {
  row: RoutineRowView;
  onAction: (row: RoutineRowView, action: RoutineActionView) => void;
  onEdit: (row: RoutineRowView) => void;
  /** Abre o editor de criação com a configuração desta rotina (necessidades básicas não são duplicáveis). */
  onDuplicate?: (row: RoutineRowView) => void;
  busyKey: string | null;
}

function Info({ label, value }: { label: string; value: string }) {
  return (
    <div className="min-w-0">
      <dt className="text-xs text-ink-muted">{label}</dt>
      <dd className="text-sm text-ink">{value}</dd>
    </div>
  );
}

/** Uma rotina permanente: estado, agenda, objetivos, políticas, estatísticas e ações permitidas pelo motor. */
export function RoutineCard({ row, onAction, onEdit, onDuplicate, busyKey }: RoutineCardProps) {
  const disabledActions = row.actions.filter((a) => a.disabledReason);
  return (
    <article className="rounded-ww border border-line bg-surface p-4" aria-label={`Rotina ${row.name}`}>
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="min-w-0">
          <h3 className="flex items-center gap-2 font-display text-lg text-heading">
            <Repeat aria-hidden className="size-4 shrink-0 text-accent" />
            <span className="min-w-0">{row.name}</span>
          </h3>
          <p className="text-xs text-ink-muted">{row.categoryLabel} · {row.activity}</p>
        </div>
        <div className="flex flex-wrap gap-1.5">
          {row.basic && <Badge tone="arcane">Necessidade básica</Badge>}
          <Badge tone={STATUS_TONE[row.status]}>{row.statusLabel}</Badge>
        </div>
      </div>
      {row.description && <p className="mt-2 text-sm text-ink">{row.description}</p>}
      <p className="mt-2 text-xs text-ink-muted">
        {row.statusHint}
        {row.status !== 'active' && ` Desde ${row.since}.`}
        {row.statusBy && ` ${row.statusBy}`}
      </p>
      {row.statusReason && <p className="text-xs text-ink">Motivo: {row.statusReason}</p>}
      {row.linkedFrom && <p className="text-xs text-ink-muted">Criada a partir de “{row.linkedFrom}”.</p>}

      <dl className="mt-3 grid grid-cols-1 gap-x-6 gap-y-2 sm:grid-cols-2 lg:grid-cols-3">
        <Info label="Quando" value={row.schedule} />
        <Info label="Horário" value={row.timing} />
        <Info label="Duração" value={row.duration} />
        <Info label="Intensidade" value={row.intensity} />
        <Info label="Prioridade" value={row.priority} />
        <Info label="Próxima ocorrência" value={row.next} />
        <Info label="Último resultado" value={row.stats.last ?? 'Ainda não ocorreu'} />
        <Info label="Vigência" value={row.validity} />
        <Info label="Locais" value={row.locations} />
        {row.requirements && <Info label="Requisitos" value={row.requirements} />}
        {row.projects.length > 0 && <Info label="Projetos" value={row.projects.map((p) => p.name).join(', ')} />}
      </dl>
      {row.backlog && <p className="mt-2 text-sm text-warning">{row.backlog}</p>}

      {row.objectives.length > 0 && (
        <div className="mt-3 flex flex-col gap-2">
          {row.objectives.map((o) => (
            <div key={o.id} className="rounded-ww border border-line p-2">
              <p className="text-sm text-ink">
                {o.label} <span className="text-xs text-ink-muted">({o.kind} · ao alcançar: {o.onReached})</span>
              </p>
              {o.progress ? (
                <ProgressBar className="mt-1" value={o.progress.value} max={o.progress.max} label={o.progress.label} valueText={o.valueText} size="sm" tone={o.reached ? 'health' : 'accent'} />
              ) : (
                <p className="text-xs text-ink-muted">{o.valueText}</p>
              )}
              {o.reachedAt && <p className="mt-1 text-xs text-success">Alcançado em {o.reachedAt}</p>}
            </div>
          ))}
        </div>
      )}

      <details className="mt-3">
        <summary className="cursor-pointer text-sm text-ink-muted hover:text-ink">Políticas e estatísticas</summary>
        <dl className="mt-2 grid grid-cols-1 gap-x-6 gap-y-2 sm:grid-cols-2">
          <Info label="Em conflito" value={row.policies.conflict} />
          <Info label="Se uma condição falhar" value={row.policies.onConditionFail} />
          {row.policies.substitute && <Info label="Atividade substituta" value={row.policies.substitute} />}
          <Info label="Adaptação automática" value={row.policies.adaptive} />
          <Info label="Ocorrências" value={`${row.stats.done} realizadas de ${row.stats.planned} planejadas · ${row.stats.missed} perdidas · ${row.stats.rescheduled} reagendadas · ${row.stats.blocked} bloqueadas`} />
          <Info label="Tempo total dedicado" value={row.stats.hours} />
          {row.conditions > 0 && <Info label="Condições" value={`${row.conditions} condição(ões) verificadas antes de cada ocorrência`} />}
        </dl>
      </details>

      <details className="mt-2">
        <summary className="cursor-pointer text-sm text-ink-muted hover:text-ink">Histórico da rotina ({row.history.length})</summary>
        {row.history.length === 0 ? (
          <p className="mt-2 text-xs text-ink-muted">Sem mudanças registradas ainda (estados, objetivos alcançados e edições aparecem aqui).</p>
        ) : (
          <ul className="mt-2 flex flex-col gap-1 text-sm">
            {row.history.map((h, i) => (
              <li key={`${h.at}-${i}`} className="text-ink"><span className="text-ink-muted">{h.at} — </span>{h.text}</li>
            ))}
          </ul>
        )}
      </details>

      <div className="mt-3 flex flex-wrap gap-2">
        {row.editable && (
          <Button size="sm" variant="secondary" leftIcon={<Pencil aria-hidden className="size-3.5" />} onClick={() => onEdit(row)} disabled={!!busyKey}>
            Editar
          </Button>
        )}
        {onDuplicate && !row.basic && (
          <Button size="sm" variant="secondary" leftIcon={<Copy aria-hidden className="size-3.5" />} onClick={() => onDuplicate(row)} disabled={!!busyKey} aria-label={`Duplicar a rotina ${row.name}`}>
            Duplicar
          </Button>
        )}
        {row.actions.map((a) => (
          <Button
            key={a.id}
            size="sm"
            variant={a.tone === 'danger' ? 'danger' : a.tone === 'primary' ? 'primary' : 'secondary'}
            onClick={() => onAction(row, a)}
            disabled={!!a.disabledReason || !!busyKey}
            loading={busyKey === `routine-${row.id}-${a.id}`}
            loadingLabel="Aplicando…"
          >
            {a.label}
          </Button>
        ))}
      </div>
      {disabledActions.length > 0 && (
        <ul className="mt-2 text-xs text-ink-muted">
          {disabledActions.map((a) => <li key={a.id}>{a.label}: {a.disabledReason}</li>)}
        </ul>
      )}
    </article>
  );
}
