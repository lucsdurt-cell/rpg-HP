/** §61 (atributos), §62 (ranks) e §65 (modificadores). */
import { describe, expect, it } from 'vitest';
import { ATTRIBUTE_IDS } from '@/types/creationEnums';
import { attributeView, consolidatedTotal, effectiveTotal } from '@/engine/mechanics/attributes';
import { attributeCeiling, potentialCeiling } from '@/engine/mechanics/character';
import { executeCommand } from '@/engine/mechanics/commands';
import { fromUnits, gainUnits, toUnits } from '@/engine/mechanics/curve';
import { addModifier, advanceModifiers, removeModifier, resolveValue, type ModifierInput } from '@/engine/mechanics/modifiers';
import { numericTier, rankForTotal, rankView } from '@/engine/mechanics/ranks';
import { characterMechanicsSchema, type Modifier } from '@/services/validation/mechanicsSchemas';
import { CTX, fixture, op, run, uniform } from './mechanicsHelpers';

const mod = (o: Partial<ModifierInput> & Pick<ModifierInput, 'id' | 'value'>): ModifierInput => ({
  sourceId: 'src', kind: 'temporary', target: 'magicalPower', operation: 'add', stacking: 'independent', label: 'Teste', ...o,
});

describe('§61 Atributos', () => {
  it('criação com todos os atributos em 1, soma 12, sem derivados armazenados', () => {
    const c = fixture();
    for (const a of ATTRIBUTE_IDS) expect(attributeView(c, a).whole).toBe(1);
    expect(consolidatedTotal(c)).toBe(12);
    const stored = c.mechanics.attributes.magicalPower as Record<string, unknown>;
    expect(Object.keys(stored).sort()).toEqual(['pending', 'units']);
    expect('total' in c.mechanics).toBe(false);
    expect('effective' in stored).toBe(false);
  });

  it('alteração por operação válida e preservação de progresso fracionário (ponto fixo)', () => {
    const c = fixture();
    const g = gainUnits(c.mechanics.attributes.intelligence.units, 0.37, null);
    expect(g).toBeGreaterThan(0);
    expect(Number.isInteger(g)).toBe(true);
    const units = c.mechanics.attributes.intelligence.units + g;
    const c2 = { ...c, mechanics: { ...c.mechanics, attributes: { ...c.mechanics.attributes, intelligence: { units, pending: 0 } } } };
    const v = attributeView(c2, 'intelligence');
    expect(v.whole).toBe(1);
    expect(v.fraction).toBeGreaterThan(0.3);
    expect(v.fraction).toBeLessThan(0.38);
    // Persistência e recarga não perdem a fração.
    const reloaded = characterMechanicsSchema.parse(JSON.parse(JSON.stringify(c2.mechanics)));
    expect(reloaded.attributes.intelligence.units).toBe(units);
    expect(toUnits(fromUnits(units))).toBe(units);
  });

  it('modificador permanente, temporário, remoção e valor efetivo', () => {
    let c = fixture({ current: uniform(100) });
    c = run(c, { type: 'apply-modifier', modifier: { ...mod({ id: 'perm', value: 10, kind: 'permanent', sourceId: 'ritual' }), remainingHours: null, condition: null, stackLimit: 1, priority: 0, authorizedOverride: false } });
    c = run(c, { type: 'apply-modifier', modifier: { ...mod({ id: 'temp', value: 20, sourceId: 'pocao' }), remainingHours: 2, condition: null, stackLimit: 1, priority: 0, authorizedOverride: false } });
    const v = attributeView(c, 'magicalPower');
    expect(v.whole).toBe(100);
    expect(v.consolidated).toBe(110);
    expect(v.effective).toBe(130);
    expect(consolidatedTotal(c)).toBe(100 * 11 + 30 + 10);
    c = run(c, { type: 'remove-modifier', modifierId: 'temp' });
    expect(attributeView(c, 'magicalPower').effective).toBe(110);
  });

  it('limites individuais e potencial ilimitado (null, nunca Infinity)', () => {
    expect(potentialCeiling({ tier: 'unlimited', customCeiling: null })).toBeNull();
    expect(potentialCeiling({ tier: 'limited', customCeiling: null })).toBe(250);
    expect(potentialCeiling({ tier: 'custom', customCeiling: 777 })).toBe(777);
    const lim = fixture({ potential: { tier: 'limited', customCeiling: null } });
    expect(attributeCeiling(lim, 'magicalPower')).toBe(250);
    expect(attributeCeiling(lim, 'luck')).toBe(100);
    const unl = fixture();
    expect(attributeCeiling(unl, 'magicalPower')).toBeNull();
    expect(JSON.stringify(unl.mechanics)).not.toMatch(/Infinity|NaN/);
    // Limite individual por regra do motor.
    const c2 = run(unl, { type: 'set-ceiling', attribute: 'charisma', ceiling: 40, reason: 'teste' });
    expect(attributeCeiling(c2, 'charisma')).toBe(40);
    // Ganho perto do limite nunca o ultrapassa.
    expect(fromUnits(toUnits(249) + gainUnits(toUnits(249), 1e6, 250))).toBeLessThanOrEqual(250);
  });

  it('rejeita valores inválidos (NaN, Infinity, negativos, comando de alterar atributo)', () => {
    const c = fixture();
    expect(executeCommand(c, { type: 'train', operationId: op(), activityId: 'theory-reading', hours: Number.NaN }, CTX, 'test').ok).toBe(false);
    expect(executeCommand(c, { type: 'set-attribute', operationId: op(), attribute: 'magicalPower', value: 9999 }, CTX, 'test').ok).toBe(false);
    expect(executeCommand(c, { type: 'luck-event', operationId: op(), amount: Infinity, sourceRef: 'x' }, CTX, 'test').ok).toBe(false);
    const bad = { ...c.mechanics, attributes: { ...c.mechanics.attributes, agility: { units: -5, pending: 0 } } };
    expect(characterMechanicsSchema.safeParse(bad).success).toBe(false);
    const inf = { ...c.mechanics, attributes: { ...c.mechanics.attributes, agility: { units: Infinity, pending: 0 } } };
    expect(characterMechanicsSchema.safeParse(inf).success).toBe(false);
  });
});

describe('§62 Ranks — limites exatos', () => {
  const cases: Array<[number, string]> = [
    [12, 'E'], [599, 'E'], [600, 'D'], [1199, 'D'], [1200, 'C'], [2399, 'C'], [2400, 'B'], [3999, 'B'], [4000, 'A'],
    [5999, 'A'], [6000, 'S'], [9999, 'S'], [10000, 'SS'], [17999, 'SS'], [18000, 'SSS'], [34999, 'SSS'], [35000, 'EX'],
  ];
  it.each(cases)('%i pontos → patamar %s', (total, tier) => {
    expect(numericTier(total)).toBe(tier);
  });

  it('valores extremos', () => {
    expect(numericTier(0)).toBe('E');
    expect(numericTier(10_000_000)).toBe('EX');
  });

  it('B+ exige consolidação qualitativa: ausência de evidências mantém rank C', () => {
    const c = fixture({ current: uniform(500) }); // 12 × ~500 → patamar A/S
    const r = rankView(c);
    expect(['A', 'S']).toContain(r.numeric);
    expect(r.consolidated).toBe('C');
    expect(r.summary).toMatch(/Patamar numérico .+\. Rank consolidado C\. Requisitos qualitativos pendentes\./);
  });

  it('requisitos cumpridos promovem; pendentes não', () => {
    const c = fixture({ current: uniform(250) }); // ≈ 2780 → patamar B
    expect(rankView(c).numeric).toBe('B');
    expect(rankView(c).consolidated).toBe('C');
    const withReq = {
      ...c.mechanics,
      knowledge: [{ id: 'kn:charms:basics', area: 'charms' as const, subject: 'basics', theoryUnits: toUnits(40), practiceUnits: toUnits(40), experienceHours: 100, acquiredAt: null, source: 'teste', prerequisites: [] }],
      experience: [{ id: 'exp:1', category: 'magical-practice' as const, situation: 'x', complexity: 3, participation: 'active' as const, outcome: 'success' as const, learning: '', eventRef: 'r', pointsCenti: 8000, date: null }],
    };
    const parsed = characterMechanicsSchema.safeParse(withReq);
    expect(parsed.success).toBe(true);
    if (!parsed.success) return;
    expect(rankForTotal(parsed.data, consolidatedTotal(c)).consolidated).toBe('B');
  });

  it('modificadores temporários não mudam o rank; alterações permanentes mudam', () => {
    let c = fixture({ current: uniform(49) }); // 49×11 + 30 = 569
    expect(rankView(c).numeric).toBe('E');
    c = run(c, { type: 'apply-modifier', modifier: { id: 'boost', sourceId: 'pocao', kind: 'potion', target: 'magicalPower', operation: 'add', value: 200, stacking: 'none', label: 'Poção', remainingHours: 5, condition: null, stackLimit: 1, priority: 0, authorizedOverride: false } });
    expect(effectiveTotal(c)).toBeGreaterThan(600);
    expect(rankView(c).numeric).toBe('E');
    c = run(c, { type: 'apply-modifier', modifier: { id: 'perm', sourceId: 'ritual', kind: 'permanent', target: 'magicalPower', operation: 'add', value: 40, stacking: 'none', label: 'Permanente', remainingHours: null, condition: null, stackLimit: 1, priority: 0, authorizedOverride: false } });
    expect(rankView(c).numeric).toBe('D');
  });
});

describe('§65 Modificadores', () => {
  const list0: Modifier[] = [];
  const ok = (r: ReturnType<typeof addModifier>) => {
    if (!r.ok) throw new Error(r.message);
    return r;
  };

  it('ordem determinística: soma antes de multiplicação, depois mínimo/máximo; independe da ordem de inserção', () => {
    const a = ok(addModifier(list0, mod({ id: 'm1', value: 1.5, operation: 'multiply', sourceId: 's1' }))).modifiers;
    const b = ok(addModifier(a, mod({ id: 'm2', value: 20, sourceId: 's2' }))).modifiers;
    const c = ok(addModifier(b, mod({ id: 'm3', value: 200, operation: 'max', sourceId: 's3' }))).modifiers;
    expect(resolveValue(100, 'magicalPower', c).effective).toBe(180);
    const reversed = [...c].reverse();
    expect(resolveValue(100, 'magicalPower', reversed).effective).toBe(180);
    const capped = ok(addModifier(c, mod({ id: 'm4', value: 150, operation: 'max', sourceId: 's4' }))).modifiers;
    expect(resolveValue(100, 'magicalPower', capped).effective).toBe(150);
  });

  it('acumuláveis, não acumuláveis, renovação, substituição e limites', () => {
    const lim = ok(addModifier(list0, mod({ id: 'l1', value: 5, stacking: 'limited', stackLimit: 2, remainingHours: 3 })));
    const lim2 = ok(addModifier(lim.modifiers, mod({ id: 'l2', value: 5, stacking: 'limited', remainingHours: 5 })));
    expect(lim2.change).toBe('stacked');
    const lim3 = ok(addModifier(lim2.modifiers, mod({ id: 'l3', value: 5, stacking: 'limited', remainingHours: 1 })));
    expect(lim3.change).toBe('refreshed');
    expect(resolveValue(10, 'magicalPower', lim3.modifiers).effective).toBe(20);
    expect(lim3.modifiers[0]?.remainingHours).toBe(5);

    const none = ok(addModifier(list0, mod({ id: 'n1', value: 5, stacking: 'none' })));
    const again = addModifier(none.modifiers, mod({ id: 'n2', value: 5, stacking: 'none' }));
    expect(again.ok).toBe(false);

    const ref = ok(addModifier(list0, mod({ id: 'r1', value: 5, stacking: 'refresh', remainingHours: 2 })));
    const ref2 = ok(addModifier(ref.modifiers, mod({ id: 'r2', value: 5, stacking: 'refresh', remainingHours: 10 })));
    expect(ref2.change).toBe('refreshed');
    expect(ref2.modifiers[0]?.remainingHours).toBe(10);

    const rep = ok(addModifier(list0, mod({ id: 'p1', value: 5, stacking: 'replace' })));
    const rep2 = ok(addModifier(rep.modifiers, mod({ id: 'p2', value: 9, stacking: 'replace' })));
    expect(rep2.modifiers).toHaveLength(1);
    expect(rep2.modifiers[0]?.value).toBe(9);

    const hi = ok(addModifier(list0, mod({ id: 'h1', value: 8, stacking: 'highest' })));
    expect(ok(addModifier(hi.modifiers, mod({ id: 'h2', value: 3, stacking: 'highest' }))).change).toBe('kept-stronger');

    // Multiplicadores fora do intervalo e substituição sem autorização são recusados.
    expect(addModifier(list0, mod({ id: 'x1', value: 50, operation: 'multiply' })).ok).toBe(false);
    expect(addModifier(list0, mod({ id: 'x2', value: 999, operation: 'override' })).ok).toBe(false);
    // Produto de multiplicadores é limitado ao intervalo [0,5; 2].
    let many: Modifier[] = [];
    for (let i = 0; i < 6; i++) many = ok(addModifier(many, mod({ id: `mm${i}`, value: 1.9, operation: 'multiply', sourceId: `mm${i}` }))).modifiers;
    expect(resolveValue(100, 'magicalPower', many).effective).toBe(200);
  });

  it('prevenção de duplicação, remoção e expiração somente por tempo autorizado', () => {
    const a = ok(addModifier(list0, mod({ id: 'd1', value: 5, remainingHours: 4 })));
    expect(addModifier(a.modifiers, mod({ id: 'd1', value: 5 })).ok).toBe(false);
    expect(removeModifier(a.modifiers, 'd1').modifiers).toHaveLength(0);
    expect(advanceModifiers(a.modifiers, 0).expired).toHaveLength(0);
    expect(advanceModifiers(a.modifiers, 3).modifiers[0]?.remainingHours).toBe(1);
    const done = advanceModifiers(a.modifiers, 4);
    expect(done.expired.map((m) => m.id)).toEqual(['d1']);
  });

  it('expiração durante descanso autorizado, persistência e recarregamento', () => {
    let c = fixture({ current: uniform(50) });
    c = run(c, { type: 'apply-modifier', modifier: { id: 'tmp', sourceId: 'pocao', kind: 'potion', target: 'agility', operation: 'add', value: 10, stacking: 'none', label: 'Poção', remainingHours: 6, condition: null, stackLimit: 1, priority: 0, authorizedOverride: false } });
    const json = JSON.stringify(c.mechanics);
    const reloaded = { ...c, mechanics: characterMechanicsSchema.parse(JSON.parse(json)) };
    expect(attributeView(reloaded, 'agility').effective).toBe(60);
    const rested = run(reloaded, { type: 'rest', hours: 8, kind: 'sleep', quality: 'adequate', environment: 'normal' });
    expect(attributeView(rested, 'agility').effective).toBe(50);
    expect(rested.mechanics.events.some((e) => e.type === 'modifier-expired')).toBe(true);
  });
});
