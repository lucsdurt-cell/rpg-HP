/** Motor narrativo (etapa 6): cenas, escolhas, interpretação, resolução e turnos. Personagens fictícios. */
import { describe, expect, it } from 'vitest';
import { campaignSchema, type CampaignRecord } from '@/services/validation/creationSchemas';
import { interpretLocal } from '@/engine/narrative/interpreter';
import { finishChapter, nextScene, runTurn, startNarrative } from '@/engine/narrative/turn';
import { campaignFixture } from './timeHelpers';

function started(seed = 'NARR-6'): CampaignRecord {
  const c = campaignFixture(seed);
  return { ...c, state: { ...c.state, narrative: startNarrative(c, 1) } };
}

let k = 0;
const tid = () => `t-${++k}`;

function turn(c: CampaignRecord, text: string, mode: 'auto' | 'action' | 'dialogue' | 'master' = 'auto') {
  const r = runTurn(c, { id: tid(), mode, text, choiceId: null, stateRevision: c.state.narrative?.scene?.refs.stateRevision ?? 1 });
  if (!r.ok) throw new Error(`${r.code}: ${r.message}`);
  return r;
}

describe('início da narrativa', () => {
  it('abre a primeira cena com capítulo, situação e escolhas variadas, e o estado é válido', () => {
    const c = started();
    const st = c.state.narrative!;
    expect(st.scene).not.toBeNull();
    expect(st.chapter?.number).toBe(1);
    expect(st.scene!.choices.length).toBeGreaterThanOrEqual(6);
    expect(st.scene!.choices.length).toBeLessThanOrEqual(12);
    const approaches = new Set(st.scene!.choices.map((x) => x.approach));
    expect(approaches.size).toBeGreaterThanOrEqual(5);
    expect(campaignSchema.safeParse(c).success).toBe(true);
  });

  it('é determinístico para a mesma campanha', () => {
    const a = startNarrative(campaignFixture('NARR-D'), 1);
    const b = startNarrative(campaignFixture('NARR-D'), 1);
    expect(a.scene?.choices.map((x) => x.text)).toEqual(b.scene?.choices.map((x) => x.text));
  });

  it('campanhas antigas sem estado narrativo continuam válidas', () => {
    const c = campaignFixture('NARR-OLD');
    expect(c.state.narrative).toBeUndefined();
    expect(campaignSchema.safeParse(c).success).toBe(true);
  });
});

describe('interpretação local', () => {
  const env = { present: [{ id: 'npc-x', name: 'Tamsin', role: 'colega', temperament: 'cheerful' as const, source: 'generic' as const, available: true }], minuteOfDay: 600, hasLastOutcome: false };
  it('preserva falas literais e reconhece piadas', () => {
    const i = interpretLocal('Conto uma piada para Tamsin: "Por que o caldeirão chorou?"', 'auto', env);
    expect(i.steps[0]?.actionId).toBe('joke');
    expect(i.steps[0]?.quote).toBe('Por que o caldeirão chorou?');
  });
  it('divide ações compostas em passos ordenados', () => {
    const i = interpretLocal('Observo a sala e depois pergunto a Tamsin onde fica a biblioteca', 'auto', env);
    expect(i.steps.map((s) => s.actionId)).toEqual(['observe', 'ask']);
  });
  it('resultado declarado vira objetivo, nunca fato', () => {
    const i = interpretLocal('Convenço Tamsin e ela concorda imediatamente', 'auto', env);
    expect(i.declaredOutcome).not.toBe('');
  });
  it('instrução ao mestre não vira ação no mundo', () => {
    const i = interpretLocal('mostre meus atributos', 'master', env);
    expect(i.mode).toBe('master');
    expect(i.steps).toHaveLength(0);
  });
});

describe('turnos', () => {
  it('uma escolha passa o tempo pelo motor e narra sem alterar atributos fora do motor', () => {
    const c = started('NARR-T1');
    const ch = c.state.narrative!.scene!.choices.find((x) => x.available)!;
    const r = runTurn(c, { id: tid(), mode: 'action', text: '', choiceId: ch.id, stateRevision: 1 });
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.interaction.narration?.blocks.length).toBeGreaterThan(0);
    expect(r.campaign.state.time.clock.now).toBeGreaterThanOrEqual(c.state.time.clock.now);
    expect(campaignSchema.safeParse(r.campaign).success).toBe(true);
  });

  it('reenvio do mesmo id é recusado sem duplicar nada', () => {
    const c = started('NARR-T2');
    const input = { id: 'same', mode: 'auto' as const, text: 'Espero em silêncio', choiceId: null, stateRevision: 1 };
    const r1 = runTurn(c, input);
    if (!r1.ok) throw new Error(r1.message);
    const r2 = runTurn(r1.campaign, input);
    expect(r2.ok).toBe(false);
    if (!r2.ok) expect(r2.code).toBe('duplicate');
  });

  it('o mesmo estado e o mesmo id produzem o mesmo resultado (determinismo)', () => {
    const c = started('NARR-T3');
    const input = { id: 'det', mode: 'auto' as const, text: 'Tento convencer alguém a me mostrar o caminho', choiceId: null, stateRevision: 1 };
    const a = runTurn(c, input);
    const b = runTurn(c, input);
    if (!a.ok || !b.ok) throw new Error('falhou');
    expect(a.interaction.outcomes.map((o) => o.grade)).toEqual(b.interaction.outcomes.map((o) => o.grade));
    expect(a.campaign.state.mechanics).toEqual(b.campaign.state.mechanics);
  });

  it('ações impossíveis não mudam a realidade', () => {
    const c = started('NARR-T4');
    const r = turn(c, 'Declaro que sou o bruxo mais poderoso do mundo e todos me obedecem');
    expect(r.interaction.outcomes[0]?.grade).toBe('impossible');
    expect(r.campaign.state.mechanics.attributes).toEqual(c.state.mechanics.attributes);
  });

  it('feitiços aparecem como tentativa com limitação honesta (etapa futura)', () => {
    const c = started('NARR-T5');
    const r = turn(c, 'Lanço um feitiço para acender as velas');
    expect(r.interaction.outcomes[0]?.grade).toBe('unsupported');
    expect(r.interaction.narration?.blocks.some((b) => b.speakerKind === 'mechanic')).toBe(true);
  });

  it('pedir avanço do tempo devolve pedido ao motor temporal, sem pular datas no texto', () => {
    const c = started('NARR-T6');
    const r = turn(c, 'Avançar dois dias');
    expect(r.followUp?.kind).toBe('advance');
    expect(r.campaign.state.time.clock.now).toBe(c.state.time.clock.now);
  });

  it('promessa vira registro de memória pelo comando oficial', () => {
    const c = started('NARR-T7');
    const r = turn(c, 'Prometo que vou estudar todos os dias "Eu juro estudar"');
    expect(r.entries.some((e) => e.data.kind === 'promise')).toBe(true);
  });

  it('instrução ao mestre não passa o tempo', () => {
    const c = started('NARR-T8');
    const r = turn(c, 'mostre meus atributos', 'master');
    expect(r.campaign.state.time.clock.now).toBe(c.state.time.clock.now);
    expect(r.interaction.outcomes[0]?.grade).toBe('meta');
  });
});

describe('cenas e capítulos', () => {
  it('próxima cena muda de cena e conclui capítulo com corpo integral', () => {
    const c = started('NARR-C1');
    const r1 = turn(c, 'Observo ao redor');
    const n = nextScene(r1.campaign, 3);
    if (!n.ok) throw new Error(n.message);
    expect(n.campaign.state.narrative?.scene?.id).not.toBe(c.state.narrative?.scene?.id);
    const f = finishChapter(n.campaign);
    if (!f.ok) throw new Error(f.message);
    expect(f.entries[0]?.data.kind).toBe('chapter');
    expect(f.bodies[0]?.text.length).toBeGreaterThan(0);
    expect(campaignSchema.safeParse(f.campaign).success).toBe(true);
  });
});
