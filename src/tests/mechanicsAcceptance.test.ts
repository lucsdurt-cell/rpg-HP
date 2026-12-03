/**
 * §68 (cenário principal), §69 (especialização), contrato de comandos para a IA (§50),
 * transações/idempotência (§47–48), aleatoriedade determinística (§49) e migração v1 → v2.
 */
import { describe, expect, it } from 'vitest';
import { ATTRIBUTE_IDS } from '@/types/creationEnums';
import { applyPreset, createDefaultDraft, updateRules } from '@/engine/creation/defaults';
import { buildCampaign } from '@/engine/creation/buildCampaign';
import { attributeView, consolidatedTotal } from '@/engine/mechanics/attributes';
import { attributeCeiling } from '@/engine/mechanics/character';
import { executeCommand } from '@/engine/mechanics/commands';
import { compareCharacters } from '@/engine/mechanics/comparison';
import { actionCost, DEFAULT_ACTION_PARAMS } from '@/engine/mechanics/actions';
import { combatReadiness, rawPotency } from '@/engine/mechanics/evaluation';
import { engineCharacterFromCampaign } from '@/engine/mechanics/factory';
import { labCharacter } from '@/engine/mechanics/lab';
import { rankView } from '@/engine/mechanics/ranks';
import { simulateProfile } from '@/engine/mechanics/simulation';
import { energyMax, healthMax, energyCurrent, healthCurrent } from '@/engine/mechanics/vitals';
import { drawer, initialRngState } from '@/engine/mechanics/random';
import { findProfile } from '@/data/rules/profiles';
import { GENERIC_ACTIONS } from '@/data/rules/genericActions';
import { migrateCampaignEnvelope } from '@/services/storage/campaignMigrations';
import { BACKUP_PREFIX, CAMPAIGN_KEY_PREFIX, createLocalCampaignRepository } from '@/services/storage/campaignRepository';
import { CAMPAIGN_SCHEMA_VERSION, campaignSchema, type CharacterCreationDraft } from '@/services/validation/creationSchemas';
import { CTX, op, preview, run, sleep, train } from './mechanicsHelpers';

function acceptanceDraft(): CharacterCreationDraft {
  let d = applyPreset(createDefaultDraft('ACEITE-3'), 'zero-to-unlimited');
  d = updateRules(d, { aging: 'natural' });
  return {
    ...d,
    identity: { ...d.identity, firstName: 'Teste', lastName: 'Aceitação' },
    origin: { ...d.origin, ancestry: 'muggle-born' },
    talents: { picks: [{ definitionId: 'metamorphmagus', latent: false }, { definitionId: 'natural-legilimens', latent: false }], custom: [], hiddenRandomCount: 0 },
    knowledge: { ...d.knowledge, level: 'none' },
  };
}

function acceptanceCampaign() {
  const r = buildCampaign(acceptanceDraft(), { now: new Date('2026-12-03T12:00:00Z') });
  if (!r.ok) throw new Error(JSON.stringify(r.issues));
  return r.campaign;
}

describe('§68 Cenário de aceitação principal', () => {
  it('estado inicial: total 12, rank E, nada inventado, energia e saúde pelas regras, sem teto', () => {
    const campaign = acceptanceCampaign();
    expect(campaign.world.currentDate.year).toBe(1991);
    expect(campaign.state.protagonist.origin.ancestry).toBe('muggle-born');
    expect(campaign.state.protagonist.potential.tier).toBe('unlimited');
    const c = engineCharacterFromCampaign(campaign);
    for (const a of ATTRIBUTE_IDS) expect(attributeView(c, a).whole).toBe(1);
    expect(attributeView(c, 'magicalAffinity').whole).toBe(1);
    expect(consolidatedTotal(c)).toBe(12);
    expect(rankView(c).consolidated).toBe('E');
    expect(rankView(c).numeric).toBe('E');
    // Nenhum domínio, conhecimento, experiência ou evidência automáticos.
    expect(c.mechanics.knowledge).toEqual([]);
    expect(c.mechanics.experience).toEqual([]);
    expect(c.mechanics.evidence).toEqual([]);
    expect(campaign.state.protagonist.talents.every((t) => t.mastery === 'none')).toBe(true);
    // Sem bônus nos atributos vindos dos talentos.
    expect(c.mechanics.modifiers.filter((m) => m.target !== 'learning')).toEqual([]);
    // Energia = reserva × 1 (mínimo 1); saúde = 50 + 10·√1; fadiga zero.
    expect(energyMax(c)).toBe(1);
    expect(energyCurrent(c.mechanics)).toBe(1);
    expect(healthMax(c)).toBe(60);
    expect(healthCurrent(c.mechanics)).toBe(60);
    expect(c.mechanics.vitals.fatigue).toEqual({ physical: 0, mental: 0, magical: 0 });
    for (const a of ATTRIBUTE_IDS) expect(attributeCeiling(c, a)).toBe(a === 'luck' ? 100 : null);
    expect(JSON.stringify(c.mechanics)).not.toMatch(/Infinity|NaN/);
  });

  it('evolui gradualmente com atividades adequadas; o mesmo esforço rende menos em níveis altos', () => {
    let c = engineCharacterFromCampaign(acceptanceCampaign());
    const totals: number[] = [consolidatedTotal(c)];
    for (let day = 0; day < 14; day++) {
      c = train(c, { activityId: 'guided-study', hours: 2, guidance: 'teacher' }).c;
      c = train(c, { activityId: 'physical-training', hours: 1 }).c;
      c = sleep(c);
      totals.push(consolidatedTotal(c));
    }
    for (let i = 1; i < totals.length; i++) {
      expect(totals[i] ?? 0).toBeGreaterThanOrEqual(totals[i - 1] ?? 0);
      expect((totals[i] ?? 0) - (totals[i - 1] ?? 0)).toBeLessThan(15); // sem saltos
    }
    expect(totals.at(-1) ?? 0).toBeGreaterThan(12);
    expect(totals.at(-1) ?? 0).toBeLessThan(150);

    // Mesmo esforço em nível alto: ganho em pontos menor.
    const low = preview(c, { activityId: 'theory-reading', hours: 2, difficulty: 'adaptive' });
    const high = { ...c, mechanics: { ...c.mechanics, attributes: Object.fromEntries(ATTRIBUTE_IDS.map((a) => [a, { units: 1000 * 10_000, pending: 0 }])) as typeof c.mechanics.attributes } };
    const hi = preview(high, { activityId: 'theory-reading', hours: 2, difficulty: 'adaptive' });
    const gain = (b: typeof low) => b.lines.reduce((s, l) => s + l.gain, 0);
    expect(gain(hi)).toBeLessThan(gain(low));
    expect(gain(hi)).toBeGreaterThan(0); // continua podendo evoluir

    // Um ano excepcional não transforma o personagem em poder gratuito.
    const profile = findProfile('exceptional');
    if (!profile) throw new Error('perfil');
    const year = simulateProfile(engineCharacterFromCampaign(acceptanceCampaign()), profile, { years: 1, mode: 'batched' });
    const total = year.samples.at(-1)?.total ?? 0;
    expect(total).toBeGreaterThan(300);
    expect(total).toBeLessThan(1200);
  });
});

describe('§69 Cenário de especialização', () => {
  const A = labCharacter('fx-power');
  const B0 = labCharacter('fx-control');

  it('A tem maior potência bruta; B gasta menos energia pela mesma técnica', () => {
    expect(rawPotency(A)).toBeGreaterThan(rawPotency(B0));
    const action = GENERIC_ACTIONS.find((a) => a.id === 'test-shield');
    if (!action) throw new Error('ação');
    const costA = actionCost(action, attributeView(A, 'magicalControl').effective, DEFAULT_ACTION_PARAMS).total;
    const costB = actionCost(action, attributeView(B0, 'magicalControl').effective, DEFAULT_ACTION_PARAMS).total;
    expect(costB).toBeLessThan(costA);
  });

  it('o índice de combate considera experiência; o rank não determina vencedor; nenhum resultado inventado', () => {
    let B = B0;
    const before = combatReadiness(B).intrinsic;
    for (let i = 0; i < 6; i++)
      B = run(B, { type: 'record-experience', category: 'dueling', situation: 'Duelo de treino', complexity: 4, participation: 'active', outcome: 'success', learning: 'Leitura do oponente', eventRef: `duel-${i}` }, 'engine');
    expect(combatReadiness(B).intrinsic).toBeGreaterThan(before);
    const cmp = compareCharacters(A, B, 'detailed');
    expect(cmp.advantagesA).toContain('Maior poder bruto');
    expect(cmp.advantagesB).toContain('Menor gasto de energia por técnica');
    expect(cmp.advantagesB).toContain('Mais experiência de combate');
    expect(cmp.disclaimer).toMatch(/não/i);
    expect(JSON.stringify(cmp)).not.toMatch(/venc|derrot|winner/i);
    // Com pouca informação, nada é afirmado.
    const unknown = compareCharacters(A, B, 'unknown');
    expect(unknown.advantagesA).toEqual([]);
    expect(unknown.rows.slice(1).every((r) => r.b.kind !== 'value')).toBe(true);
  });
});

describe('§47–50 Comandos, transações, idempotência e aleatoriedade', () => {
  it('a IA só pode pedir comandos de ação; nunca alterar atributos, regras ou experiência', () => {
    const c = labCharacter('fx-common-adult');
    for (const cmd of [
      { type: 'apply-modifier', operationId: op(), modifier: { id: 'x', sourceId: 'x', kind: 'permanent', target: 'magicalPower', operation: 'add', value: 1000, stacking: 'none', label: 'x', remainingHours: null, condition: null, stackLimit: 1, priority: 0, authorizedOverride: false } },
      { type: 'record-experience', operationId: op(), category: 'dueling', situation: 'x', complexity: 5, participation: 'decisive', outcome: 'exceptional', learning: '', eventRef: 'x' },
      { type: 'set-ceiling', operationId: op(), attribute: 'magicalPower', ceiling: null, reason: 'x' },
      { type: 'luck-event', operationId: op(), amount: 3, sourceRef: 'x' },
    ]) {
      const r = executeCommand(c, cmd, CTX, 'ai');
      expect(r.ok).toBe(false);
      if (!r.ok) expect(r.code).toBe('forbidden-for-ai');
    }
    expect(executeCommand(c, { type: 'set-attribute', operationId: op(), attribute: 'magicalPower', value: 1 }, CTX, 'ai').ok).toBe(false);
    const allowed = executeCommand(c, { type: 'train', operationId: op(), activityId: 'meditation', hours: 1, intensity: 'light', difficulty: 'adaptive', quality: 'adequate', guidance: 'none', resources: 'basic', environment: 'normal' }, CTX, 'ai');
    expect(allowed.ok).toBe(true);
  });

  it('operação repetida não gera ganho duplicado; falha não altera o estado', () => {
    const c = labCharacter('fx-common-adult');
    const cmd = { type: 'train', operationId: 'same-op', activityId: 'theory-reading', hours: 2, intensity: 'moderate', difficulty: 'adaptive', quality: 'adequate', guidance: 'none', resources: 'basic', environment: 'normal' };
    const first = executeCommand(c, cmd, CTX, 'test');
    if (!first.ok) throw new Error(first.message);
    const after = { ...c, mechanics: first.mechanics };
    const second = executeCommand(after, cmd, CTX, 'test');
    expect(second.ok).toBe(false);
    if (!second.ok) expect(second.code).toBe('duplicate-operation');
    const snapshot = JSON.stringify(after.mechanics);
    const bad = executeCommand(after, { ...cmd, operationId: 'other', hours: 99 }, CTX, 'test');
    expect(bad.ok).toBe(false);
    expect(JSON.stringify(after.mechanics)).toBe(snapshot);
  });

  it('aleatoriedade determinística: mesma semente e mesmos comandos = mesmo resultado', () => {
    const r1 = drawer(initialRngState('S', 'c'), 'mechanical');
    const r2 = drawer(initialRngState('S', 'c'), 'mechanical');
    const seq1 = [r1.next(), r1.next(), r1.next()];
    expect([r2.next(), r2.next(), r2.next()]).toEqual(seq1);
    const narrative = drawer(initialRngState('S', 'c'), 'narrative');
    expect(narrative.next()).not.toBe(seq1[0]); // fluxos independentes
    const play = () => {
      let c = labCharacter('fx-power');
      for (let i = 0; i < 5; i++) c = run(c, { type: 'perform-action', operationId: `act-${i}`, actionId: 'test-shield', params: { ...DEFAULT_ACTION_PARAMS, intensity: 2 } });
      return c.mechanics;
    };
    expect(JSON.stringify(play())).toBe(JSON.stringify(play()));
  });
});

describe('Migração de campanha v1 (etapa 2) → v2 (etapa 3) → v3 (etapa 4)', () => {
  function v1Envelope() {
    const v2 = acceptanceCampaign();
    const { mechanics: _drop, time: _dropTime, ...state } = v2.state;
    void _drop;
    void _dropTime;
    const protagonist = { ...state.protagonist, schemaVersion: 1, talents: state.protagonist.talents.map((t) => ({ ...t, effectsStatus: 'pending-stage-3' })) };
    return { id: v2.id, raw: JSON.stringify({ version: 1, savedAt: '2026-01-01T00:00:00Z', data: { ...v2, schemaVersion: 1, state: { ...state, protagonist } } }) };
  }

  it('cria o estado mecânico a partir dos valores da criação, sem inventar nada', () => {
    const { raw } = v1Envelope();
    const env = JSON.parse(raw) as { version: number; data: unknown };
    const res = migrateCampaignEnvelope(env.version, env.data);
    expect(res.migratedFrom).toBe(1);
    expect(res.campaign).not.toBeNull();
    if (!res.campaign) return;
    expect(campaignSchema.safeParse(res.campaign).success).toBe(true);
    const c = engineCharacterFromCampaign(res.campaign);
    expect(consolidatedTotal(c)).toBe(12);
    expect(c.mechanics.knowledge).toEqual([]);
    for (const t of res.campaign.state.protagonist.talents) expect(['structured', 'future-stage']).toContain(t.effectsStatus);
  });

  it('repositório migra ao ler, guarda backup da versão anterior e recusa versões desconhecidas', async () => {
    const { id, raw } = v1Envelope();
    localStorage.setItem(`${CAMPAIGN_KEY_PREFIX}${id}`, raw);
    const repo = createLocalCampaignRepository(localStorage);
    const loaded = await repo.getCampaign(id);
    expect(loaded?.schemaVersion).toBe(CAMPAIGN_SCHEMA_VERSION);
    expect(loaded?.state.time.routines.every((r) => r.basic)).toBe(true);
    expect(localStorage.getItem(`${BACKUP_PREFIX}v1:${id}`)).toBe(raw);
    expect((JSON.parse(localStorage.getItem(`${CAMPAIGN_KEY_PREFIX}${id}`) ?? '{}') as { version: number }).version).toBe(CAMPAIGN_SCHEMA_VERSION);
    expect(migrateCampaignEnvelope(99, {}).campaign).toBeNull();
  });
});
