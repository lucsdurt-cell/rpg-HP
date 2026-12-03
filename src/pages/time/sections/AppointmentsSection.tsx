import { useMemo, useState } from 'react';
import { BellPlus, CalendarPlus } from 'lucide-react';
import { AppointmentEditor } from '@/components/time/AppointmentEditor';
import { AppointmentList } from '@/components/time/AppointmentList';
import { PostponeDialog, type PostponeValue } from '@/components/time/PostponeDialog';
import { ReminderEditor } from '@/components/time/ReminderEditor';
import { ReminderList } from '@/components/time/ReminderList';
import { Button } from '@/components/ui/Button';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import { Panel } from '@/components/ui/Panel';
import type { TimeSim } from '@/engine/time/advance';
import { dateOf, minuteOfDate, minuteOfDay } from '@/engine/time/calendar';
import {
  appointmentFormFrom,
  appointmentInputFromForm,
  defaultAppointmentForm,
  defaultReminderForm,
  reminderEventFromForm,
  type AppointmentForm,
  type ReminderForm,
} from '@/engine/time/presentation/forms';
import { activityOptions, appointmentLists, locationOptions, reminderRows, type AppointmentRowView, type ReminderRowView } from '@/engine/time/presentation/planningView';
import { useTimeActions } from '@/hooks/useTimeActions';
import type { Appointment } from '@/services/validation/timeSchemas';

/** Aba "Compromissos": compromissos pontuais e lembretes pessoais, com criação, confirmação, adiamento e cancelamento. */
export function AppointmentsSection({ sim }: { sim: TimeSim }) {
  const { run, pending } = useTimeActions();
  const lists = useMemo(() => appointmentLists(sim), [sim]);
  const reminders = useMemo(() => reminderRows(sim), [sim]);
  const activities = useMemo(() => activityOptions(), []);
  const locations = useMemo(() => locationOptions(), []);
  const [creating, setCreating] = useState<'appointment' | 'reminder' | null>(null);
  const [editing, setEditing] = useState<Appointment | null>(null);
  const [postponing, setPostponing] = useState<AppointmentRowView | null>(null);
  const [cancelling, setCancelling] = useState<AppointmentRowView | null>(null);
  const [cancellingReminder, setCancellingReminder] = useState<ReminderRowView | null>(null);
  const now = sim.time.clock.now;

  const setStatus = (row: AppointmentRowView, status: 'confirmed' | 'cancelled', reason = '') =>
    run(`appt-${row.id}-${status}`, (operationId) => ({ type: 'set-appointment-status', operationId, appointmentId: row.id, status, reason }), status === 'confirmed' ? `Compromisso confirmado: ${row.title}` : `Compromisso cancelado: ${row.title}`);

  const createAppointment = async (form: AppointmentForm) => {
    const ok = await run('appointment-create', (operationId) => ({ type: 'create-appointment', operationId, characterId: sim.tc.id, appointment: appointmentInputFromForm(form) }), (result) => {
      const conflicts = (result as { conflicts?: string[] } | null)?.conflicts ?? [];
      return conflicts.length
        ? { title: 'Compromisso marcado, com conflito de horário', message: `Coincide com: ${conflicts.join(', ')}. O planejador decide pela prioridade.`, tone: 'warning' }
        : { title: `Compromisso marcado: ${form.title.trim()}` };
    });
    if (ok) setCreating(null);
    return ok;
  };

  const conflictToast = (title: string) => (result: unknown) => {
    const conflicts = (result as { conflicts?: string[] } | null)?.conflicts ?? [];
    return conflicts.length
      ? { title: `${title}, com conflito de horário`, message: `Coincide com: ${conflicts.join(', ')}. O planejador decide pela prioridade.`, tone: 'warning' as const }
      : { title };
  };

  const updateAppointment = async (original: Appointment, form: AppointmentForm) => {
    const ok = await run(
      `appt-${original.id}-edit`,
      (operationId) => ({ type: 'update-appointment', operationId, appointmentId: original.id, appointment: appointmentInputFromForm(form, original) }),
      conflictToast(`Compromisso alterado: ${form.title.trim()}`),
    );
    if (ok) setEditing(null);
    return ok;
  };

  const createReminder = async (form: ReminderForm) => {
    const ok = await run('reminder-create', (operationId) => ({ type: 'schedule-event', operationId, event: reminderEventFromForm(form), origin: 'player' }), `Lembrete criado: ${form.title.trim()}`);
    if (ok) setCreating(null);
    return ok;
  };

  const postpone = async (row: AppointmentRowView, v: PostponeValue) => {
    let newStart: number;
    try {
      newStart = minuteOfDate(v.date) + v.minute;
    } catch {
      return false;
    }
    const ok = await run(`appt-${row.id}-postponed`, (operationId) => ({ type: 'set-appointment-status', operationId, appointmentId: row.id, status: 'postponed', newStart, reason: v.reason }), `Compromisso adiado: ${row.title}`);
    if (ok) setPostponing(null);
    return ok;
  };

  return (
    <div className="grid grid-cols-1 gap-5 xl:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)]">
      <Panel
        title="Compromissos"
        count={lists.upcoming.length}
        actions={<Button size="sm" variant="primary" leftIcon={<CalendarPlus aria-hidden className="size-3.5" />} onClick={() => setCreating('appointment')}>Novo compromisso</Button>}
      >
        <AppointmentList
          upcoming={lists.upcoming}
          history={lists.history}
          busyKey={pending}
          onConfirm={(r) => void setStatus(r, 'confirmed')}
          onCancel={setCancelling}
          onPostpone={setPostponing}
          onEdit={(row) => setEditing(sim.time.appointments.find((a) => a.id === row.id) ?? null)}
        />
      </Panel>
      <Panel
        title="Lembretes"
        count={reminders.upcoming.length}
        actions={<Button size="sm" variant="secondary" leftIcon={<BellPlus aria-hidden className="size-3.5" />} onClick={() => setCreating('reminder')}>Novo lembrete</Button>}
      >
        <ReminderList upcoming={reminders.upcoming} history={reminders.history} busyKey={pending} onCancel={setCancellingReminder} />
      </Panel>

      {creating === 'appointment' && (
        <AppointmentEditor open initial={defaultAppointmentForm(now)} activities={activities} locations={locations} busy={pending === 'appointment-create'} onSubmit={createAppointment} onClose={() => setCreating(null)} />
      )}
      {editing && (
        <AppointmentEditor
          open
          initial={appointmentFormFrom(editing)}
          editingTitle={editing.title}
          activities={activities}
          locations={locations}
          busy={pending === `appt-${editing.id}-edit`}
          onSubmit={(form) => updateAppointment(editing, form)}
          onClose={() => setEditing(null)}
        />
      )}
      {creating === 'reminder' && (
        <ReminderEditor open initial={defaultReminderForm(now)} busy={pending === 'reminder-create'} onSubmit={createReminder} onClose={() => setCreating(null)} />
      )}
      {postponing && (
        <PostponeDialog
          open
          title={`Adiar: ${postponing.title}`}
          initial={{ date: dateOf(now + 1440), minute: minuteOfDay(now), reason: '' }}
          busy={pending === `appt-${postponing.id}-postponed`}
          onConfirm={(v) => postpone(postponing, v)}
          onClose={() => setPostponing(null)}
        />
      )}
      <ConfirmDialog
        open={!!cancelling}
        tone="danger"
        title={cancelling ? `Cancelar “${cancelling.title}”?` : 'Cancelar compromisso?'}
        description="O compromisso deixa de acontecer e fica registrado no histórico como cancelado."
        confirmLabel="Cancelar compromisso"
        cancelLabel="Manter"
        onConfirm={() => {
          if (cancelling) void setStatus(cancelling, 'cancelled', 'Cancelado pelo jogador');
          setCancelling(null);
        }}
        onCancel={() => setCancelling(null)}
      />
      <ConfirmDialog
        open={!!cancellingReminder}
        tone="danger"
        title={cancellingReminder ? `Cancelar o lembrete “${cancellingReminder.title}”?` : 'Cancelar lembrete?'}
        description="O lembrete não aparecerá mais no calendário."
        confirmLabel="Cancelar lembrete"
        cancelLabel="Manter"
        onConfirm={() => {
          const r = cancellingReminder;
          setCancellingReminder(null);
          if (r) void run(`reminder-${r.id}`, (operationId) => ({ type: 'cancel-event', operationId, eventId: r.id, reason: 'Cancelado pelo jogador' }), `Lembrete cancelado: ${r.title}`);
        }}
        onCancel={() => setCancellingReminder(null)}
      />
    </div>
  );
}
