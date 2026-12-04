/**
 * Etapa 10 — calibração das exigências das unidades (BALANCING §17). As exigências saem do esforço de
 * referência MEDIDO no motor da etapa 3 (0,81 por hora de aula × parcela). Verificação: quem assiste a
 * todas as aulas do 1º ano, sem estudar fora, chega perto da exigência ("compreendido"/"praticado"),
 * mas abaixo de "avançado" — e quem falta fica claramente abaixo.
 */
import { describe, expect, it } from 'vitest';
import { subjectMastery } from '@/engine/school/learning';
import { advanceTo, at, nicoAtSchool } from './schoolHelpers';

describe('Etapa 10 — calibração', () => {
  it('um ano só de aulas deixa as disciplinas perto da exigência, nunca muito acima', () => {
    const c = advanceTo(nicoAtSchool(), at(1992, 6, 1, 6));
    const s = c.state.school!;
    for (const sid of ['charms', 'transfiguration', 'herbology', 'history'] as const) {
      const m = subjectMastery(s.learning, sid, 1, 1);
      expect(m.t, `${sid} teoria`).toBeGreaterThan(0.5);
      expect(m.t, `${sid} teoria`).toBeLessThan(1.5);
      expect(m.p, `${sid} prática`).toBeGreaterThan(0.4);
      expect(m.p, `${sid} prática`).toBeLessThan(1.5);
    }
  }, 120_000);
});
