/**
 * Aceitação da etapa 9 (§163–§190): autonomia dos NPCs, relações, romance, conhecimento,
 * rumores, promessas, efeito borboleta, isolamento, resolução e salvamentos antigos.
 * Tudo determinístico (sem Math.random); números de desempenho só em `socialPerformance.test.ts`.
 */
import { describe, expect, it } from 'vitest';
import { advance, at, edge, nicoSorted, social } from './socialHelpers';
import { nico } from './nicoFixture';
import { executeHistoryCommand } from '@/engine/history/commands';
import { beliefOf } from '@/engine/history/conditions';
import { historyCtx } from '@/engine/history/context';
import { syncCampaignHistory } from '@/engine/history/narrative';
import { executeSocialCommand } from '@/engine/npc/commands';
import { protagonistContext, syncCampaignSocial } from '@/engine/npc/context';
import { believe, beliefLevel, fadeMemories, remember, startRumor, spreadRumors } from '@/engine/npc/knowledge';
import { socialBeat, socialNarratorContext } from '@/engine/npc/narrative';
import { attitude, categoriesOf, weeklyDrift } from '@/engine/npc/relationships';
import { answerAskOut, canDate, romanceBlock } from '@/engine/npc/romance';
import { composeLine } from '@/engine/dialogue/compose';
import { NPC_ACTIVITY_BY_ID } from '@/data/npc/activities';
import { NPC_PROFILES } from '@/data/npc/profiles';
import { diaryView, npcSheet } from '@/engine/npc/view';
import type { AttributeId } from '@/types/creationEnums';
import { campaignSchema, type CampaignRecord } from '@/services/validation/creationSchemas';
import { socialStateSchema, type SocialEdge, type SocialState } from '@/services/validation/socialSchemas';

const HERMIONE = 'char.hermione-granger';
const RON = 'char.ron-weasley';
const FRED = 'char.fred-weasley';
const GEORGE = 'char.george-weasley';

const base = nicoSorted();
const week = advance(base, at(1991, 9, 8));
const month = advance(week, at(1991, 10, 1));
const selfId = base.state.protagonist.id;

const S = (c: CampaignRecord): SocialState => c.state.social!;

describe('Nico Fieldcamp (§163) e campanhas antigas', () => {
  it('o cenário de Nico não exige vida social pronta: a camada nasce na data atual, sem passado inventado', () => {
    const c = nico();
    expect(c.state.social).toBeUndefined();
    const r = syncCampaignSocial(c);
    expect(r.initialized).toBe(true);
    const s = r.campaign.state.social!;
    expect(s.initializedAt).toBe(c.state.time.clock.now);
    expect(s.events).toHaveLength(0);
    // Nico não é protagonista obrigatório: nenhum id fixo de Nico no estado social.
    expect(JSON.stringify(s)).not.toContain('Fieldcamp');
    expect(s.selfId).toBe(c.state.protagonist.id);
  });

  it('salvamentos antigos (sem `social`) continuam válidos e ganham a camada só ao sincronizar', () => {
    const c = nico();
    expect(campaignSchema.safeParse(c).success).toBe(true);
    const synced = syncCampaignSocial(c).campaign;
    expect(campaignSchema.safeParse(synced).success).toBe(true);
    // Recarregar sem avançar o relógio não muda nada (idempotente).
    const again = syncCampaignSocial(synced);
    expect(again.campaign).toBe(synced);
  });

  it('é determinístico: mesma semente → mesmo mundo; outra semente → outras escolhas', () => {
    // O id do protagonista é único por campanha; o resto do mundo tem de ser idêntico.
    const norm = (c: CampaignRecord) => JSON.stringify(S(c)).replaceAll(c.state.protagonist.id, 'SELF');
    const a = advance(nicoSorted(), at(1991, 9, 8));
    expect(norm(a)).toBe(norm(week));
    const b = advance(nicoSorted('gryffindor', 'OUTRA-SEMENTE'), at(1991, 9, 8));
    expect(JSON.stringify(S(b).npcs[HERMIONE]?.hours)).not.toBe(JSON.stringify(S(week).npcs[HERMIONE]?.hours));
  });
});

describe('Autonomia básica (§164, §180)', () => {
  it('em uma semana, NPCs agem sozinhos: atividades, rotinas, objetivos, lugares e interações', () => {
    const s = S(week);
    const active = Object.values(s.npcs).filter((n) => n.level === 'detailed' || n.level === 'intermediate');
    expect(active.length).toBeGreaterThan(20);
    const acted = active.filter((n) => n.last && Object.keys(n.hours).length >= 2);
    expect(acted.length / active.length).toBeGreaterThan(0.8);
    expect(active.filter((n) => n.goals.some((g) => g.status === 'active')).length / active.length).toBeGreaterThan(0.8);
    // Rotinas: alunos têm aulas (compromisso obrigatório) além do tempo livre.
    expect(s.npcs[HERMIONE]!.hours['npc.class']).toBeGreaterThan(10);
    const places = new Set(active.map((n) => n.last?.place).filter(Boolean));
    expect(places.size).toBeGreaterThanOrEqual(2);
    // Interações entre NPCs (sem o protagonista).
    const npcContacts = s.edges.filter((e) => e.from !== selfId && e.to !== selfId && e.lastContact > s.initializedAt);
    expect(npcContacts.length).toBeGreaterThan(20);
  });

  it('com o protagonista ausente por um mês, as vidas seguem e nada força encontros', () => {
    const s = S(month);
    expect(s.events.length).toBeGreaterThan(S(week).events.length);
    const npcEdgesChanged = s.edges.filter((e) => e.from !== selfId && e.to !== selfId && e.lastContact > at(1991, 9, 20));
    expect(npcEdgesChanged.length).toBeGreaterThan(20);
    // Sem nenhuma ação de Nico, nenhuma relação dele com NPCs ganhou intimidade.
    for (const e of s.edges.filter((x) => x.from === selfId || x.to === selfId)) expect(e.dims.intimacy ?? 0).toBe(0);
  });

  it('cada decisão tem explicação ligada a fatores de utilidade (personalidade, objetivo, necessidades…)', () => {
    const why = S(week).npcs[HERMIONE]!.last!.why ?? '';
    expect(why).toMatch(/pesaram mais/);
  });
});

describe('Progressão independente (§165, §178)', () => {
  it('Hermione estuda sem o protagonista e só conhece o que de fato praticou', () => {
    const s = S(month);
    const h = s.npcs[HERMIONE]!;
    expect(h.knowledge.length).toBeGreaterThan(0);
    const studied = new Set<string>();
    for (const id of Object.keys(h.hours)) {
      const a = NPC_ACTIVITY_BY_ID.get(id);
      if (a?.subject) studied.add(a.subject);
    }
    // Matérias das aulas também contam como estudadas (compromissos da rotina).
    for (const k of h.knowledge) expect(k.theory + k.practice).toBeGreaterThan(0);
    expect(h.knowledge.some((k) => studied.has(k.subject))).toBe(true);
    expect(h.knowledge.find((k) => k.subject === 'pocoes-avancadas')).toBeUndefined();
  });

  it('ganhos diferem conforme rotina e personalidade (ninguém evolui igual)', () => {
    const s0 = S(base);
    const s = S(month);
    const gain = (id: string, a: AttributeId) => (s.npcs[id]!.attrs[a] ?? 0) - (s0.npcs[id]?.attrs[a] ?? s.npcs[id]!.attrs[a] ?? 0);
    expect(gain(HERMIONE, 'intelligence')).toBeGreaterThan(0);
    expect(gain(HERMIONE, 'intelligence')).not.toBe(gain(RON, 'intelligence'));
    // Sem atividade física, nenhuma agilidade nasce do nada.
    const h = s.npcs[HERMIONE]!;
    if (!h.hours['npc.exercise'] && !h.hours['npc.flying']) expect(gain(HERMIONE, 'agility')).toBe(0);
  });

  it('Fred e Jorge: projeto de logros segue sem o protagonista, sem resultado de invenção inventado', () => {
    const s = S(month);
    const f = s.npcs[FRED]!;
    const g = s.npcs[GEORGE]!;
    expect((f.hours['npc.invent'] ?? 0) + (g.hours['npc.invent'] ?? 0)).toBeGreaterThan(0);
    const goals = [f, g].flatMap((n) => n.goals).filter((x) => x.id === 'goal.joke-products');
    expect(goals.length).toBe(2);
    expect(Math.max(...goals.map((x) => x.progress))).toBeGreaterThan(0);
    expect(edge(s, FRED, GEORGE)!.lastContact).toBeGreaterThan(s.initializedAt);
    expect(s.events.some((e) => /inventou|produto pronto|à venda/i.test(e.text))).toBe(false);
  });
});

describe('Relações (§167–§170, §176)', () => {
  it('amizade não chega ao máximo por repetição trivial (rendimento decrescente + teto semanal)', () => {
    let c = week;
    for (let i = 0; i < 30; i++) c = social(c, { type: 'interact', npcId: RON, kind: 'chat' }).c;
    const e = edge(S(c), RON, selfId)!;
    expect(e.dims.affinity ?? 0).toBeLessThan(15);
    expect(e.dims.trust ?? 0).toBeLessThan(10);
    expect(e.weekGain).toBeLessThanOrEqual(8.01);
  });

  it('convivência gradual em semanas diferentes aproxima de verdade e deixa memórias', () => {
    let c = week;
    const kinds = ['chat', 'study-together', 'play', 'help', 'joke'] as const;
    for (let w = 0; w < 8; w++) {
      c = advance(c, at(1991, 9, 9) + w * 7 * 1440);
      for (const k of kinds) c = social(c, { type: 'interact', npcId: RON, kind: k }).c;
    }
    const e = edge(S(c), RON, selfId)!;
    expect(e.dims.familiarity ?? 0).toBeGreaterThan(20);
    expect(e.dims.affinity ?? 0).toBeGreaterThan(10);
    expect(S(c).npcs[RON]!.memories.some((m) => m.about.includes(selfId))).toBe(true);
    expect(categoriesOf(e)).not.toContain('enemy');
  });

  it('assimetria: A→B e B→A são registros diferentes e podem divergir', () => {
    let c = week;
    for (const k of ['tease', 'tease', 'argue'] as const) c = social(c, { type: 'interact', npcId: RON, kind: k }).c;
    const s = S(c);
    const ronView = edge(s, RON, selfId)!;
    const mine = edge(s, selfId, RON)!;
    expect(ronView).not.toBe(mine);
    expect(ronView.dims.resentment ?? 0).toBeGreaterThan(mine.dims.resentment ?? 0);
  });

  it('rivalidade acadêmica gera respeito e competição, não inimizade automática', () => {
    let c = week;
    for (let w = 0; w < 4; w++) {
      c = advance(c, at(1991, 9, 9) + w * 7 * 1440);
      c = social(c, { type: 'interact', npcId: HERMIONE, kind: 'compete' }).c;
      c = social(c, { type: 'interact', npcId: HERMIONE, kind: 'study-together' }).c;
    }
    const e = edge(S(c), HERMIONE, selfId)!;
    expect((e.dims.rivalry ?? 0) + (e.dims.respect ?? 0)).toBeGreaterThan(0);
    expect(categoriesOf(e)).not.toContain('enemy');
  });

  it('promessa quebrada pesa na confiança; desculpas reparam em parte, nunca de imediato', () => {
    let c = week;
    for (let w = 0; w < 6; w++) {
      c = advance(c, at(1991, 9, 9) + w * 7 * 1440);
      for (const k of ['help', 'chat'] as const) c = social(c, { type: 'interact', npcId: RON, kind: k }).c;
    }
    const trustBefore = edge(S(c), RON, selfId)!.dims.trust ?? 0;
    const attBefore = attitude(edge(S(c), RON, selfId));
    expect(trustBefore).toBeGreaterThan(5);
    const p = social(c, { type: 'promise', npcId: RON, text: 'Ajudar no dever de Poções', importance: 3, dueDays: null });
    c = p.c;
    const promiseId = S(c).promises.at(-1)!.id;
    c = social(c, { type: 'resolve-promise', promiseId, outcome: 'broken', justification: 'Esqueci' }).c;
    const trustAfter = edge(S(c), RON, selfId)!.dims.trust ?? 0;
    expect(trustAfter).toBeLessThan(trustBefore);
    const attAfter = attitude(edge(S(c), RON, selfId));
    expect(attAfter).toBeLessThan(attBefore);
    c = social(c, { type: 'interact', npcId: RON, kind: 'apologize' }).c;
    const repaired = attitude(edge(S(c), RON, selfId));
    expect(repaired).toBeGreaterThan(attAfter);
    expect(edge(S(c), RON, selfId)!.dims.trust ?? 0).toBeLessThan(trustBefore);
    // Resolver de novo é recusado; promessas não expiram sozinhas.
    expect(social(c, { type: 'resolve-promise', promiseId, outcome: 'kept', justification: '' }).ok).toBe(false);
  });

  it('memória prolongada: um vínculo de anos sobrevive a um longo afastamento', () => {
    const e: SocialEdge = { from: 'a', to: 'b', dims: { familiarity: 90, affection: 70, trust: 65, comfort: 60 }, tags: [], bond: 55, since: 0, lastContact: 0, week: 0, weekGain: 0, weekCounts: {} };
    for (let w = 1; w <= 104; w++) weeklyDrift(e, w * 7 * 1440);
    expect(e.dims.familiarity ?? 0).toBeGreaterThan(40);
    expect(e.dims.affection ?? 0).toBeGreaterThan(30);
    const inst = structuredClone(S(week).npcs[RON]!);
    remember(inst, { id: 'm-long', at: 0, kind: 'milestone', about: [selfId], text: 'Uma noite inesquecível', importance: 90, valence: 60 });
    fadeMemories(inst, 24);
    expect(inst.memories.find((m) => m.id === 'm-long')?.clarity ?? 0).toBeGreaterThan(0);
  });
});

describe('Romance e adequação etária (§171–§173)', () => {
  const p = (age: number | null, role = 'student', availability: 'open' | 'reserved' | 'not-applicable' = 'open') => ({ age, role, availability });
  it('Nico (11 anos) não tem opção romântica: pedido recusado pela regra, não pelo NPC', () => {
    const r = social(week, { type: 'ask-out', npcId: HERMIONE });
    expect(r.ok).toBe(false);
  });
  it('bloqueios absolutos: idade, adulto-menor, autoridade, família', () => {
    expect(romanceBlock(p(11), p(11), [], [], true)).toBe('too-young');
    expect(romanceBlock(p(30, 'worker'), p(16), [], [], true)).toBe('adult-minor');
    expect(romanceBlock(p(40, 'teacher'), p(19, 'student'), [], [], true)).toBe('authority');
    expect(romanceBlock(p(20), p(22), ['sibling'], ['sibling'], true)).toBe('family');
    expect(romanceBlock(p(null), p(22), [], [], true)).toBe('unknown-age');
    expect(romanceBlock(p(24, 'worker'), p(26, 'worker'), [], [], true)).toBeNull();
    expect(romanceBlock(p(24, 'worker'), p(26, 'worker'), [], [], false)).toBe('disabled');
    expect(canDate(p(13), p(13))).toBe(false);
  });
  it('consentimento vem dos sentimentos de quem recebe; atributos não garantem nada', () => {
    expect(answerAskOut(undefined)).toBe('decline');
    const cold: SocialEdge = { from: 'b', to: 'a', dims: { familiarity: 80, affection: 60, trust: 60 }, tags: [], bond: 40, since: 0, lastContact: 0, week: 0, weekGain: 0, weekCounts: {} };
    expect(answerAskOut(cold)).toBe('decline');
    expect(answerAskOut({ ...cold, dims: { ...cold.dims, romance: 70, trust: 70 } })).toBe('accept');
  });
});

describe('Conhecimento, rumores e efeito borboleta (§174, §175, §179)', () => {
  it('quem descobre algo não espalha automaticamente; contar é transmissão válida e individual', () => {
    const h = structuredClone(S(week).npcs[HERMIONE]!);
    const r = structuredClone(S(week).npcs[RON]!);
    believe(h, 'secret.test', 'belief', at(1991, 9, 8), 'descobriu', null);
    expect(beliefLevel(h, 'secret.test')).toBe('belief');
    expect(beliefLevel(r, 'secret.test')).toBeNull();
    // Nico não pode contar o que não sabe.
    expect(social(week, { type: 'tell', npcId: HERMIONE, key: 'pettigrew-is-scabbers' }).ok).toBe(false);
  });

  it('rumor falso se espalha pelas relações reais, com credibilidade e distinção de verdade', () => {
    const s = structuredClone(S(month));
    const rumor = startRumor(s, { key: 'rumor.test', text: 'Dizem que o lago congelou em setembro', origin: RON, truth: false, credibility: 55, about: [], at: at(1991, 10, 1) });
    let heard = 0;
    for (let d = 0; d < 14; d++) {
      heard += spreadRumors(s, {
        seed: 'T', day: d, now: at(1991, 10, 1) + d * 1440,
        edgesFrom: (id) => s.edges.filter((e) => e.from === id),
        traitsOf: () => ({ sociability: 80, prudence: 20 }) as never,
        reachable: () => true,
        onLearn: () => {},
      });
    }
    expect(heard).toBeGreaterThan(0);
    expect(rumor.truth).toBe(false);
    expect(new Set(rumor.holders.map((h) => h.level)).size).toBeGreaterThanOrEqual(1);
    expect(rumor.holders.every((h) => s.edges.some((e) => e.to === h.id) || h.id === RON)).toBe(true);
  });

  it('efeito borboleta: Hermione, sabendo da suspeita, age sozinha e a linha temporal registra', () => {
    let c = week;
    const hc = historyCtx(c);
    const learn = executeHistoryCommand(c.state.history!, { type: 'learn', operationId: 'bf-learn', at: c.state.time.clock.now, holderId: 'self', key: 'pettigrew-is-scabbers', belief: 'testimony', via: 'teste' }, hc, 'test');
    expect(learn.ok).toBe(true);
    if (!learn.ok) return;
    c = { ...c, state: { ...c.state, history: learn.state } };
    const told = social(c, { type: 'tell', npcId: HERMIONE, key: 'pettigrew-is-scabbers' });
    expect(told.ok).toBe(true);
    c = told.c;
    expect(beliefOf({ h: c.state.history!, self: historyCtx(c).self }, HERMIONE, 'pettigrew-is-scabbers')).not.toBeNull();
    // Ron não sabe: ninguém recebe a informação de graça.
    expect(beliefOf({ h: c.state.history!, self: historyCtx(c).self }, RON, 'pettigrew-is-scabbers')).toBeNull();
    c = advance(c, at(1992, 6, 1));
    const s = S(c);
    const acted = s.historyActions['npcact.hermione-reports-scabbers'];
    expect(acted).toBeDefined();
    expect(c.state.history!.interventions['npc:npcact.hermione-reports-scabbers']).toBeDefined();
    expect(beliefOf({ h: c.state.history!, self: historyCtx(c).self }, 'char.minerva-mcgonagall', 'pettigrew-is-scabbers')).not.toBeNull();
  });

  it('campanha só com o cânone mantém zero divergências causadas por NPCs', () => {
    const interventions = Object.keys(month.state.history?.interventions ?? {});
    expect(interventions.filter((k) => k.startsWith('npc:'))).toHaveLength(0);
    expect(Object.keys(S(month).historyActions)).toHaveLength(0);
  });
});

describe('Disponibilidade, IA e isolamento (§177, §183)', () => {
  it('não dá para interagir com quem está longe (alunos na escola não alcançam adultos de fora)', () => {
    const r = social(week, { type: 'interact', npcId: 'char.arthur-weasley', kind: 'chat' });
    expect(r.ok).toBe(false);
  });

  it('a IA só consulta: relações nunca mudam por texto gerado', () => {
    const r = executeSocialCommand(S(week), { type: 'interact', operationId: 'ai-1', at: week.state.time.clock.now, npcId: RON, kind: 'chat' }, { self: protagonistContext(week), seed: week.seed, history: week.state.history ?? null, historySelf: historyCtx(week).self, startAt: historyCtx(week).startAt }, 'ai');
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.code).toBe('forbidden-for-ai');
  });

  it('operações repetidas não duplicam (idempotência por operationId)', () => {
    const ctx = { self: protagonistContext(week), seed: week.seed, history: week.state.history ?? null, historySelf: historyCtx(week).self, startAt: historyCtx(week).startAt };
    const cmd = { type: 'interact', operationId: 'dup-1', at: week.state.time.clock.now, npcId: RON, kind: 'chat' };
    const a = executeSocialCommand(S(week), cmd, ctx, 'player');
    expect(a.ok).toBe(true);
    if (!a.ok) return;
    const b = executeSocialCommand(a.state, cmd, ctx, 'player');
    expect(b.ok).toBe(false);
  });

  it('duas campanhas com os mesmos personagens não se misturam', () => {
    let a = week;
    let b = advance(nicoSorted('gryffindor', 'CAMPANHA-B'), at(1991, 9, 8));
    for (let i = 0; i < 3; i++) a = social(a, { type: 'interact', npcId: RON, kind: 'help' }).c;
    for (let i = 0; i < 3; i++) b = social(b, { type: 'interact', npcId: RON, kind: 'argue' }).c;
    const ea = edge(S(a), RON, a.state.protagonist.id)!;
    const eb = edge(S(b), RON, b.state.protagonist.id)!;
    expect(ea.dims.resentment ?? 0).toBeLessThan(eb.dims.resentment ?? 0);
    expect(S(a).npcs[RON]).not.toBe(S(b).npcs[RON]);
    // A campanha original continua intacta.
    expect(edge(S(week), RON, selfId)?.dims.resentment ?? 0).toBe(0);
  });
});

describe('Resolução, persistência e recuperação (§184, §186, §188)', () => {
  it('mudar a resolução preserva identidade, relações, conhecimento e acontecimentos', () => {
    let c = social(month, { type: 'set-config', patch: { npcDetailedSimulation: 'minimal', npcSimulationResolution: 'light' } }).c;
    const before = S(c).npcs[HERMIONE]!;
    const edgesBefore = S(c).edges.filter((e) => e.from === HERMIONE).length;
    c = advance(c, at(1991, 10, 15));
    const mid = S(c).npcs[HERMIONE]!;
    expect(mid.id).toBe(before.id);
    expect(mid.memories.length).toBeGreaterThanOrEqual(Math.min(1, before.memories.length));
    expect(mid.knowledge.length).toBeGreaterThanOrEqual(before.knowledge.length);
    expect(S(c).edges.filter((e) => e.from === HERMIONE).length).toBeGreaterThanOrEqual(edgesBefore - 2);
    c = social(c, { type: 'set-config', patch: { npcDetailedSimulation: 'relevance_based', npcSimulationResolution: 'adaptive' } }).c;
    c = advance(c, at(1991, 10, 22));
    expect(S(c).npcs[HERMIONE]!.level).toBe('detailed');
    expect(S(c).events.length).toBeGreaterThanOrEqual(S(month).events.length);
  });

  it('um ano letivo: estado válido no esquema, progressão, objetivos, memórias e relatórios', () => {
    const y = advance(month, at(1992, 7, 1));
    const s = S(y);
    expect(socialStateSchema.safeParse(s).success).toBe(true);
    expect(campaignSchema.safeParse(y).success).toBe(true);
    expect(s.npcs[HERMIONE]!.goals.some((g) => g.progress > 0)).toBe(true);
    expect(s.reports.length).toBeGreaterThan(0);
    expect(s.reports.at(-1)!.mode).toBe('weekly');
  });

  it('recuperação: sincronizar de novo o mesmo instante não duplica nada', () => {
    const again = syncCampaignSocial(month).campaign;
    expect(again).toBe(month);
    const viaHistory = syncCampaignSocial(syncCampaignHistory(month).campaign).campaign;
    expect(S(viaHistory).events.length).toBe(S(month).events.length);
  });
});

describe('Narrativa, falas e spoilers (§181, §182, §189)', () => {
  it('falas variam por voz, intenção e relação — não só pelo nome', () => {
    const voices = NPC_PROFILES.filter((p) => p.detail === 'rich').map((p) => p.voice);
    const texts = new Set(voices.map((v, i) => composeLine({ intent: 'greet', voice: v, mood: 0, attitude: 0, listenerName: 'Nico', topic: null, knows: true, seed: `v${i}` }).text));
    expect(texts.size).toBeGreaterThanOrEqual(3);
    const v = voices[0]!;
    const warm = composeLine({ intent: 'share', voice: v, mood: 50, attitude: 70, listenerName: 'Nico', topic: null, knows: true, seed: 'x' });
    const cold = composeLine({ intent: 'share', voice: v, mood: -50, attitude: -60, listenerName: 'Nico', topic: null, knows: true, seed: 'x' });
    expect(warm.text).not.toBe(cold.text);
    expect(composeLine({ intent: 'explain', voice: v, mood: 0, attitude: 0, listenerName: 'Nico', topic: 'x', knows: false, seed: 'x' }).factors).toContain('não-sabe');
  });

  it('a cena social tem escolhas sem duração exibida e sem rótulo de certo/errado', () => {
    const c = week;
    const s = S(c);
    const beat = socialBeat(c, { id: 'prop-test', at: c.state.time.clock.now, kind: 'invite', npcId: RON, text: 'Rony pergunta se você quer jogar xadrez.', expiresAt: c.state.time.clock.now + 4320, resolved: false }, 'common-room', 'school');
    expect(beat.decision?.options).toHaveLength(2);
    for (const o of beat.decision!.options) expect(o.text).not.toMatch(/min|hora|certo|errad/i);
    expect(s.npcs[RON]).toBeDefined();
  });

  it('o narrador e as fichas não recebem números ocultos nem conhecimento privado por padrão', () => {
    const lines = socialNarratorContext(week, ['npc:ron-weasley', 'npc:hermione-granger']);
    expect(lines.length).toBe(2);
    for (const l of lines) expect(l).not.toMatch(/\d/);
    const sheet = npcSheet(S(week), HERMIONE, protagonistContext(week), week.state.time.clock.now)!;
    expect(sheet.why).toBeNull();
    expect(sheet.beliefs).toHaveLength(0);
    expect(sheet.memoriesAboutYou).toHaveLength(0);
    expect(sheet.dims.every((d) => d.value === null)).toBe(true);
    // O diário social só mostra o que o protagonista presenciou ou soube.
    const known = S(month).events.filter((e) => e.knownBySelf).length;
    expect(diaryView(S(month), 10_000).length).toBe(known);
  });
});
