import { describe, expect, it } from 'vitest';
import { rulesForMode } from '@/data/creation/campaignModes';
import { attributeTotal, attributesForMethod, parseAttributeInput, pointBuySpent, uniformAttributes } from '@/engine/creation/attributes';
import { buildCampaign, normalizeText } from '@/engine/creation/buildCampaign';
import { campaignTopBar, knutsToMoney } from '@/engine/creation/campaignView';
import { ageAt, birthDateForAge, isValidGameDate, schoolStatusAt } from '@/engine/creation/dates';
import { applyEra, applyMode, applyPreset, createDefaultDraft, setAge, updateRules } from '@/engine/creation/defaults';
import { buildRelationships, checkFamily, checkRelationships, generateFamily } from '@/engine/creation/family';
import { randomizeDraft } from '@/engine/creation/generator';
import { buildIntroChapter } from '@/engine/creation/introChapter';
import { createRng } from '@/engine/creation/rng';
import { checkTalents, initialTalentState, togglePick } from '@/engine/creation/talents';
import { hasBlockingErrors, validateDraft } from '@/engine/creation/validation';
import { creationDraftSchema, campaignSchema, type CharacterCreationDraft } from '@/services/validation/creationSchemas';

const SEED = 'TESTE123';
let counter = 0;
const idFn = (p: string) => `${p}-${(counter += 1)}`;
const named = (d: CharacterCreationDraft, firstName = 'Ana'): CharacterCreationDraft => ({ ...d, identity: { ...d.identity, firstName } });
const codes = (d: CharacterCreationDraft) => validateDraft(d).map((i) => `${i.severity}:${i.code}`);

/** Cenário de aceitação (ETAPA_02 §39). Só existe nos testes. */
function acceptanceDraft(): CharacterCreationDraft {
  let d = applyPreset(createDefaultDraft(SEED), 'zero-to-unlimited');
  d = updateRules(d, { allowFantasticAppearance: true, historyChanges: 'allowed', aging: 'natural' });
  d = {
    ...d,
    identity: { ...d.identity, firstName: 'Luíza', lastName: 'Nogueira', gender: 'female', pronouns: 'ela', nationalityId: 'br', birthCountryId: 'br', primaryLanguage: 'Português', nameCultureId: 'lusophone' },
    appearance: { ...d.appearance, features: { ...d.appearance.features, hairLength: 'long', hairColor: 'black', eyeColor: 'red', skinTone: 'pale' } },
    origin: { ...d.origin, ancestry: 'muggle-born', conditions: ['raised-by-muggles'], climate: 'united', socioeconomic: { ...d.origin.socioeconomic, level: 'humble' } },
    talents: { picks: [{ definitionId: 'metamorphmagus', latent: false }, { definitionId: 'natural-legilimens', latent: false }], custom: [], hiddenRandomCount: 0 },
    knowledge: { ...d.knowledge, level: 'none' },
    context: { ...d.context, housePreference: 'sorting-hat', motivations: ['story-reveals'], wand: { status: 'none', description: '' }, patronus: { status: 'unknown', form: '' }, animagus: { status: 'no-interest', form: '' } },
  };
  return d;
}

describe('Datas e idade', () => {
  it('calcula idade a partir das datas', () => {
    expect(ageAt({ year: 1980, month: 3, day: 15 }, { year: 1991, month: 7, day: 24 })).toBe(11);
    expect(ageAt({ year: 1980, month: 7, day: 25 }, { year: 1991, month: 7, day: 24 })).toBe(10);
  });
  it('rejeita datas inexistentes e respeita anos bissextos', () => {
    expect(isValidGameDate({ year: 1992, month: 2, day: 29 })).toBe(true);
    expect(isValidGameDate({ year: 1991, month: 2, day: 29 })).toBe(false);
    expect(isValidGameDate({ year: 1900, month: 2, day: 29 })).toBe(false);
    expect(isValidGameDate({ year: 2000, month: 2, day: 29 })).toBe(true);
    expect(isValidGameDate({ year: 1991, month: 4, day: 31 })).toBe(false);
    expect(creationDraftSchema.shape.context.shape.birthDate.safeParse({ year: 1991, month: 13, day: 1 }).success).toBe(false);
  });
  it('gera nascimento para a idade pedida (inclusive 29/02)', () => {
    const b = birthDateForAge({ year: 1991, month: 7, day: 24 }, 11, 2, 29);
    expect(isValidGameDate(b)).toBe(true);
    expect(ageAt(b, { year: 1991, month: 7, day: 24 })).toBe(11);
  });
  it('acusa nascimento posterior à data inicial', () => {
    const d = named(createDefaultDraft(SEED));
    const bad = { ...d, context: { ...d.context, birthDate: { year: 1995, month: 1, day: 1 } } };
    expect(codes(bad)).toContain('error:birth-after-start');
  });
  it('deriva a situação escolar (1º ano a partir de 1º de setembro)', () => {
    const birth = { year: 1980, month: 3, day: 15 };
    expect(schoolStatusAt(birth, { year: 1991, month: 7, day: 24 })).toEqual({ kind: 'pre-school', yearsUntilStart: 1 });
    expect(schoolStatusAt(birth, { year: 1991, month: 9, day: 1 })).toEqual({ kind: 'in-school', year: 1 });
    expect(schoolStatusAt(birth, { year: 2000, month: 1, day: 1 })).toEqual({ kind: 'post-school' });
  });
});

describe('Atributos', () => {
  it('início absoluto: todos 1, soma 12', () => {
    const v = attributesForMethod('absolute', { age: 11, rules: rulesForMode('canonical') });
    expect(Object.values(v).every((x) => x === 1)).toBe(true);
    expect(attributeTotal(v)).toBe(12);
  });
  it('rejeita negativos, NaN, Infinity, frações e textos', () => {
    for (const bad of [-1, Number.NaN, Number.POSITIVE_INFINITY, 1.5, '1e3', 'abc', '', 10000]) expect(parseAttributeInput(bad)).toBeNull();
    expect(parseAttributeInput('7')).toBe(7);
    const d = named(createDefaultDraft(SEED));
    const neg = { ...d, attributes: { ...d.attributes, values: { ...d.attributes.values, luck: -3 } } };
    expect(hasBlockingErrors(validateDraft(neg))).toBe(true);
  });
  it('distribuição de pontos respeita o orçamento', () => {
    const rules = rulesForMode('canonical');
    const d = named(createDefaultDraft(SEED));
    const values = { ...uniformAttributes(1), intelligence: 10, wisdom: 10, perception: 10 };
    expect(pointBuySpent(values, rules)).toBe(27);
    expect(codes({ ...d, attributes: { method: 'point-buy', values } })).toContain('error:point-buy-budget');
  });
  it('limites comuns versus atributos livres', () => {
    const d = named(createDefaultDraft(SEED));
    const big = { ...d, attributes: { method: 'custom' as const, values: { ...d.attributes.values, magicalPower: 500 } } };
    expect(codes(big)).toContain('error:attribute-bounds');
    expect(codes(updateRules(big, { allowCustomAttributes: true }))).not.toContain('error:attribute-bounds');
  });
  it('nenhuma regra de crescimento exponencial é aceita', () => {
    expect(rulesForMode('sandbox').exponentialGrowth).toBe(false);
    const d = updateRules(createDefaultDraft(SEED), { exponentialGrowth: true as never });
    expect(d.campaign.rules.exponentialGrowth).toBe(false);
  });
});

describe('Talentos', () => {
  const rules = rulesForMode('canonical');
  it('impede duplicados e talentos inexistentes', () => {
    const t = { picks: [{ definitionId: 'natural-flyer', latent: false }, { definitionId: 'natural-flyer', latent: false }, { definitionId: 'nao-existe', latent: false }], custom: [], hiddenRandomCount: 0 };
    const c = checkTalents(t, rules).map((i) => i.code);
    expect(c).toContain('talent-duplicate');
    expect(c).toContain('talent-unknown');
  });
  it('togglePick nunca duplica', () => {
    const once = togglePick({ picks: [], custom: [], hiddenRandomCount: 0 }, 'seer');
    expect(togglePick(once, 'seer').picks).toHaveLength(0);
  });
  it('combinação excepcional depende das regras; orçamento é verificado', () => {
    const t = { picks: [{ definitionId: 'metamorphmagus', latent: false }, { definitionId: 'natural-legilimens', latent: false }], custom: [], hiddenRandomCount: 0 };
    expect(checkTalents(t, rules).map((i) => `${i.severity}:${i.code}`)).toEqual(expect.arrayContaining(['error:talent-exceptional-combo', 'error:talent-budget']));
    const alt = rulesForMode('alternate');
    expect(checkTalents(t, alt).filter((i) => i.severity === 'error')).toEqual([]);
  });
  it('personalizados só quando permitidos; efeitos pendentes', () => {
    const t = { picks: [], custom: [{ id: 'c-1', name: 'Eco arcano', description: '', origin: '', desiredEffect: '', limitations: '', rarity: 'rare' as const, manifestationCondition: '' }], hiddenRandomCount: 0 };
    expect(checkTalents(t, rules).map((i) => i.code)).toContain('talent-custom-disabled');
    const sb = checkTalents(t, rulesForMode('sandbox'));
    expect(sb.filter((i) => i.severity === 'error')).toEqual([]);
    expect(sb.map((i) => i.code)).toContain('talent-custom-pending');
  });
  it('latente: existe, mas não é conhecido; nunca dominado', () => {
    expect(initialTalentState(true)).toEqual({ known: false, manifestation: 'latent' });
    expect(initialTalentState(false)).toEqual({ known: true, manifestation: 'manifested' });
  });
  it('raros podem ser desativados', () => {
    const r = { ...rules, talentSelection: { ...rules.talentSelection, allowRare: false } };
    expect(checkTalents({ picks: [{ definitionId: 'seer', latent: false }], custom: [], hiddenRandomCount: 0 }, r).map((i) => i.code)).toContain('talent-rare-disabled');
  });
});

describe('Família', () => {
  it('gera IDs únicos e vínculos válidos, de forma reproduzível', () => {
    const d = named(createDefaultDraft(SEED));
    const a = generateFamily(d);
    expect(generateFamily(d)).toEqual(a);
    expect(new Set(a.map((m) => m.id)).size).toBe(a.length);
    const rels = buildRelationships('char-1', a);
    expect(checkRelationships('char-1', a, rels)).toEqual([]);
    expect(checkRelationships('char-1', a, [...rels, { id: 'rel-x', fromId: 'char-1', toId: 'inexistente', kinship: 'other', bond: 'neutral' }])).toEqual(['rel-x']);
  });
  it('sem tragédias forçadas: só órfão gera falecidos', () => {
    for (let i = 0; i < 20; i += 1) {
      const d = named(createDefaultDraft(`S${i}`));
      expect(generateFamily(d).some((m) => m.lifeStatus === 'deceased')).toBe(false);
    }
    const o = named(createDefaultDraft(SEED));
    const orphan = generateFamily({ ...o, origin: { ...o.origin, conditions: ['orphan'] } });
    expect(orphan.filter((m) => m.lifeStatus === 'deceased').length).toBe(2);
  });
  it('família personalizada: IDs repetidos e pais mais novos são erros', () => {
    const m = { id: 'fam-1', firstName: 'Rui', lastName: '', kinship: 'father' as const, birthDate: { year: 1990, month: 1, day: 1 }, nationalityId: 'br', occupation: '', magicalStatus: 'muggle' as const, personalitySummary: '', lifeStatus: 'alive' as const, bond: 'close' as const, description: '' };
    const c = checkFamily([m, m], { year: 1980, month: 1, day: 1 }).map((i) => i.code);
    expect(c).toEqual(expect.arrayContaining(['family-duplicate-id', 'family-parent-younger']));
  });
});

describe('Geração aleatória', () => {
  it('mesma semente = mesmo resultado; sem valores inválidos', () => {
    const base = createDefaultDraft('X');
    const a = randomizeDraft(base, 'SEMENTE-A');
    const b = randomizeDraft(createDefaultDraft('Y'), 'SEMENTE-A');
    expect({ ...a, updatedAt: '' }).toEqual({ ...b, updatedAt: '' });
    for (let i = 0; i < 30; i += 1) {
      const d = randomizeDraft(createDefaultDraft('Z'), `S-${i}`);
      expect(creationDraftSchema.safeParse(d).success).toBe(true);
      expect(hasBlockingErrors(validateDraft(d))).toBe(false);
    }
  });
  it('respeita bloqueios', () => {
    const base = named(createDefaultDraft('L'), 'Fixo');
    const locked = { ...base, locks: { ...base.locks, name: true, attributes: true, appearance: true } };
    const r = randomizeDraft(locked, 'OUTRA');
    expect(r.identity.firstName).toBe('Fixo');
    expect(r.attributes).toEqual(base.attributes);
    expect(r.appearance).toEqual(base.appearance);
  });
  it('respeita regras: sem aparência fantástica no modo canônico', () => {
    for (let i = 0; i < 40; i += 1) {
      const d = randomizeDraft(createDefaultDraft('C'), `F-${i}`);
      expect(['violet', 'red', 'silver', 'gold']).not.toContain(d.appearance.features.eyeColor);
    }
  });
  it('rng é determinístico', () => {
    expect(createRng('a').next()).toBe(createRng('a').next());
  });
});

describe('Criação de personagem', () => {
  it('mínima: só o nome é obrigatório', () => {
    const d = createDefaultDraft(SEED);
    expect(codes(d)).toContain('error:name-required');
    const r = buildCampaign(named(d), { idFn, now: new Date('2026-01-01T00:00:00Z') });
    expect(r.ok).toBe(true);
  });
  it('completa, brasileira e sem talentos', () => {
    const d = { ...named(createDefaultDraft(SEED), 'João'), identity: { ...createDefaultDraft(SEED).identity, firstName: 'João', nationalityId: 'br', birthCountryId: 'br' } };
    const r = buildCampaign(d, { idFn });
    expect(r.ok && r.campaign.state.protagonist.talents).toEqual([]);
  });
  it('adulto e origem desconhecida', () => {
    let d = named(createDefaultDraft(SEED));
    d = setAge(d, 35);
    d = { ...d, origin: { ...d.origin, ancestry: 'unknown' }, context: { ...d.context, scenarioId: 'starting-profession' } };
    expect(ageAt(d.context.birthDate, d.context.startDate)).toBe(35);
    const r = buildCampaign(d, { idFn });
    expect(r.ok).toBe(true);
    expect(codes(d)).toContain('unusual:origin-unusual');
  });
  it('troca de época preserva a idade', () => {
    const d = applyEra(named(createDefaultDraft(SEED)), 'marauders');
    expect(d.context.startDate.year).toBe(1971);
    expect(ageAt(d.context.birthDate, d.context.startDate)).toBe(11);
    expect(codes(d)).toContain('future:era-content');
  });
  it('modo aplicado vira predefinição editável', () => {
    const d = applyMode(createDefaultDraft(SEED), 'hardcore');
    expect(d.campaign.rules.mortality).toBe('hardcore');
    expect(updateRules(d, { mortality: 'normal' }).campaign.modeModified).toBe(true);
  });
  it('textos são normalizados como dados', () => {
    expect(normalizeText('  <b>Ana</b>\u0000   Maria  ')).toBe('<b>Ana</b> Maria');
    const r = buildCampaign(named(createDefaultDraft(SEED), '  <script>x</script>  '), { idFn });
    expect(r.ok && r.campaign.state.protagonist.identity.firstName).toBe('<script>x</script>');
  });
});

describe('Cenário de aceitação (§39)', () => {
  it('cria exatamente o personagem pedido, sem nada concedido', () => {
    const d = acceptanceDraft();
    const issues = validateDraft(d);
    expect(issues.filter((i) => i.severity === 'error')).toEqual([]);
    expect(issues.map((i) => `${i.severity}:${i.code}`)).toEqual(expect.arrayContaining(['warning:unlimited-absolute', 'unusual:talent-exceptional-combo']));

    const r = buildCampaign(d, { idFn, now: new Date('2026-12-03T12:00:00Z') });
    if (!r.ok) throw new Error(JSON.stringify(r.issues));
    const c = r.campaign;
    const p = c.state.protagonist;
    expect(campaignSchema.safeParse(c).success).toBe(true);
    expect(ageAt(p.birthDate, c.world.currentDate)).toBe(11);
    expect(c.world.currentDate.year).toBe(1991);
    expect(p.identity.nationalityId).toBe('br');
    expect(p.origin.ancestry).toBe('muggle-born');
    expect(p.origin.socioeconomic.level).toBe('humble');
    expect(p.origin.climate).toBe('united');
    expect(p.appearance.original).toMatchObject({ hairLength: 'long', hairColor: 'black', eyeColor: 'red', skinTone: 'pale' });
    expect(p.talents.map((t) => t.definitionId).sort()).toEqual(['metamorphmagus', 'natural-legilimens']);
    expect(p.talents.every((t) => t.mastery === 'none')).toBe(true);
    expect(Object.values(p.attributes).every((v) => v === 1)).toBe(true);
    expect(p.attributes.magicalAffinity).toBe(1);
    expect(attributeTotal(p.attributes)).toBe(12);
    expect(p.potential.tier).toBe('unlimited');
    expect(c.settings.rules.exponentialGrowth).toBe(false);
    expect(c.settings.rules.historyChanges).toBe('allowed');
    expect(c.settings.rules.aging).toBe('natural');
    expect(p.knowledge.level).toBe('none');
    expect(p.education).toMatchObject({ housePreference: 'sorting-hat', assignedHouse: null });
    expect(p.motivations.ids).toEqual(['story-reveals']);
    expect(p.wand.status).toBe('none');
    expect(p.patronus).toMatchObject({ status: 'unknown', canCast: false });
    expect(p.animagus).toMatchObject({ status: 'no-interest', canTransform: false });
    expect(p.learnedSpells).toEqual([]);
    expect(p.masteredSpecializations).toEqual([]);
    // Sem romance, evento obrigatório ou bônus: a campanha só tem família como relações.
    expect(c.state.relationships.every((rel) => rel.kinship !== 'other' || rel.toId.startsWith('fam'))).toBe(true);
    expect(c.status).toBe('initialized');
    expect(JSON.parse(c.initialSnapshot)).toMatchObject({ seed: SEED });

    const top = campaignTopBar(c);
    expect(top).toMatchObject({ name: 'Luíza Nogueira', age: 11, house: null });
    expect(buildIntroChapter(c).blocks[0]).toMatchObject({ text: 'Uma nova história está prestes a começar…' });
    expect(buildIntroChapter(c).choices).toEqual([]);
  });
  it('converte nuques em galeões, sicles e nuques', () => {
    expect(knutsToMoney(493 * 3 + 29 * 2 + 5)).toEqual({ galleons: 3, sickles: 2, knuts: 5 });
  });
});

describe('Família gerada', () => {
  it('não repete primeiros nomes entre familiares', () => {
    for (let i = 0; i < 40; i += 1) {
      const d = createDefaultDraft(`N${i}`);
      const names = generateFamily({ ...d, identity: { ...d.identity, firstName: 'Ana' } }).map((m) => m.firstName);
      expect(new Set(names).size).toBe(names.length);
      expect(names).not.toContain('Ana');
    }
  });
});
