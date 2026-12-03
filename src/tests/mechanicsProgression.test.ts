/** §63 (progressão) e §64 (energia e fadiga). */
import { describe, expect, it } from 'vitest';
import { attributeView, consolidatedTotal } from '@/engine/mechanics/attributes';
import { executeCommand } from '@/engine/mechanics/commands';
import { applyEffort, cumulativeEffort, difficultyAt, fromUnits, gainUnits, inverseCumulative, toUnits } from '@/engine/mechanics/curve';
import { STRUCTURED_METHOD_EXAMPLE } from '@/engine/mechanics/methods';
import { adequacyFactor, validateDistribution } from '@/engine/mechanics/training';
import type { EngineCharacter } from '@/engine/mechanics/character';
import { energyAvailable, energyCurrent, energyMax, energyReserved, energyState, healthMax } from '@/engine/mechanics/vitals';
import { CTX, fixture, op, preview, run, sleep, totalEffort, train, uniform } from './mechanicsHelpers';

const withMethod = (c: EngineCharacter): EngineCharacter => ({ ...c, mechanics: { ...c.mechanics, methods: [STRUCTURED_METHOD_EXAMPLE] } });
const factor = (b: ReturnType<typeof preview>, id: string) => b.factors.find((f) => f.id === id)?.value ?? NaN;

describe('§63 Curva e retornos decrescentes', () => {
  it('D(A)=1+(A/K)^P com K=100, P=1,35; integral exata e inversa', () => {
    expect(difficultyAt(0)).toBe(1);
    expect(difficultyAt(100)).toBeCloseTo(2, 10);
    expect(difficultyAt(1000)).toBeCloseTo(1 + Math.pow(10, 1.35), 8);
    for (const a of [1, 12.5, 100, 777, 5000]) expect(inverseCumulative(cumulativeEffort(a))).toBeCloseTo(a, 6);
  });

  it('o mesmo esforço produz ganhos menores em atributos maiores (nunca crescentes)', () => {
    let prev = Infinity;
    for (const a of [1, 10, 50, 100, 200, 500, 1000, 5000]) {
      const gain = applyEffort(a, 10, null) - a;
      expect(gain).toBeGreaterThan(0);
      expect(gain).toBeLessThan(prev);
      prev = gain;
    }
  });

  it('esforço é aditivo (dividir a sessão não muda o resultado) e ganhos nunca arredondam para cima', () => {
    const once = applyEffort(40, 6, null);
    const split = applyEffort(applyEffort(applyEffort(40, 2, null), 2, null), 2, null);
    expect(split).toBeCloseTo(once, 9);
    const u = toUnits(40);
    const g = gainUnits(u, 6, null);
    expect(fromUnits(u + g)).toBeLessThanOrEqual(once + 1e-12);
  });

  it('ganho fracionário: esforço pequeno gera fração sem ponto inteiro', () => {
    const { c } = train(fixture({ current: uniform(80) }), { hours: 1 });
    const v = attributeView(c, 'intelligence');
    expect(v.whole).toBe(80);
    expect(v.units).toBeGreaterThan(toUnits(80));
  });

  it('adequação: fácil < adequado; excessivamente difícil é penalizado', () => {
    expect(adequacyFactor(10, 100)).toBeLessThan(0.3);
    expect(adequacyFactor(100, 100)).toBeCloseTo(1, 1);
    expect(adequacyFactor(400, 100)).toBeLessThan(0.1);
    const c = fixture({ current: uniform(100) });
    const easy = totalEffort(preview(c, { difficulty: 20 }));
    const ok = totalEffort(preview(c, { difficulty: 100 }));
    const hard = preview(c, { difficulty: 400 });
    expect(ok).toBeGreaterThan(easy);
    expect(ok).toBeGreaterThan(totalEffort(hard));
    expect(hard.failureChance).toBeGreaterThan(0);
  });

  it('distribuição de esforço: soma 100%, sem sorte nem negativos', () => {
    expect(validateDistribution({ intelligence: 0.6, wisdom: 0.4 })).toBeNull();
    expect(validateDistribution({ intelligence: 0.6, wisdom: 0.5 })).not.toBeNull();
    expect(validateDistribution({ intelligence: 1.2, wisdom: -0.2 })).not.toBeNull();
    expect(validateDistribution({ intelligence: 0.9, luck: 0.1 })).not.toBeNull();
    const b = preview(fixture({ current: uniform(100) }), { activityId: 'theory-reading' });
    expect(b.lines.reduce((s, l) => s + l.weight, 0)).toBeCloseTo(1, 9);
    expect(b.lines.some((l) => l.attribute === 'luck')).toBe(false);
  });

  it('repetição sem ajuste reduz o rendimento; prática deliberada reduz menos', () => {
    let c = withMethod(fixture({ current: uniform(100) }));
    const first = factor(preview(c), 'repetition');
    for (let i = 0; i < 30; i++) {
      c = train(c, { hours: 4 }).c;
      c = sleep(c);
    }
    const later = factor(preview(c), 'repetition');
    expect(later).toBeLessThan(first);
    const deliberate = factor(preview(c, { methodId: 'method-structured' }), 'repetition');
    expect(deliberate).toBeGreaterThanOrEqual(later);
  });

  it('orientação, afinidade e talentos aumentam o rendimento de forma limitada', () => {
    const base = fixture({ current: uniform(100) });
    const none = factor(preview(base, { guidance: 'none' }), 'quality');
    const master = factor(preview(base, { guidance: 'master' }), 'quality');
    expect(master).toBeGreaterThan(none);

    const aff = fixture({ current: uniform(100), areaAffinities: { charms: 3 } });
    const pBase = factor(preview(base, { activityId: 'spell-practice' }), 'predisposition');
    const pAff = factor(preview(aff, { activityId: 'spell-practice' }), 'predisposition');
    expect(pAff).toBeGreaterThan(pBase);
    expect(pAff).toBeLessThanOrEqual(1.4);

    const tal = fixture({ current: uniform(100), talents: [{ definitionId: 'exceptional-reserve' }] });
    const latent = fixture({ current: uniform(100), talents: [{ definitionId: 'exceptional-reserve', manifestation: 'latent' }] });
    const reserveGain = (c: typeof base) => preview(c, { activityId: 'channeling' }).lines.find((l) => l.attribute === 'magicalReserve')?.effort ?? 0;
    expect(reserveGain(tal)).toBeGreaterThan(reserveGain(base));
    expect(reserveGain(latent)).toBeCloseTo(reserveGain(base), 9);
  });

  it('bônus combinados não criam crescimento exponencial (multiplicador total limitado)', () => {
    const c = withMethod(fixture({ current: uniform(100), generalAffinity: 5, areaAffinities: { charms: 5 }, talents: [{ definitionId: 'exceptional-memory' }] }));
    const b = preview(c, { activityId: 'spell-practice', intensity: 'intense', quality: 'excellent', guidance: 'master', resources: 'excellent', environment: 'favorable', methodId: 'method-structured' });
    expect(b.totalMultiplier).toBeLessThanOrEqual(2.6 + 1e-9);
  });

  it('consolidação: sono converte progresso pendente em progresso consolidado', () => {
    let c = fixture({ current: uniform(100) });
    c = train(c, { hours: 4, activityId: 'guided-study', guidance: 'teacher' }).c;
    const pendingBefore = c.mechanics.attributes.intelligence.pending;
    expect(pendingBefore).toBeGreaterThan(0);
    const before = c.mechanics.attributes.intelligence.units;
    c = sleep(c);
    expect(c.mechanics.attributes.intelligence.pending).toBeLessThan(pendingBefore);
    expect(c.mechanics.attributes.intelligence.units).toBeGreaterThan(before);
  });

  it('fadiga reduz o rendimento e impede treinar quando exausto', () => {
    let c = fixture({ current: uniform(100) });
    const fresh = factor(preview(c), 'condition');
    for (let i = 0; i < 3; i++) c = train(c, { hours: 6, intensity: 'intense', activityId: 'physical-training' }).c;
    const tired = factor(preview(c, { activityId: 'physical-training' }), 'condition');
    expect(tired).toBeLessThan(fresh);
    let refused = false;
    for (let i = 0; i < 12 && !refused; i++) {
      const r = executeCommand(c, { type: 'train', operationId: op(), activityId: 'physical-training', hours: 8, intensity: 'extreme', difficulty: 'adaptive', quality: 'adequate', guidance: 'none', resources: 'basic', environment: 'normal' }, CTX, 'test');
      if (r.ok) c = { ...c, mechanics: r.mechanics };
      else refused = r.code === 'exhausted' || r.code === 'health';
    }
    expect(refused).toBe(true);
  });

  it('limites: perto do teto o avanço desacelera e nunca o ultrapassa', () => {
    let c = fixture({ potential: { tier: 'limited', customCeiling: null }, current: uniform(249) });
    for (let i = 0; i < 20; i++) c = sleep(train(c, { hours: 6, activityId: 'theory-reading', guidance: 'teacher' }).c);
    expect(fromUnits(c.mechanics.attributes.intelligence.units)).toBeLessThanOrEqual(250);
    expect(attributeView(c, 'intelligence').ceiling).toBe(250);
  });

  it('potencial ilimitado continua evoluindo em níveis altos', () => {
    let c = fixture({ current: uniform(3000) });
    const before = c.mechanics.attributes.intelligence.units;
    for (let i = 0; i < 5; i++) c = sleep(train(c, { hours: 6, guidance: 'master', quality: 'good' }).c);
    expect(c.mechanics.attributes.intelligence.units).toBeGreaterThan(before);
  });
});

describe('§64 Energia e fadiga', () => {
  it('energia máxima = reserva efetiva × 1 (mínimo 1); saúde sublinear em constituição', () => {
    expect(energyMax(fixture())).toBe(1);
    expect(energyMax(fixture({ current: uniform(250) }))).toBe(250);
    const h100 = healthMax(fixture({ current: uniform(100) }));
    const h400 = healthMax(fixture({ current: uniform(400) }));
    expect(h100).toBeCloseTo(50 + 10 * Math.sqrt(100), 6);
    expect(h400 / h100).toBeLessThan(4);
  });

  it('consumo válido, consumo acima do disponível, reserva sustentada e liberação', () => {
    let c = fixture({ current: uniform(300) });
    const e0 = energyAvailable(c.mechanics);
    c = run(c, { type: 'perform-action', actionId: 'test-force', params: { intensity: 1, targets: 1, duration: 1, mastery: 0, adverse: false, equipment: 1 } });
    expect(energyAvailable(c.mechanics)).toBeLessThan(e0);

    const weak = fixture({ current: uniform(5) });
    const r = executeCommand(weak, { type: 'perform-action', operationId: op(), actionId: 'test-ward', params: { intensity: 3, targets: 3, duration: 3, mastery: 0, adverse: false, equipment: 1 } }, CTX, 'test');
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.code).toBe('insufficient-energy');
    expect(weak.mechanics.vitals.energyCenti).toBe(500); // nada consumido (máx. 5 PM)

    let sustained = fixture({ current: uniform(2000), seed: 'WARD' });
    for (let i = 0; i < 6 && energyReserved(sustained.mechanics) === 0; i++)
      sustained = run(sustained, { type: 'perform-action', actionId: 'test-ward', params: { intensity: 1, targets: 1, duration: 1, mastery: 1, adverse: false, equipment: 1 } });
    expect(energyReserved(sustained.mechanics)).toBeGreaterThan(0);
    expect(energyAvailable(sustained.mechanics)).toBeCloseTo(energyCurrent(sustained.mechanics) - energyReserved(sustained.mechanics), 6);
    const released = run(sustained, { type: 'release-sustained', effectId: 'sus:test-ward' });
    expect(energyReserved(released.mechanics)).toBe(0);
  });

  it('esgotamento, recuperação limitada ao máximo e ausência de negativos', () => {
    let c = fixture({ current: uniform(60) });
    for (let i = 0; i < 40; i++) {
      const r = executeCommand(c, { type: 'perform-action', operationId: op(), actionId: 'test-force', params: { intensity: 1, targets: 1, duration: 1, mastery: 0, adverse: false, equipment: 1 } }, CTX, 'test');
      if (!r.ok) break;
      c = { ...c, mechanics: r.mechanics };
    }
    expect(c.mechanics.vitals.energyCenti).toBeGreaterThanOrEqual(0);
    expect(['low', 'critical', 'exhausted']).toContain(energyState(c));
    for (let i = 0; i < 5; i++) c = sleep(c, 10);
    expect(energyCurrent(c.mechanics)).toBeLessThanOrEqual(energyMax(c));
    expect(energyCurrent(c.mechanics)).toBeCloseTo(energyMax(c), 1);
  });

  it('alteração da capacidade máxima ajusta a energia atual sem ultrapassar o novo máximo', () => {
    let c = fixture({ current: uniform(100) });
    c = run(c, { type: 'apply-modifier', modifier: { id: 'drain', sourceId: 'maldicao', kind: 'temporary', target: 'magicalReserve', operation: 'multiply', value: 0.5, stacking: 'none', label: 'Dreno', remainingHours: 10, condition: null, stackLimit: 1, priority: 0, authorizedOverride: false } });
    expect(energyMax(c)).toBe(50);
    expect(energyCurrent(c.mechanics)).toBeLessThanOrEqual(50);
  });

  it('fadiga física, mental e mágica acumulam conforme a atividade e se recuperam com descanso', () => {
    let c = fixture({ current: uniform(150) });
    c = train(c, { activityId: 'physical-training', hours: 3 }).c;
    expect(c.mechanics.vitals.fatigue.physical).toBeGreaterThan(c.mechanics.vitals.fatigue.magical);
    c = train(c, { activityId: 'theory-reading', hours: 3 }).c;
    expect(c.mechanics.vitals.fatigue.mental).toBeGreaterThan(0);
    c = train(c, { activityId: 'channeling', hours: 2 }).c;
    expect(c.mechanics.vitals.fatigue.magical).toBeGreaterThan(0);
    const before = { ...c.mechanics.vitals.fatigue };
    c = sleep(c);
    expect(c.mechanics.vitals.fatigue.physical).toBeLessThan(before.physical);
    expect(c.mechanics.vitals.fatigue.mental).toBeLessThan(before.mental);
    expect(c.mechanics.vitals.fatigue.magical).toBeLessThan(before.magical);
    for (const v of Object.values(c.mechanics.vitals.fatigue)) expect(v).toBeGreaterThanOrEqual(0);
  });

  it('sem recuperação pelo relógio real: o estado não muda sem operação autorizada', () => {
    const c = fixture({ current: uniform(100) });
    const tired = train(c, { activityId: 'channeling', hours: 4 }).c;
    const snapshot = JSON.stringify(tired.mechanics);
    const realNow = Date.now;
    Date.now = () => realNow() + 1000 * 3600 * 24 * 30;
    try {
      const q = executeCommand(tired, { type: 'query', topic: 'energy' }, CTX, 'test');
      expect(q.ok && q.changed).toBe(false);
      expect(JSON.stringify(tired.mechanics)).toBe(snapshot);
    } finally {
      Date.now = realNow;
    }
  });

  it('progresso total permanece finito e não negativo', () => {
    let c = fixture();
    for (let i = 0; i < 10; i++) c = sleep(train(c, { hours: 2 }).c);
    expect(Number.isFinite(consolidatedTotal(c))).toBe(true);
    expect(consolidatedTotal(c)).toBeGreaterThan(12);
  });
});
