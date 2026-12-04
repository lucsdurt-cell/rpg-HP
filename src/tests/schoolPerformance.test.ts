/**
 * Etapa 10 — desempenho da vida escolar (medição sintética em Node/Vitest; os números reais de
 * referência estão em docs/TESTS.md). Limites folgados: o teste protege contra regressões grandes,
 * não declara desempenho de navegador.
 */
import { describe, expect, it } from 'vitest';
import { timetableFor } from '@/engine/school/timetable';
import { schoolView } from '@/engine/school/view';
import { advanceTo, at, nicoAtSchool } from './schoolHelpers';

describe('Etapa 10 — desempenho', () => {
  it('grade horária em cache, abertura da escola e uma semana de aulas são rápidas', () => {
    let t = performance.now();
    timetableFor(1994);
    expect(performance.now() - t).toBeLessThan(500);
    t = performance.now();
    timetableFor(1994);
    expect(performance.now() - t).toBeLessThan(5);
    t = performance.now();
    let c = nicoAtSchool();
    c = advanceTo(c, at(1991, 9, 8, 8));
    expect(performance.now() - t).toBeLessThan(5_000);
    t = performance.now();
    expect(schoolView(c)?.subjects.length).toBe(8);
    expect(performance.now() - t).toBeLessThan(500);
  });

  it('sete anos letivos completos (com provas, boletins e formatura) em tempo e tamanho limitados', () => {
    const t = performance.now();
    const c = advanceTo(nicoAtSchool(), at(1998, 7, 30, 12));
    expect(performance.now() - t).toBeLessThan(60_000);
    const s = c.state.school!;
    expect(s.student.status).toBe('graduated');
    expect(s.years.filter((y) => !y.preCampaign && y.status === 'completed').length).toBe(7);
    expect(s.years.every((y) => y.year > 5 || y.assessments.length > 0)).toBe(true);
    expect(JSON.stringify(s).length).toBeLessThan(400_000);
  }, 120_000);
});
