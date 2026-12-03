/** Moeda bruxa: 1 galeão = 17 sicles; 1 sicle = 29 nuques (493 nuques por galeão). */
export const KNUTS_PER_SICKLE = 29;
export const KNUTS_PER_GALLEON = 493;

export function splitKnuts(total: number) {
  const galleons = Math.floor(total / KNUTS_PER_GALLEON);
  const rest = total - galleons * KNUTS_PER_GALLEON;
  const sickles = Math.floor(rest / KNUTS_PER_SICKLE);
  return { galleons, sickles, knuts: rest - sickles * KNUTS_PER_SICKLE };
}

export function knutsToMoneyText(total: number): string {
  const m = splitKnuts(total);
  return `${m.galleons.toLocaleString('pt-BR')} galeões, ${m.sickles} sicles e ${m.knuts} nuques`;
}
