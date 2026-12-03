/**
 * Regras puras de apresentação de escolhas narrativas.
 * O motor decide disponibilidade e rótulos; componentes apenas exibem.
 * A resolução das escolhas (consequências) pertence à etapa 6.
 */
import type { ChoiceRisk, NarrativeChoice } from '@/types/domain';

const LETTERS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';

/** A, B, C… e depois A2, B2… para listas muito longas. */
export function choiceLabel(index: number): string {
  if (!Number.isInteger(index) || index < 0) throw new RangeError('Índice de escolha inválido');
  const letter = LETTERS[index % LETTERS.length] as string;
  const cycle = Math.floor(index / LETTERS.length);
  return cycle === 0 ? letter : `${letter}${cycle + 1}`;
}

/** Uma escolha só é selecionável se disponível e com todos os requisitos atendidos. */
export function isChoiceSelectable(choice: NarrativeChoice): boolean {
  if (!choice.available) return false;
  return (choice.requirements ?? []).every((r) => r.met);
}

export function unavailableReason(choice: NarrativeChoice): string | null {
  if (isChoiceSelectable(choice)) return null;
  if (choice.unavailableReason) return choice.unavailableReason;
  const missing = (choice.requirements ?? []).filter((r) => !r.met).map((r) => r.label);
  return missing.length > 0 ? `Requisitos não atendidos: ${missing.join(', ')}` : 'Indisponível no momento';
}

export function requiresConfirmation(choice: NarrativeChoice): boolean {
  return choice.irreversible === true;
}

export const RISK_LABEL: Record<ChoiceRisk, string> = {
  unknown: 'Risco desconhecido',
  none: 'Sem risco aparente',
  low: 'Risco baixo',
  moderate: 'Risco moderado',
  high: 'Risco alto',
  extreme: 'Risco extremo',
};

export function formatEstimatedTime(minutes: number | undefined): string | null {
  if (minutes === undefined || !Number.isFinite(minutes) || minutes <= 0) return null;
  if (minutes < 60) return `~${Math.round(minutes)} min`;
  const h = Math.floor(minutes / 60);
  const m = Math.round(minutes % 60);
  return m === 0 ? `~${h} h` : `~${h} h ${m} min`;
}
