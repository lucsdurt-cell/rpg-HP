/**
 * Etapa 8 §108–§112: avanço longo (um ano, um século) orientado a acontecimentos. Mede tempo real
 * desta máquina e o tamanho do estado; os números são registrados em docs/TESTS.md a partir desta saída.
 */
import { describe, expect, it } from 'vitest';
import { historyStateSchema } from '@/services/validation/historySchemas';
import { runTo, setup } from './historyHelpers';

describe('desempenho da linha temporal', () => {
  it('um ano e um século de história, sem perder nada e dentro dos limites', () => {
    const s0 = setup();
    const t0 = performance.now();
    const year = runTo(s0, 1992, 9, 1);
    const t1 = performance.now();
    const century = runTo(s0, 2091, 9, 1);
    const t2 = performance.now();
    // Século em passos anuais (como várias sessões de jogo): mesmo resultado que de uma vez.
    let steps = s0;
    const t3 = performance.now();
    for (let y = 1992; y <= 2091; y++) steps = runTo(steps, y, 9, 1);
    const t4 = performance.now();
    const bytes = JSON.stringify(century.h).length;
    console.warn(`[etapa8] 1 ano: ${(t1 - t0).toFixed(1)} ms; 1 século: ${(t2 - t1).toFixed(1)} ms; século em 100 passos: ${(t4 - t3).toFixed(1)} ms; registros ${century.h.records.length}; notícias ${century.h.news.length}; estado ${(bytes / 1024).toFixed(1)} KiB`);
    expect(year.h.backlog).toBe(false);
    expect(century.h.backlog).toBe(false);
    expect(historyStateSchema.safeParse(century.h).success).toBe(true);
    expect(century.h.events['hist.quidditch-world-cup']!.occurrences).toBe(24);
    expect(steps.h.records.length).toBe(century.h.records.length);
    expect(bytes).toBeLessThan(1_000_000);
    expect(t2 - t1).toBeLessThan(5000);
  });
});
