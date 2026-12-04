/**
 * Avanços longos com a escola (etapa 10, §204). Puro.
 *
 * Um avanço que atravessa marcos do ano letivo (início em 1º de setembro, provas em junho, fim do
 * ano) é dividido nesses marcos: entre um trecho e outro a escola sincroniza (matrícula do ano novo,
 * rotinas de aula atualizadas, provas na agenda). Assim um avanço de anos não exige microgerenciamento
 * e ainda assim cada ano tem aulas, provas e boletim reais.
 */
import { dateOf, minuteOfDate } from '@/engine/time/calendar';

/** Marcos escolares entre `from` (exclusivo) e `to` (inclusivo), terminando em `to`. */
export function schoolMilestones(from: number, to: number): number[] {
  if (to <= from) return [];
  const out: number[] = [];
  const y0 = dateOf(from).year - 1;
  const y1 = dateOf(to).year + 1;
  for (let y = y0; y <= y1; y++) {
    for (const m of [minuteOfDate({ year: y, month: 5, day: 1 }, 6), minuteOfDate({ year: y, month: 6, day: 30 }, 13), minuteOfDate({ year: y, month: 7, day: 25 }, 9), minuteOfDate({ year: y, month: 9, day: 1 }, 6)]) {
      if (m > from && m < to) out.push(m);
    }
  }
  out.sort((a, b) => a - b);
  out.push(to);
  return out;
}
