/**
 * Etapa 8 §55–§60, §110 — a linha temporal dentro do fluxo por capítulos (Nico Fieldcamp).
 * Oportunidade histórica = ponto de decisão (agir × deixar passar), resolvida pelo motor;
 * notícias viram cenas; o fluxo da 7.2 continua ("Próximo", sem duração nas escolhas).
 */
import { describe, expect, it } from 'vitest';
import { nico } from './nicoFixture';
import { runTurn } from '@/engine/narrative/turn';
import { continuePassage } from '@/engine/narrative/passage';
import { campaignSchema, type CampaignRecord } from '@/services/validation/creationSchemas';
import { historyNarratorContext, syncCampaignHistory } from '@/engine/history/narrative';

const rev = (c: CampaignRecord) => c.state.narrative?.scene?.refs.stateRevision ?? 0;
function cont(c: CampaignRecord, id: string) {
  const r = continuePassage(c, { id, stateRevision: rev(c) });
  if (!r.ok) throw new Error(`${r.code}: ${r.message}`);
  return r;
}
function choose(c: CampaignRecord, id: string, choiceId: string) {
  const r = runTurn(c, { id, mode: 'action', text: '', choiceId, stateRevision: rev(c) });
  if (!r.ok) throw new Error(`${r.code}: ${r.message}`);
  return r.campaign;
}
/** Segue a história (resolvendo a Seleção pela primeira opção) até um ponto de decisão histórico. */
function toHistorical(c0: CampaignRecord): CampaignRecord {
  let c = c0;
  for (let i = 0; i < 40; i++) {
    const p = c.state.narrative?.scene?.pendingDecision;
    if (p?.kind === 'historical') return c;
    if (p) c = choose(c, `pick-${i}`, p.choiceIds[0]!);
    else c = cont(c, `go-${i}`).campaign;
  }
  throw new Error('nenhuma oportunidade histórica apareceu');
}

describe('linha temporal no fluxo narrativo', () => {
  it('a história é criada na primeira continuação (campanhas antigas sem migração)', () => {
    const c0 = nico();
    expect(c0.state.history).toBeUndefined();
    const c = cont(c0, 'h1').campaign;
    expect(c.state.history).toBeDefined();
    expect(campaignSchema.safeParse(c).success).toBe(true);
  });

  it('a Seleção vem antes; depois, uma oportunidade real vira decisão sem rótulo de cânone', () => {
    const c = toHistorical(nico());
    expect(c.state.protagonist.education.assignedHouse).not.toBeNull();
    const scene = c.state.narrative!.scene!;
    expect(scene.pendingDecision?.beatId).toBe('hist:int.observe-scabbers');
    expect(scene.choices.length).toBe(2);
    expect(scene.choices.every((ch) => !/cânone|canon|livro/i.test(ch.text) && ch.estimatedMinutes === null)).toBe(true);
    // Nada passa por cima da decisão.
    expect(continuePassage(c, { id: 'skip', stateRevision: rev(c) }).ok).toBe(false);
  });

  it('agir resolve pelo motor e registra a intervenção; deixar passar só adia', () => {
    const c = toHistorical(nico());
    const p = c.state.narrative!.scene!.pendingDecision!;
    const acted = choose(c, 'act-1', p.choiceIds.find((x) => x.endsWith('-act'))!);
    const h = acted.state.history!;
    expect(h.interventions['int.observe-scabbers']).toBeDefined();
    expect(h.records.some((r) => r.kind === 'intervention' && r.known)).toBe(true);
    expect(acted.state.narrative!.scene!.pendingDecision).toBeNull();
    expect(campaignSchema.safeParse(acted).success).toBe(true);
    const passed = choose(c, 'pass-1', p.choiceIds.find((x) => x.endsWith('-pass'))!);
    expect(passed.state.history!.interventions['declined:int.observe-scabbers']).toBeDefined();
    expect(passed.state.history!.interventions['int.observe-scabbers']).toBeUndefined();
  });

  it('notícias entregues viram cena e memória histórica; o narrador só recebe o que o protagonista sabe', () => {
    let c = nico();
    // Leva o relógio até depois do Dia das Bruxas pela sincronização (o mundo anda sem o protagonista).
    c = { ...c, state: { ...c.state, time: { ...c.state.time, clock: { ...c.state.time.clock, now: c.state.time.clock.now + 62 * 1440 } } } };
    c = syncCampaignHistory(c).campaign;
    const delivered = c.state.history!.news.filter((n) => n.delivered);
    expect(delivered.some((n) => n.headline.length > 0)).toBe(true);
    const ctx = historyNarratorContext(c);
    expect(ctx.length).toBeGreaterThan(0);
    expect(ctx.join(' ')).not.toMatch(/horcrux|Pettigrew é o rato/i);
  });

  it('na continuação seguinte, a notícia é contada como cena e guardada na memória', () => {
    const c0 = toHistorical(nico());
    const p = c0.state.narrative!.scene!.pendingDecision!;
    let c = choose(c0, 'pass-n', p.choiceIds.find((x) => x.endsWith('-pass'))!);
    c = { ...c, state: { ...c.state, time: { ...c.state.time, clock: { ...c.state.time.clock, now: c.state.time.clock.now + 62 * 1440 } } } };
    const r = cont(c, 'news-1');
    expect(r.beats.some((b) => b.startsWith('news:'))).toBe(true);
    expect(r.entries.some((e) => e.data.kind === 'event' && e.data.category === 'historical')).toBe(true);
    expect(r.campaign.state.history!.news.some((n) => n.narrated)).toBe(true);
    expect(campaignSchema.safeParse(r.campaign).success).toBe(true);
  });
});
