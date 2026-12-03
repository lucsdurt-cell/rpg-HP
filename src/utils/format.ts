import type { GameDate, HouseId } from '@/types/domain';
import type { MoneyView } from '@/types/view';

const MONTHS = [
  'janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho',
  'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro',
];

export const EMPTY_VALUE = '—';

export function formatGameDate(date: GameDate | null | undefined): string {
  if (!date) return EMPTY_VALUE;
  const month = MONTHS[date.month - 1];
  if (!month) return EMPTY_VALUE;
  return `${date.day} de ${month} de ${date.year}`;
}

export function formatGameDateShort(date: GameDate | null | undefined): string {
  if (!date) return EMPTY_VALUE;
  const dd = String(date.day).padStart(2, '0');
  const mm = String(date.month).padStart(2, '0');
  return `${dd}/${mm}/${date.year}`;
}

export function formatMoney(money: MoneyView | null | undefined): string {
  if (!money) return EMPTY_VALUE;
  return `${money.galleons} G · ${money.sickles} S · ${money.knuts} N`;
}

export const HOUSE_LABEL: Record<HouseId, string> = {
  gryffindor: 'Grifinória',
  slytherin: 'Sonserina',
  ravenclaw: 'Corvinal',
  hufflepuff: 'Lufa-Lufa',
};

export function formatHouse(house: HouseId | null | undefined): string {
  return house ? HOUSE_LABEL[house] : EMPTY_VALUE;
}

export function initialsOf(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return '?';
  const first = parts[0]?.[0] ?? '';
  const last = parts.length > 1 ? (parts[parts.length - 1]?.[0] ?? '') : '';
  return (first + last).toUpperCase();
}

/** Percentual limitado a [0, 100]. Puro e seguro contra divisão por zero. */
export function percent(value: number, max: number): number {
  if (!Number.isFinite(value) || !Number.isFinite(max) || max <= 0) return 0;
  return Math.min(100, Math.max(0, (value / max) * 100));
}
