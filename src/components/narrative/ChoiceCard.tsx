import { Clock, Lock, ShieldAlert, TriangleAlert } from 'lucide-react';
import type { NarrativeChoice } from '@/types/domain';
import { formatEstimatedTime, isChoiceSelectable, RISK_LABEL, unavailableReason } from '@/engine/narrative/choices';
import { cn } from '@/utils/cn';

export interface ChoiceCardProps {
  choice: NarrativeChoice;
  label: string;
  selected?: boolean;
  /** Bloqueia todas as escolhas enquanto uma ação é processada. */
  busy?: boolean;
  onSelect: (choice: NarrativeChoice) => void;
}

/**
 * Cartão de escolha. Mostra a intenção e só o indispensável conhecido pelo personagem (risco
 * relevante, requisito, decisão irreversível). Duração só se o jogador pedir (etapa 7.2 §13, §34);
 * nunca probabilidade, recompensa ou consequência futura.
 */
export function ChoiceCard({ choice, label, selected = false, busy = false, onSelect }: ChoiceCardProps) {
  const selectable = isChoiceSelectable(choice);
  const reason = unavailableReason(choice);
  const time = formatEstimatedTime(choice.estimatedMinutes);
  const reasonId = `choice-${choice.id}-reason`;

  return (
    <button
      type="button"
      onClick={() => onSelect(choice)}
      disabled={!selectable || busy}
      aria-pressed={selected}
      aria-describedby={reason ? reasonId : undefined}
      className={cn(
        'group flex w-full items-start gap-3 rounded-ww border px-3 py-3 text-left transition-colors sm:px-4',
        selectable
          ? 'border-line bg-surface hover:border-accent/70 hover:bg-surface-raised active:bg-surface'
          : // Indisponível: tracejado + cadeado + motivo em texto (sem opacidade, para o motivo
            // continuar plenamente legível).
            'border-dashed border-line-control bg-transparent',
        selected && 'border-accent bg-accent/10',
        busy && selectable && 'opacity-disabled',
      )}
    >
      <span
        aria-hidden
        className={cn(
          'flex size-8 shrink-0 items-center justify-center rounded border font-display text-sm',
          selectable ? 'border-accent/60 text-accent-strong group-hover:bg-accent/15' : 'border-line text-ink-muted',
          selected && 'bg-accent-fill text-on-accent',
        )}
      >
        {selectable ? label : <Lock className="size-3.5" />}
      </span>
      <span className="min-w-0 flex-1">
        <span className={cn('block font-medium', selectable ? 'text-ink' : 'text-ink-secondary')}>
          <span className="ww-sr-only">Opção {label}: </span>
          {choice.title}
        </span>
        {choice.description && <span className="mt-0.5 block text-sm text-ink-muted">{choice.description}</span>}
        <span className="mt-2 flex flex-wrap gap-x-3 gap-y-1 text-xs text-ink-muted">
          {choice.category && <span className="uppercase tracking-wider">{choice.category}</span>}
          {choice.knownRisk && (
            <span className="flex items-center gap-1">
              <ShieldAlert aria-hidden className="size-3.5" />
              {RISK_LABEL[choice.knownRisk]}
            </span>
          )}
          {time && (
            <span className="flex items-center gap-1">
              <Clock aria-hidden className="size-3.5" />
              Duração aproximada {time}
            </span>
          )}
          {choice.irreversible && (
            <span className="flex items-center gap-1 text-accent">
              <TriangleAlert aria-hidden className="size-3.5" />
              Decisão irreversível — pedirá confirmação
            </span>
          )}
        </span>
        {reason && (
          <span id={reasonId} className="mt-1.5 block text-xs text-danger">
            Indisponível: {reason}
          </span>
        )}
      </span>
    </button>
  );
}
