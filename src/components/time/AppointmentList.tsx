import type { ReactNode } from 'react';
import { CalendarCheck, CalendarClock, CalendarX, Pencil } from 'lucide-react';
import { EmptyState } from '@/components/feedback/EmptyState';
import { Badge, type BadgeTone } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import type { AppointmentRowView } from '@/engine/time/presentation/planningView';
import type { Appointment } from '@/services/validation/timeSchemas';

const STATUS_TONE: Record<Appointment['status'], BadgeTone> = {
  planned: 'neutral', confirmed: 'success', 'in-progress': 'accent', done: 'success', cancelled: 'neutral', postponed: 'warning', missed: 'danger', blocked: 'warning',
};

export interface AppointmentListProps {
  upcoming: readonly AppointmentRowView[];
  history: readonly AppointmentRowView[];
  onConfirm: (row: AppointmentRowView) => void;
  onCancel: (row: AppointmentRowView) => void;
  onPostpone: (row: AppointmentRowView) => void;
  /** Editar um compromisso futuro e em aberto. */
  onEdit: (row: AppointmentRowView) => void;
  busyKey: string | null;
}

function Row({ row, actions }: { row: AppointmentRowView; actions?: ReactNode }) {
  return (
    <li className="rounded-ww border border-line bg-surface p-3">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="min-w-0">
          <p className="font-medium text-ink">{row.title}</p>
          <p className="text-sm text-ink">
            {row.when} <span className="text-ink-muted">({row.relative}) · {row.duration}</span>
          </p>
          <p className="text-xs text-ink-muted">
            {row.category} · {row.activity} · {row.location} · Prioridade {row.priority.toLowerCase()} · {row.fixed} · {row.execution}
          </p>
          <p className="text-xs text-ink-muted">Origem: {row.origin} · Interrompe avanços: {row.interruption}</p>
          {row.notes && <p className="mt-1 text-sm text-ink">{row.notes}</p>}
          {row.statusReason && <p className="mt-1 text-xs text-ink-muted">{row.statusReason}</p>}
        </div>
        <div className="flex flex-wrap items-center gap-1.5">
          {row.awaitingConfirmation && <Badge tone="warning">Aguarda sua confirmação</Badge>}
          <Badge tone={STATUS_TONE[row.status]}>{row.statusLabel}</Badge>
        </div>
      </div>
      {actions && <div className="mt-2 flex flex-wrap gap-2">{actions}</div>}
    </li>
  );
}

/** Compromissos marcados (próximos, com ações permitidas) e histórico recente. */
export function AppointmentList({ upcoming, history, onConfirm, onCancel, onPostpone, onEdit, busyKey }: AppointmentListProps) {
  return (
    <div className="flex flex-col gap-5">
      <section aria-label="Próximos compromissos">
        <h3 className="mb-2 font-display text-lg text-heading">Próximos</h3>
        {upcoming.length === 0 ? (
          <EmptyState compact title="Nenhum compromisso marcado" />
        ) : (
          <ul className="flex flex-col gap-2">
            {upcoming.map((r) => (
              <Row
                key={r.id}
                row={r}
                actions={
                  <>
                    {r.canConfirm && (
                      <Button size="sm" variant="primary" leftIcon={<CalendarCheck aria-hidden className="size-3.5" />} onClick={() => onConfirm(r)} disabled={!!busyKey} loading={busyKey === `appt-${r.id}-confirmed`} loadingLabel="Confirmando…">
                        Confirmar
                      </Button>
                    )}
                    {r.canEdit && (
                      <Button size="sm" variant="secondary" leftIcon={<Pencil aria-hidden className="size-3.5" />} onClick={() => onEdit(r)} disabled={!!busyKey} aria-label={`Editar o compromisso ${r.title}`}>
                        Editar
                      </Button>
                    )}
                    {r.canPostpone && (
                      <Button size="sm" variant="secondary" leftIcon={<CalendarClock aria-hidden className="size-3.5" />} onClick={() => onPostpone(r)} disabled={!!busyKey}>
                        Adiar
                      </Button>
                    )}
                    {r.canCancel && (
                      <Button size="sm" variant="danger" leftIcon={<CalendarX aria-hidden className="size-3.5" />} onClick={() => onCancel(r)} disabled={!!busyKey} loading={busyKey === `appt-${r.id}-cancelled`} loadingLabel="Cancelando…">
                        Cancelar
                      </Button>
                    )}
                  </>
                }
              />
            ))}
          </ul>
        )}
      </section>
      {history.length > 0 && (
        <section aria-label="Histórico de compromissos">
          <h3 className="mb-2 font-display text-lg text-heading">Histórico</h3>
          <ul className="flex flex-col gap-2">
            {history.map((r) => <Row key={r.id} row={r} />)}
          </ul>
        </section>
      )}
    </div>
  );
}
