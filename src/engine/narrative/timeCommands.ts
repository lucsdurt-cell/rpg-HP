/**
 * Comandos naturais de tempo (etapa 7.2 §17–§19). Puro.
 *
 * Traduz pedidos como "pule para a próxima semana", "avance até as férias", "avance até o final do
 * semestre mantendo minhas rotinas" ou "avance cinco anos" num pedido ao MOTOR TEMPORAL (etapa 4).
 * Nada aqui muda o relógio: o avanço real (rotinas, interrupções, decisões obrigatórias, relatório) é
 * feito por `advanceTime`. O calendário escolar vem de `engine/time/academic` (datas estimadas lá).
 */
import { normalizeText } from '@/engine/memory/normalize';
import { hogwartsCalendar } from '@/engine/time/academic';
import { dayIndexOf, dayNumber, fromWorldMinute, minuteOfDay, weekdayOf, type WorldDate } from '@/engine/time/calendar';
import type { TimeAdvanceRequest } from '@/services/validation/timeSchemas';

export type NaturalAdvance = Omit<TimeAdvanceRequest, 'operationId'> & { label: string };

const DAY = 1440;
const at = (d: WorldDate, minute: number) => dayNumber(d) * DAY + minute;
const NUMBER_WORDS: Record<string, number> = { um: 1, uma: 1, dois: 2, duas: 2, tres: 3, quatro: 4, cinco: 5, seis: 6, sete: 7, oito: 8, nove: 9, dez: 10, onze: 11, doze: 12, quinze: 15, vinte: 20, trinta: 30 };
const UNIT: [RegExp, 'minute' | 'hour' | 'day' | 'week' | 'month' | 'year' | 'decade'][] = [
  [/^minutos?$/, 'minute'], [/^horas?$/, 'hour'], [/^dias?$/, 'day'], [/^semanas?$/, 'week'], [/^(mes|meses)$/, 'month'], [/^anos?$/, 'year'], [/^decadas?$/, 'decade'],
];

/** Próximo instante ≥ agora entre os períodos do calendário escolar que satisfazem `pick`. */
function nextAcademic(now: number, pick: (id: string, kind: string) => boolean, edge: 'start' | 'end'): { at: number; label: string } | null {
  const year = fromWorldMinute(now).year;
  for (const y of [year - 1, year, year + 1]) {
    for (const p of hogwartsCalendar(y).periods) {
      const id = p.id.replace(/-\d+$/, '');
      if (!pick(id, p.kind)) continue;
      const when = edge === 'start' ? at(p.start, 8 * 60) : at(p.end, 18 * 60);
      if (when > now + 60) return { at: when, label: p.label };
    }
  }
  return null;
}

/** Interpreta um pedido de avanço. `null` = não é um pedido de tempo reconhecido. */
export function naturalAdvance(text: string, now: number): NaturalAdvance | null {
  const n = normalizeText(text);
  const keepRoutines = !/\bsem (as |minhas )?rotinas\b/.test(n);
  const base = { policy: 'balanced' as const, stopOn: [], keepRoutines, report: 'summary' as const };
  const until = (t: number, label: string): NaturalAdvance | null => (t > now ? { ...base, target: { kind: 'until', at: t }, label } : null);

  if (/\bamanha\b/.test(n)) return { ...base, target: { kind: 'tomorrow' }, label: 'até amanhã' };
  if (/restante do dia|resto do dia/.test(n)) return { ...base, target: { kind: 'next-period' }, label: 'até o próximo período do dia' };
  if (/proxima semana|semana que vem/.test(n)) {
    const wd = weekdayOf(now);
    const days = ((8 - wd) % 7) || 7;
    return until((dayIndexOf(now) + days) * DAY + 7 * 60, 'até a próxima semana (segunda-feira de manhã)');
  }
  if (/fim de semana|final de semana|sabado/.test(n)) {
    const wd = weekdayOf(now);
    const days = wd === 6 ? 7 : (6 - wd + 7) % 7 || 7;
    return until((dayIndexOf(now) + days) * DAY + 8 * 60, 'até o fim de semana (sábado de manhã)');
  }
  if (/ferias/.test(n)) {
    const which = /natal/.test(n) ? 'christmas' : /pascoa/.test(n) ? 'easter' : /verao/.test(n) ? 'summer' : null;
    const r = nextAcademic(now, (id, kind) => (which ? id === which : kind === 'holiday'), 'start');
    return r ? until(r.at, `até o início das ${r.label.toLowerCase()} (data estimada)`) : null;
  }
  if (/(fim|final|termino) do (semestre|periodo|trimestre)/.test(n)) {
    const r = nextAcademic(now, (_, kind) => kind === 'term', 'end');
    return r ? until(r.at, `até o fim do ${r.label.toLowerCase()} (data estimada)`) : null;
  }
  if (/(fim|final|encerramento) do ano letivo|(fim|final) do ano escolar/.test(n)) {
    const r = nextAcademic(now, (id) => id === 'end', 'end');
    return r ? until(r.at, 'até o encerramento do ano letivo (data do jogo)') : null;
  }
  if (/inicio do ano letivo|proximo ano letivo|1o? de setembro|primeiro de setembro/.test(n)) {
    const r = nextAcademic(now, (id) => id === 'start', 'start');
    return r ? until(r.at, 'até o início do próximo ano letivo') : null;
  }
  if (/proxima refeicao|hora do (almoco|jantar|cafe)/.test(n)) {
    const m = minuteOfDay(now);
    const meals = [7 * 60, 12 * 60, 18 * 60 + 30];
    const next = meals.find((x) => x > m + 10);
    return until(next !== undefined ? dayIndexOf(now) * DAY + next : (dayIndexOf(now) + 1) * DAY + meals[0]!, 'até a próxima refeição');
  }
  if (/proxima aula/.test(n)) {
    const m = minuteOfDay(now);
    for (let k = 0; k < 8; k++) {
      const day = dayIndexOf(now) + k;
      const wd = weekdayOf(day * DAY);
      if (wd === 0 || wd === 6) continue;
      const slot = [9 * 60, 13 * 60 + 45].find((x) => k > 0 || x > m + 5);
      if (slot !== undefined) return until(day * DAY + slot, 'até a próxima aula');
    }
    return null;
  }
  const words = Object.keys(NUMBER_WORDS).join('|');
  const mm = new RegExp(`\\b(\\d{1,4}|${words})\\s+(minutos?|horas?|dias?|semanas?|mes|meses|anos?|decadas?)\\b`).exec(n);
  if (mm) {
    const amount = /^\d/.test(mm[1] as string) ? Number(mm[1]) : (NUMBER_WORDS[mm[1] as string] ?? 1);
    const unit = UNIT.find(([re]) => re.test(mm[2] as string))?.[1] ?? 'day';
    return { ...base, target: { kind: 'duration', amount: Math.max(1, Math.min(1000, amount)), unit }, label: `${amount} ${mm[2]}` };
  }
  return null;
}
