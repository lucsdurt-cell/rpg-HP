/**
 * Desempenho da vida social (§185, §187, §190). Testes SINTÉTICOS em Node (jsdom/Vitest), não em
 * navegador: os números servem de referência relativa e ficam registrados em `docs/TESTS.md` só
 * quando medidos de verdade. Limites largos para não falhar por variação da máquina.
 */
import { describe, expect, it } from 'vitest';
import { advance, at, nicoSorted } from './socialHelpers';
import { historyCtx } from '@/engine/history/context';
import { protagonistContext } from '@/engine/npc/context';
import { syncSocial, syntheticPopulation } from '@/engine/npc/simulate';
import { decide } from '@/engine/npc/decision';
import { effectiveTraits } from '@/engine/npc/personality';
import { identityOf } from '@/engine/npc/registry';
import type { SocialState } from '@/services/validation/socialSchemas';

const results: string[] = [];
const log = (s: string) => results.push(s);

function population(n: number) {
  const c = nicoSorted();
  const s: SocialState = structuredClone(c.state.social!);
  syntheticPopulation(s, n, c.state.time.clock.now, 'SYN');
  return { c, s };
}

function run(c: ReturnType<typeof nicoSorted>, s: SocialState, days: number) {
  const hc = historyCtx(c);
  const t = performance.now();
  const r = syncSocial(s, { now: c.state.time.clock.now + days * 1440, seed: c.seed, self: protagonistContext(c), history: c.state.history ?? null, historySelf: hc.self, startAt: hc.startAt });
  return { ms: performance.now() - t, r };
}

describe('População sintética (§185)', () => {
  for (const n of [100, 1000, 10_000]) {
    it(`${n} NPCs: níveis adaptativos e processamento incremental`, () => {
      const { c, s } = population(n);
      const week = run(c, s, 7);
      const levels: Record<string, number> = {};
      for (const x of Object.values(week.r.state.npcs)) levels[x.level] = (levels[x.level] ?? 0) + 1;
      const bytes = JSON.stringify(week.r.state).length;
      log(`${n} NPCs sintéticos: 7 dias em ${week.ms.toFixed(0)} ms; níveis ${JSON.stringify(levels)}; ${week.r.state.edges.length} relações; ${(bytes / 1024).toFixed(0)} KB`);
      // Nunca todos detalhados.
      expect(levels.detailed ?? 0).toBeLessThanOrEqual(40);
      expect(week.r.state.evaluatedUntil).toBeGreaterThan(s.evaluatedUntil);
      if (n <= 1000) {
        const month = run(c, week.r.state, 35);
        log(`${n} NPCs sintéticos: +28 dias em ${month.ms.toFixed(0)} ms`);
      }
    }, 300_000);
  }
});

describe('Tempos do motor (§190)', () => {
  it('avaliação de decisões, atualização social e avanço anual da campanha', () => {
    const c = advance(nicoSorted(), at(1991, 9, 8));
    const s = c.state.social!;
    const inst = s.npcs['char.hermione-granger']!;
    const ident = identityOf(inst.id, inst)!;
    const traits = effectiveTraits(ident, inst, c.state.time.clock.now);
    const t0 = performance.now();
    let made = 0;
    for (let i = 0; i < 1000; i++) {
      const r = decide(ident, inst, traits, { now: c.state.time.clock.now, slotKey: `bench:${i}`, age: 12, atSchool: true, exams: false, placeAffinity: {}, mood: 0, seed: 'BENCH' });
      if (r) made++;
    }
    const decideMs = performance.now() - t0;
    log(`decide (1000 chamadas, Hermione): ${decideMs.toFixed(1)} ms`);
    expect(made).toBe(1000);
    const t1 = performance.now();
    const y = advance(c, at(1992, 9, 1));
    const yearMs = performance.now() - t1;
    const bytes = JSON.stringify(y.state.social).length;
    log(`campanha de Nico, 1 ano (sincronização semanal com história): ${yearMs.toFixed(0)} ms; estado social ${(bytes / 1024).toFixed(0)} KB`);
    expect(yearMs).toBeLessThan(60_000);
  }, 120_000);

  it('dez anos seguidos: armazenamento estável (listas com teto) e motor sem erro (§187)', () => {
    let c = nicoSorted();
    const sizes: number[] = [];
    const t = performance.now();
    for (let y = 1992; y <= 2001; y++) {
      c = advance(c, at(y, 9, 1));
      sizes.push(JSON.stringify(c.state.social).length);
    }
    const ms = performance.now() - t;
    log(`10 anos (1991→2001): ${ms.toFixed(0)} ms; tamanho por ano (KB): ${sizes.map((b) => (b / 1024).toFixed(0)).join(', ')}`);
    // Crescimento limitado: o último ano não pode ser muito maior que a média dos anos anteriores.
    const avg = sizes.slice(0, -1).reduce((a, b) => a + b, 0) / (sizes.length - 1);
    expect(sizes.at(-1)!).toBeLessThan(avg * 3);
    expect(c.state.social!.evaluatedUntil).toBeGreaterThanOrEqual(at(2001, 9, 1) - 1440);
  }, 600_000);

  it('registra as medições', async () => {
    // Gravação opcional das medições (só em Node; fora dos tipos do app de propósito).
    const env = (globalThis as { process?: { env?: Record<string, string | undefined> } }).process?.env;
    const out = env?.SOCIAL_PERF_OUT;
    if (out) {
      const fs = (await import(/* @vite-ignore */ ['node', 'fs'].join(':'))) as { writeFileSync: (p: string, d: string) => void };
      fs.writeFileSync(out, results.join('\n'));
    }
    expect(results.length).toBeGreaterThan(0);
  });
});
