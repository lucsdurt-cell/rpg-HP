import { useState } from 'react';
import { ChevronLeft, ChevronRight, GraduationCap, Pencil, RotateCcw } from 'lucide-react';
import { EmptyState } from '@/components/feedback/EmptyState';
import { DateField } from '@/components/forms/DateField';
import { Badge, type BadgeTone } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import { IconButton } from '@/components/ui/IconButton';
import { Modal } from '@/components/ui/Modal';
import type { WorldDate } from '@/engine/time/calendar';
import type { AcademicCalendarView, AcademicPeriodView } from '@/engine/time/presentation/agendaView';
import { cn } from '@/utils/cn';

const CERTAINTY_TONE: Record<AcademicPeriodView['certainty'], BadgeTone> = { canon: 'success', estimated: 'warning', design: 'arcane' };

export interface AcademicCalendarPanelProps {
  view: AcademicCalendarView | null;
  onShiftYear: (delta: number) => void;
  onCurrentYear: () => void;
  onAdjust: (periodId: string, start: WorldDate, end: WorldDate) => Promise<boolean>;
  onRestore: () => void;
  busy: boolean;
}

/**
 * Calendário do ano letivo com a natureza de cada data (canônica, estimada ou regra do jogo).
 * Datas canônicas nunca são editáveis; as demais podem ser ajustadas para esta campanha.
 */
export function AcademicCalendarPanel({ view, onShiftYear, onCurrentYear, onAdjust, onRestore, busy }: AcademicCalendarPanelProps) {
  const [editing, setEditing] = useState<{ period: AcademicPeriodView; start: WorldDate; end: WorldDate } | null>(null);
  const [confirmRestore, setConfirmRestore] = useState(false);
  if (!view) {
    return (
      <EmptyState icon={<GraduationCap />} title="Sem calendário escolar"
        description="O personagem não está matriculado em uma escola com calendário acadêmico (educação em casa ou sem escola)." />
    );
  }
  return (
    <section aria-label="Calendário escolar">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="min-w-0">
          <h3 className="font-display text-lg text-heading">{view.label}</h3>
          <p className="text-sm text-ink-muted">
            {view.schoolYear !== null ? `${view.schoolYear}º ano do personagem` : 'Fora dos anos escolares do personagem'}
            {view.status && ` · Agora: ${view.status}`}
          </p>
        </div>
        <div className="flex items-center gap-1.5">
          <IconButton size="sm" label="Ano letivo anterior" icon={<ChevronLeft />} onClick={() => onShiftYear(-1)} />
          <Button size="sm" variant="secondary" onClick={onCurrentYear}>Ano atual</Button>
          <IconButton size="sm" label="Próximo ano letivo" icon={<ChevronRight />} onClick={() => onShiftYear(1)} />
        </div>
      </div>
      {view.customized && (
        <div className="mt-3 flex flex-wrap items-center gap-2 rounded-ww border border-warning/60 p-3 text-sm text-ink">
          Este ano letivo tem datas ajustadas nesta campanha.
          <Button size="sm" variant="ghost" leftIcon={<RotateCcw aria-hidden className="size-3.5" />} onClick={() => setConfirmRestore(true)} disabled={busy}>
            Restaurar datas do modelo
          </Button>
        </div>
      )}
      <ul className="mt-4 flex flex-col gap-2">
        {view.periods.map((p) => (
          <li key={p.id} className={cn('rounded-ww border p-3', p.current ? 'border-accent' : 'border-line', !p.applies && 'border-dashed')}>
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div className="min-w-0">
                <p className="font-medium text-ink">
                  {p.label}
                  {p.current && <Badge tone="accent" className="ml-2">Agora</Badge>}
                </p>
                <p className="text-sm tabular-nums text-ink">{p.range} <span className="text-ink-muted">· {p.kind} · {p.appliesTo}</span></p>
                {!p.applies && <p className="text-xs text-ink-muted">Não se aplica ao ano escolar do personagem.</p>}
                <p className="mt-1 text-xs text-ink-muted">{p.note}</p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <Badge tone={CERTAINTY_TONE[p.certainty]} title={p.certaintyLabel}>{p.certaintyShort}</Badge>
                {p.adjusted && <Badge tone="warning">Ajustada</Badge>}
                {p.editable ? (
                  <Button size="sm" variant="ghost" leftIcon={<Pencil aria-hidden className="size-3.5" />} onClick={() => setEditing({ period: p, start: p.start, end: p.end })} disabled={busy}>
                    Ajustar datas
                  </Button>
                ) : (
                  <span className="text-xs text-ink-muted">Data canônica (não editável)</span>
                )}
              </div>
            </div>
          </li>
        ))}
      </ul>
      <dl className="mt-4 grid grid-cols-1 gap-2 text-xs sm:grid-cols-3">
        {view.legend.map((l) => (
          <div key={l.id} className="flex items-start gap-2">
            <dt><Badge tone={CERTAINTY_TONE[l.id]}>{l.short}</Badge></dt>
            <dd className="text-ink-muted">{l.label}</dd>
          </div>
        ))}
      </dl>

      <Modal
        open={!!editing}
        onClose={() => setEditing(null)}
        title={editing ? `Ajustar: ${editing.period.label}` : 'Ajustar datas'}
        description="O ajuste vale só para esta campanha e para este ano letivo. Datas fora do ano letivo ou com início depois do fim são recusadas."
        footer={
          <>
            <Button variant="ghost" onClick={() => setEditing(null)}>Cancelar</Button>
            <Button
              variant="primary"
              loading={busy}
              loadingLabel="Salvando…"
              onClick={async () => {
                if (!editing) return;
                if (await onAdjust(editing.period.id, editing.start, editing.end)) setEditing(null);
              }}
            >
              Salvar datas
            </Button>
          </>
        }
      >
        {editing && (
          <div className="grid grid-cols-1 gap-4">
            <DateField legend="Início (inclusivo)" value={editing.start} onChange={(start) => setEditing({ ...editing, start })} />
            <DateField legend="Fim (inclusivo)" value={editing.end} onChange={(end) => setEditing({ ...editing, end })} />
          </div>
        )}
      </Modal>
      <ConfirmDialog
        open={confirmRestore}
        title="Restaurar as datas do modelo?"
        description="Todos os ajustes deste ano letivo voltam às datas do modelo do jogo (estimadas e de regra do jogo)."
        confirmLabel="Restaurar"
        onConfirm={() => {
          setConfirmRestore(false);
          onRestore();
        }}
        onCancel={() => setConfirmRestore(false)}
      />
    </section>
  );
}
