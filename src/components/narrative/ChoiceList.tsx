import { useState } from 'react';
import type { NarrativeChoice } from '@/types/domain';
import { choiceLabel, requiresConfirmation } from '@/engine/narrative/choices';
import { ConfirmDialog } from '../ui/ConfirmDialog';
import { ChoiceCard } from './ChoiceCard';

export interface ChoiceListProps {
  choices: NarrativeChoice[];
  onChoose: (choice: NarrativeChoice, label: string) => void;
  busy?: boolean;
  selectedId?: string | null;
}

/** Lista de escolhas numeradas (1, 2, 3…) com confirmação para decisões irreversíveis. */
export function ChoiceList({ choices, onChoose, busy = false, selectedId = null }: ChoiceListProps) {
  const [pending, setPending] = useState<{ choice: NarrativeChoice; label: string } | null>(null);

  const handleSelect = (choice: NarrativeChoice, label: string) => {
    if (busy) return;
    if (requiresConfirmation(choice)) setPending({ choice, label });
    else onChoose(choice, label);
  };

  return (
    <>
      <ol className="grid gap-2.5" aria-label="Escolhas disponíveis">
        {choices.map((choice, index) => {
          const label = choiceLabel(index);
          return (
            <li key={choice.id}>
              <ChoiceCard
                choice={choice}
                label={label}
                busy={busy}
                selected={selectedId === choice.id}
                onSelect={(c) => handleSelect(c, label)}
              />
            </li>
          );
        })}
      </ol>
      <ConfirmDialog
        open={pending !== null}
        title="Confirmar decisão irreversível"
        description={
          pending ? `“${pending.choice.title}” não poderá ser desfeita. Deseja continuar?` : ''
        }
        confirmLabel="Sim, continuar"
        onCancel={() => setPending(null)}
        onConfirm={() => {
          if (pending) onChoose(pending.choice, pending.label);
          setPending(null);
        }}
      />
    </>
  );
}
