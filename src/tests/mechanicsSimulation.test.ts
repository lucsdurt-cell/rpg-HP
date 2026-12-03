/**
 * §66 (simulações longas, até cem anos), §42–45 (individual × agrupado, perfis, trajetória de
 * referência) e §70 (longevidade). Tempos reais: rode com `BENCH=1 npx vitest run
 * src/tests/mechanicsSimulation.test.ts` para imprimi-los (registrados em docs/TESTS.md).
 */
import { describe, expect, it } from 'vitest';
import { ATTRIBUTE_IDS } from '@/types/creationEnums';
import { findProfile } from '@/data/rules/profiles';
import { AttributeRules } from '@/data/rules/mechanicsRules';
import { energyCurrent } from '@/engine/mechanics/vitals';
import { attributeCeiling } from '@/engine/mechanics/character';
import { fromUnits } from '@/engine/mechanics/curve';
import { progressCharacter, relativeDifference, simulateProfile, type SimulationResult } from '@/engine/mechanics/simulation';
import { runLabSimulation } from '@/engine/mechanics/lab';
import { fixture } from './mechanicsHelpers';

const BENCH = (globalThis as { process?: { env?: Record<string, string | undefined> } }).process?.env?.BENCH === '1';
const log = (...a: unknown[]) => {
  if (BENCH) console.warn('[bench]', ...a);
};

function sim(profileId: string, years: number, mode: 'individual' | 'batched' = 'batched', spec = {}): { r: SimulationResult; ms: number } {
  const profile = findProfile(profileId);
  if (!profile) throw new Error(profileId);
  const t0 = performance.now();
  const r = simulateProfile(fixture({ seed: 'SIM', ...spec }), profile, { years, mode });
  const ms = performance.now() - t0;
  log(profileId, `${years}a`, mode, `total=${r.samples.at(-1)?.total}`, `ms=${ms.toFixed(0)}`, `semanasRep=${r.representativeWeeks}`, `puladas=${r.skippedSessions}`);
  return { r, ms };
}

const totalAt = (r: SimulationResult, year: number) => r.samples.find((s) => Math.round(s.years) === year)?.total ?? NaN;

function assertSane(r: SimulationResult) {
  const c = r.character;
  for (const a of ATTRIBUTE_IDS) {
    const v = fromUnits(c.mechanics.attributes[a].units);
    expect(Number.isFinite(v)).toBe(true);
    expect(v).toBeGreaterThanOrEqual(1);
    expect(v).toBeLessThanOrEqual(AttributeRules.techMax);
    const ceil = attributeCeiling(c, a);
    if (ceil !== null) expect(v).toBeLessThanOrEqual(ceil + 1e-9);
  }
  expect(energyCurrent(c.mechanics)).toBeGreaterThanOrEqual(0);
  for (const f of Object.values(c.mechanics.vitals.fatigue)) expect(f).toBeGreaterThanOrEqual(0);
  expect(JSON.stringify(r.samples)).not.toMatch(/NaN|Infinity|null/);
  // Sem crescimento exponencial: o ganho por década não cresce depois da formação (ano 10+).
  const decades = [10, 20, 30, 40, 50, 60, 70, 80, 90, 100].map((y) => totalAt(r, y)).filter((v) => Number.isFinite(v));
  for (let i = 2; i < decades.length; i++) {
    const g1 = (decades[i - 1] ?? 0) - (decades[i - 2] ?? 0);
    const g2 = (decades[i] ?? 0) - (decades[i - 1] ?? 0);
    expect(g2).toBeLessThanOrEqual(g1 * 1.05 + 1);
  }
}

describe('§45 Trajetória de referência (perfil excepcional, modo agrupado)', () => {
  it('fica próxima de 12 → 776 → … → 3434 (7 anos) → ~6200 (18) → ~8850 (38) → >10000 (vida)', () => {
    const { r } = sim('exceptional', 60);
    expect(totalAt(r, 0)).toBe(12);
    const within = (year: number, ref: number, tol: number) => {
      const v = totalAt(r, year);
      expect(Math.abs(v - ref) / ref, `ano ${year}: ${v} vs ${ref}`).toBeLessThanOrEqual(tol);
    };
    within(1, 776, 0.25);
    within(2, 1157, 0.2);
    within(3, 1530, 0.25);
    within(4, 2005, 0.2);
    within(5, 2531, 0.2);
    within(6, 2945, 0.15);
    within(7, 3434, 0.12);
    within(18, 6200, 0.12);
    within(38, 8850, 0.12);
    // Ano a ano, sempre crescente, mas com incrementos decrescentes após a formação.
    for (let y = 1; y <= 60; y++) expect(totalAt(r, y)).toBeGreaterThan(totalAt(r, y - 1));
    assertSane(r);
  });
});

describe('§66 Simulações longas por perfil', () => {
  it('comum: progride devagar e permanece realista', () => {
    const { r } = sim('common', 40);
    expect(totalAt(r, 18)).toBeGreaterThan(600);
    expect(totalAt(r, 18)).toBeLessThan(2400);
    assertSane(r);
  });

  it('excepcional / ilimitado / multidisciplinar: 100 anos sem overflow e acima de 10 000', () => {
    const { r, ms } = sim('exceptional', 100);
    const last = r.samples.at(-1)?.total ?? 0;
    expect(last).toBeGreaterThan(10_000);
    expect(last).toBeLessThan(35_000);
    // Multidisciplinar: nenhum atributo treinável ficou para trás.
    for (const a of ATTRIBUTE_IDS) if (a !== 'luck') expect(fromUnits(r.character.mechanics.attributes[a].units)).toBeGreaterThan(150);
    expect(ms).toBeLessThan(5000);
    assertSane(r);
  });

  it('especializado (pesquisador × duelista): perfis diferentes desenvolvem atributos diferentes', () => {
    const res = sim('researcher', 30).r.character.mechanics.attributes;
    const duel = sim('duelist', 30).r.character.mechanics.attributes;
    expect(res.intelligence.units).toBeGreaterThan(duel.intelligence.units);
    expect(duel.agility.units).toBeGreaterThan(res.agility.units);
  });

  it('limite baixo: nunca ultrapassa o teto e desacelera perto dele', () => {
    const { r } = sim('exceptional', 40, 'batched', { potential: { tier: 'limited', customCeiling: null } });
    for (const a of ATTRIBUTE_IDS) expect(fromUnits(r.character.mechanics.attributes[a].units)).toBeLessThanOrEqual(a === 'luck' ? 100 : 250);
    expect(r.samples.at(-1)?.total ?? 0).toBeLessThanOrEqual(11 * 250 + 100);
    assertSane(r);
  });

  it('treino insuficiente evolui muito pouco; excesso de treino rende menos que treino sustentável', () => {
    const insuf = sim('insufficient', 20).r;
    expect(insuf.samples.at(-1)?.total ?? 0).toBeLessThan(600);
    const sus = sim('sustainable', 7).r.samples.at(-1)?.total ?? 0;
    const over = sim('overtraining', 7).r.samples.at(-1)?.total ?? 0;
    expect(sus).toBeGreaterThan(over);
  });

  it('casual e dedicado ficam entre insuficiente e excepcional', () => {
    const casual = sim('casual', 20).r.samples.at(-1)?.total ?? 0;
    const dedicated = sim('dedicated', 20).r.samples.at(-1)?.total ?? 0;
    const exceptional = sim('exceptional', 20).r.samples.at(-1)?.total ?? 0;
    expect(casual).toBeLessThan(dedicated);
    expect(dedicated).toBeLessThan(exceptional);
  });
});

describe('§42–43 Processamento individual × agrupado', () => {
  it.each([['exceptional', 10], ['common', 10], ['duelist', 10]] as const)('%s, %i anos: diferença ≤ 1%%', (profileId, years) => {
    const ind = sim(profileId, years, 'individual');
    const bat = sim(profileId, years, 'batched');
    const diff = relativeDifference(bat.r, ind.r);
    log(profileId, 'diferença', `${(diff * 100).toFixed(3)}%`, 'aceleração', `${(ind.ms / Math.max(1, bat.ms)).toFixed(1)}×`);
    expect(diff).toBeLessThanOrEqual(0.01);
    expect(bat.r.representativeWeeks).toBeLessThan(ind.r.representativeWeeks);
  }, 60_000);

  it('NPCs: três níveis de resolução usam o mesmo motor e concordam', () => {
    const profile = findProfile('dedicated');
    if (!profile) throw new Error('perfil');
    const c = fixture({ seed: 'NPC' });
    const det = progressCharacter(c, profile, 5, 'detailed');
    const mid = progressCharacter(c, profile, 5, 'intermediate');
    const agg = progressCharacter(c, profile, 5, 'aggregate');
    expect(relativeDifference(mid, det)).toBeLessThanOrEqual(0.01);
    expect(relativeDifference(agg, det)).toBeLessThanOrEqual(0.05);
    expect(agg.representativeWeeks).toBeLessThanOrEqual(mid.representativeWeeks);
  }, 60_000);
});

describe('§70 Longevidade (cem anos, potencial ilimitado)', () => {
  it('continua evoluindo, sem exponencial, dentro dos limites técnicos, reproduzível e com histórico limitado', () => {
    const a = sim('exceptional', 100).r;
    const b = sim('exceptional', 100).r;
    expect(a.samples).toEqual(b.samples); // reproduzível (mesma semente)
    const t90 = totalAt(a, 90);
    const t100 = totalAt(a, 100);
    expect(t100).toBeGreaterThan(t90); // ainda pode evoluir
    expect(t100 - t90).toBeLessThan(totalAt(a, 10) - totalAt(a, 0)); // muito mais lento que a formação
    const m = a.character.mechanics;
    expect(m.history.snapshots.length).toBeLessThanOrEqual(120);
    expect(m.events.length).toBeLessThanOrEqual(150);
    expect(m.processedOperations.length).toBeLessThanOrEqual(200);
    expect(Object.keys(m.familiarity).length).toBeLessThanOrEqual(64);
    expect(JSON.stringify(m).length).toBeLessThan(200_000);
    assertSane(a);
  });

  it('cem anos sessão a sessão concordam com o modo agrupado (≤ 1%)', () => {
    const ind = sim('exceptional', 100, 'individual');
    const bat = sim('exceptional', 100, 'batched');
    const diff = relativeDifference(bat.r, ind.r);
    log('100 anos', `individual=${ind.ms.toFixed(0)}ms`, `agrupado=${bat.ms.toFixed(0)}ms`, `diferença=${(diff * 100).toFixed(3)}%`);
    expect(diff).toBeLessThanOrEqual(0.01);
  }, 120_000);

  it('laboratório resume a simulação sem tocar em campanhas', () => {
    const before = JSON.stringify(localStorage);
    const s = runLabSimulation({ fixtureId: 'fx-beginner', profileId: 'exceptional', years: 20, mode: 'batched' });
    expect(s.yearly).toHaveLength(21);
    expect(s.finalTotal).toBeGreaterThan(5000);
    expect(JSON.stringify(localStorage)).toBe(before);
    expect(() => runLabSimulation({ fixtureId: 'fx-beginner', profileId: 'exceptional', years: 1000, mode: 'batched' })).toThrow();
  });
});
