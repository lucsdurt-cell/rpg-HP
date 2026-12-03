import { DateField } from '@/components/forms/DateField';
import { NumberField } from '@/components/forms/NumberField';
import { TimeField } from '@/components/forms/TimeField';
import { Button } from '@/components/ui/Button';
import { Select } from '@/components/ui/Select';
import type { WorldDate } from '@/engine/time/calendar';
import type { AdvanceOptionView } from '@/engine/time/presentation/advanceView';
import type { AdvanceTarget } from '@/services/validation/timeSchemas';
import { cn } from '@/utils/cn';

export type DurationUnit = Extract<AdvanceTarget, { kind: 'duration' }>['unit'];

export interface AdvanceTargetPickerProps {
  quick: readonly AdvanceOptionView[];
  smart: readonly AdvanceOptionView[];
  units: ReadonlyArray<{ value: DurationUnit; label: string }>;
  /** Chave do destino escolhido: id rápido/inteligente, 'custom' ou 'until'. */
  selected: string | null;
  onPick: (key: string) => void;
  custom: { amount: number; unit: DurationUnit };
  onCustomChange: (value: { amount: number; unit: DurationUnit }) => void;
  until: { date: WorldDate; minute: number };
  onUntilChange: (value: { date: WorldDate; minute: number }) => void;
  goalYears: number;
  onGoalYearsChange: (years: number) => void;
  disabled?: boolean;
}

const pressed = (on: boolean) =>
  cn('rounded-ww border px-3 py-2 text-left text-sm transition-colors disabled:opacity-disabled', on ? 'border-accent bg-accent/15 text-ink' : 'border-line bg-surface-raised text-ink hover:border-accent');

/** Escolha do destino de um avanço do tempo (nada avança aqui: só seleciona para a prévia). */
export function AdvanceTargetPicker(p: AdvanceTargetPickerProps) {
  return (
    <div className="flex flex-col gap-5">
      <fieldset disabled={p.disabled} className="min-w-0">
        <legend className="mb-2 text-sm font-semibold text-heading">Avanços rápidos</legend>
        <div className="grid grid-cols-3 gap-2 sm:grid-cols-5 xl:grid-cols-7">
          {p.quick.map((o) => (
            <button key={o.id} type="button" aria-pressed={p.selected === o.id} title={o.description} onClick={() => p.onPick(o.id)} className={cn(pressed(p.selected === o.id), 'text-center tabular-nums')}>
              {o.label}
            </button>
          ))}
        </div>
      </fieldset>

      <fieldset disabled={p.disabled} className="min-w-0">
        <legend className="mb-2 text-sm font-semibold text-heading">Avanços inteligentes</legend>
        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 xl:grid-cols-3">
          {p.smart.map((o) => (
            <button key={o.id} type="button" aria-pressed={p.selected === o.id} onClick={() => p.onPick(o.id)} className={pressed(p.selected === o.id)}>
              <span className="block font-medium">{o.label}</span>
              <span className="mt-0.5 block text-xs text-ink-muted">{o.description}</span>
            </button>
          ))}
        </div>
        <NumberField
          className="mt-3 max-w-xs"
          label="Limite do “próximo objetivo”"
          value={p.goalYears}
          min={1}
          max={100}
          suffix="anos"
          description="O avanço termina antes se uma rotina alcançar seu objetivo."
          onChange={(v) => v !== null && p.onGoalYearsChange(v)}
        />
      </fieldset>

      <fieldset disabled={p.disabled} className="min-w-0 rounded-ww border border-line p-3">
        <legend className="px-1 text-sm font-semibold text-heading">Intervalo personalizado</legend>
        <div className="grid grid-cols-1 items-end gap-3 sm:grid-cols-[1fr_1fr_auto]">
          <NumberField label="Quantidade" value={p.custom.amount} min={1} max={1_000_000} onChange={(v) => v !== null && p.onCustomChange({ ...p.custom, amount: v })} />
          <Select label="Unidade" value={p.custom.unit} options={p.units} onChange={(unit) => p.onCustomChange({ ...p.custom, unit })} />
          <Button variant={p.selected === 'custom' ? 'primary' : 'secondary'} aria-pressed={p.selected === 'custom'} onClick={() => p.onPick('custom')}>
            Usar intervalo
          </Button>
        </div>
      </fieldset>

      <fieldset disabled={p.disabled} className="min-w-0 rounded-ww border border-line p-3">
        <legend className="px-1 text-sm font-semibold text-heading">Até uma data e hora</legend>
        <div className="grid grid-cols-1 items-end gap-3 md:grid-cols-[1fr_auto_auto]">
          <DateField legend="Data" value={p.until.date} onChange={(date) => p.onUntilChange({ ...p.until, date })} />
          <TimeField label="Horário" value={p.until.minute} onChange={(minute) => p.onUntilChange({ ...p.until, minute })} />
          <Button variant={p.selected === 'until' ? 'primary' : 'secondary'} aria-pressed={p.selected === 'until'} onClick={() => p.onPick('until')}>
            Usar data
          </Button>
        </div>
      </fieldset>
    </div>
  );
}
