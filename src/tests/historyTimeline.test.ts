/**
 * Etapa 8 — linha temporal dinâmica: casos de aceitação (§94–§112) sobre o cenário Nico Fieldcamp.
 * Todos os testes usam o motor puro; nenhum toca em campanha real.
 */
import { describe, expect, it } from 'vitest';
import { HISTORY_EVENTS } from '@/data/history/events';
import { INTERVENTIONS } from '@/data/history/interventions';
import { ARTIFACT_INSTANCES, GOALS, META_KNOWLEDGE_KEYS, TRACKED_PEOPLE } from '@/data/history/world';
import { executeHistoryCommand } from '@/engine/history/commands';
import { syncHistory } from '@/engine/history/core';
import { validateDefinitions } from '@/engine/history/validate';
import { atomCount, dependencyCount, EVENT_BY_ID } from '@/engine/history/registry';
import { historyStateSchema } from '@/services/validation/historySchemas';
import type { HistoricalEventDefinition } from '@/types/history';
import { act, alive, at, out, runTo, setup, st } from './historyHelpers';

const BOOK_EVENTS = HISTORY_EVENTS.filter((e) => e.continuity === 'books' && e.implementation === 'modeled');
const WORLD = { people: new Set(TRACKED_PEOPLE.map((p) => p.id)), artifacts: new Set(ARTIFACT_INSTANCES.map((a) => a.id)), goals: new Set(GOALS.map((g) => g.id)) };
const HAPPENED = ['completed', 'altered', 'replaced', 'in-progress'];

/** Sementes conhecidas para o sorteio da investigação do rato (determinístico). */
function seedFor(outcome: 'canon' | 'pettigrew-escapes'): string {
  for (let i = 1; i < 60; i++) {
    let s = runTo(setup({ seed: `S${i}` }), 1991, 10, 1);
    s = act(s, { type: 'intervene', at: at(1991, 10, 1), interventionId: 'int.observe-scabbers', result: 'success' });
    s = act(s, { type: 'intervene', at: at(1991, 10, 1), interventionId: 'int.report-scabbers', result: 'success' });
    s = runTo(s, 1991, 10, 2);
    if (out(s, 'hist.scabbers-investigated') === outcome) return `S${i}`;
  }
  throw new Error('nenhuma semente');
}

describe('biblioteca canônica', () => {
  it('definições válidas: sem ids repetidos, referências quebradas, ciclos nem ressurreições', () => {
    expect(validateDefinitions(HISTORY_EVENTS, INTERVENTIONS, WORLD)).toEqual([]);
    expect(HISTORY_EVENTS.length).toBeGreaterThanOrEqual(70);
    expect(dependencyCount()).toBeGreaterThan(200);
    expect(HISTORY_EVENTS.reduce((s, e) => s + atomCount(e.conditions), 0)).toBeGreaterThan(200);
  });

  it('detecta dependências inválidas (§111)', () => {
    const bad: HistoricalEventDefinition[] = [
      { ...EVENT_BY_ID.get('hist.troll-1991')!, id: 'x.a', causes: ['x.b'] },
      { ...EVENT_BY_ID.get('hist.troll-1991')!, id: 'x.b', causes: ['x.a'], conditions: { k: 'alive', who: 'char.ninguem', dep: 'participant' } },
      { ...EVENT_BY_ID.get('hist.troll-1991')!, id: 'x.c', window: { earliest: { year: 2000 }, latest: { year: 1990 }, precision: 'year' }, causes: ['x.zzz'] },
      { ...EVENT_BY_ID.get('hist.troll-1991')!, id: 'x.c' },
    ];
    const issues = validateDefinitions(bad, [], WORLD).join('\n');
    expect(issues).toMatch(/Causa circular/);
    expect(issues).toMatch(/pessoa não acompanhada char\.ninguem/);
    expect(issues).toMatch(/janela termina antes de começar/);
    expect(issues).toMatch(/causa desconhecida x\.zzz/);
    expect(issues).toMatch(/id duplicado/);
  });

  it('o cânone global é imutável (§87)', () => {
    expect(Object.isFrozen(HISTORY_EVENTS)).toBe(true);
    expect(Object.isFrozen(EVENT_BY_ID.get('hist.cedric-death')!.consequences[0]!.effects)).toBe(true);
    expect(() => {
      (EVENT_BY_ID.get('hist.cedric-death') as { name: string }).name = 'outro';
    }).toThrow();
  });
});

describe('§95 preservação do cânone sem intervenção', () => {
  const s = runTo(setup({ config: { naturalVariance: false } }), 2020);
  it('todos os acontecimentos modelados dos livros acontecem como no original', () => {
    const off = BOOK_EVENTS.filter((e) => s.h.events[e.id]!.status !== 'completed' || s.h.events[e.id]!.outcome !== 'canon').map((e) => `${e.id}:${s.h.events[e.id]!.status}`);
    expect(off).toEqual([]);
    expect(s.h.divergences).toEqual([]);
  });
  it('mortes e fatos de referência nas datas certas', () => {
    expect(alive(s, 'char.cedric-diggory')).toBe(false);
    expect(new Date(0).getTime()).toBe(0);
    for (const [who, year] of [['char.cedric-diggory', 1995], ['char.sirius-black', 1996], ['char.albus-dumbledore', 1997], ['char.fred-weasley', 1998], ['char.tom-riddle', 1998]] as const) {
      expect(alive(s, who)).toBe(false);
      expect(s.h.people[who]!.diedAt! >= at(year) && s.h.people[who]!.diedAt! < at(year + 1)).toBe(true);
    }
    expect(alive(s, 'char.harry-potter')).toBe(true);
    expect(s.h.artifacts['inst.riddle-diary']!.state).toBe('destroyed');
    expect(s.h.facts['war.second']).toBe('ended');
  });
  it('anterior ao início = referência (preCampaign), sem notícia nem conhecimento do protagonista', () => {
    const potters = s.h.events['hist.potters-killed']!;
    expect(potters.preCampaign).toBe(true);
    expect(s.h.records.filter((r) => r.preCampaign).every((r) => !r.known)).toBe(true);
    expect(s.h.news.every((n) => n.deliverAt >= s.h.initializedAt)).toBe(true);
  });
  it('estado resultante válido no esquema', () => {
    expect(historyStateSchema.safeParse(s.h).success).toBe(true);
  });
});

describe('variação natural (modo dinâmico)', () => {
  it('é determinística por semente, pequena e desligável', () => {
    const results = Array.from({ length: 40 }, (_, i) => out(runTo(setup({ seed: `V${i}` }), 1994, 9), 'hist.world-cup-1994'));
    const varied = results.filter((r) => r === 'bulgaria-wins').length;
    expect(varied).toBeGreaterThan(0);
    expect(varied).toBeLessThan(20);
    expect(out(runTo(setup({ seed: 'V1' }), 1994, 9), 'hist.world-cup-1994')).toBe(results[1]);
    const off = Array.from({ length: 40 }, (_, i) => out(runTo(setup({ seed: `V${i}`, config: { naturalVariance: false } }), 1994, 9), 'hist.world-cup-1994'));
    expect(off.every((r) => r === 'canon')).toBe(true);
  });
});

describe('§96 pequena mudança fica pequena', () => {
  it('observar o rato só muda o que o protagonista suspeita', () => {
    let s = runTo(setup(), 1991, 10, 1);
    s = act(s, { type: 'intervene', at: at(1991, 10, 1), interventionId: 'int.observe-scabbers', result: 'success' });
    s = runTo(s, 2000);
    expect(s.h.knowledge.some((k) => k.holderId === s.ctx.self.id && k.key === 'pettigrew-is-scabbers' && k.belief === 'suspicion')).toBe(true);
    expect(BOOK_EVENTS.every((e) => s.h.events[e.id]!.status === 'completed' || EVENT_BY_ID.get(e.id)!.window.earliest.year > 2000)).toBe(true);
    expect(s.h.divergences).toEqual([]);
  });
  it('falhar não muda nada além do registro da tentativa', () => {
    let s = runTo(setup(), 1991, 10, 1);
    s = act(s, { type: 'intervene', at: at(1991, 10, 1), interventionId: 'int.observe-scabbers', result: 'failure' });
    expect(s.h.knowledge.some((k) => k.holderId === s.ctx.self.id && k.key === 'pettigrew-is-scabbers')).toBe(false);
    expect(s.h.records.at(-1)!.kind).toBe('intervention');
  });
});

describe('§97 Sirius inocentado → efeito borboleta', () => {
  it('Pettigrew capturado: Sirius livre, sem fuga, sem retorno, Cedrico vivo', () => {
    let s = runTo(setup({ seed: seedFor('canon') }), 1991, 10, 1);
    s = act(s, { type: 'intervene', at: at(1991, 10, 1), interventionId: 'int.observe-scabbers', result: 'success' });
    s = act(s, { type: 'intervene', at: at(1991, 10, 1), interventionId: 'int.report-scabbers', result: 'success' });
    s = runTo(s, 2000);
    expect(st(s, 'hist.scabbers-investigated')).toBe('completed');
    expect(st(s, 'hist.sirius-exonerated')).toBe('completed');
    expect(s.h.people['char.sirius-black']!.legal).toBe('exonerated');
    expect(s.h.people['char.peter-pettigrew']!.legal).toBe('imprisoned');
    expect(HAPPENED).not.toContain(st(s, 'hist.sirius-escape'));
    expect(HAPPENED).not.toContain(st(s, 'hist.voldemort-return'));
    expect(HAPPENED).not.toContain(st(s, 'hist.cedric-death'));
    expect(alive(s, 'char.cedric-diggory')).toBe(true);
    expect(alive(s, 'char.sirius-black')).toBe(true);
    expect(s.h.goals['goal.voldemort-return']!.status).toBe('active');
    expect(s.h.facts['voldemort.state']).not.toBe('embodied');
    const kinds = new Set(s.h.divergences.map((d) => `${d.kind}:${d.subject}`));
    expect(kinds.has('survival:char.cedric-diggory')).toBe(true);
    expect(kinds.has('original:hist.sirius-exonerated')).toBe(true);
    // Memória causal (§84): o registro do inocentamento aponta para a investigação.
    const ex = s.h.records.find((r) => r.eventId === 'hist.sirius-exonerated' && r.kind === 'event')!;
    const inv = s.h.records.find((r) => r.eventId === 'hist.scabbers-investigated' && r.kind === 'event')!;
    expect(ex.causes).toContain(inv.id);
  });
  it('se o rato foge, a história segue outro caminho — sem forçar o cânone nem impedir à força', () => {
    let s = runTo(setup({ seed: seedFor('pettigrew-escapes') }), 1991, 10, 1);
    s = act(s, { type: 'intervene', at: at(1991, 10, 1), interventionId: 'int.observe-scabbers', result: 'success' });
    s = act(s, { type: 'intervene', at: at(1991, 10, 1), interventionId: 'int.report-scabbers', result: 'success' });
    s = runTo(s, 2000);
    expect(out(s, 'hist.scabbers-investigated')).toBe('pettigrew-escapes');
    expect(s.h.facts['pettigrew.disguise']).toBe('fled');
    expect(HAPPENED).not.toContain(st(s, 'hist.sirius-exonerated'));
    expect(s.h.people['char.sirius-black']!.legal).not.toBe('exonerated');
  });
});

describe('§98 objeto destruído não volta', () => {
  it('diário destruído em 1992: sem Câmara, e nada recria o objeto', () => {
    let s = runTo(setup(), 1992, 1, 10);
    const bad = executeHistoryCommand(s.h, { type: 'artifact', operationId: 'd0', at: at(1992, 1, 10), id: 'inst.riddle-diary', change: 'destroy', means: 'reducto' }, s.ctx, 'test');
    expect(bad.ok).toBe(false);
    s = act(s, { type: 'artifact', at: at(1992, 1, 10), id: 'inst.riddle-diary', change: 'destroy', means: 'fiendfyre' });
    s = runTo(s, 1999);
    expect(HAPPENED).not.toContain(st(s, 'hist.diary-planted'));
    expect(HAPPENED).not.toContain(st(s, 'hist.chamber-1992'));
    expect(s.h.artifacts['inst.riddle-diary']!.state).toBe('destroyed');
    const again = executeHistoryCommand(s.h, { type: 'artifact', operationId: 'd2', at: at(1999), id: 'inst.riddle-diary', change: 'transfer', to: 'char.lucius-malfoy' }, s.ctx, 'test');
    expect(again.ok).toBe(false);
  });
});

describe('§99 sobrevivência', () => {
  it('Cedrico avisado não vai junto ao cemitério; o retorno ainda acontece', () => {
    let s = runTo(setup(), 1995, 5, 2);
    s = act(s, { type: 'learn', at: at(1995, 5, 2), holderId: 'self', key: 'cup-portkey', belief: 'suspicion', via: 'cena' });
    s = act(s, { type: 'intervene', at: at(1995, 5, 2), interventionId: 'int.warn-cedric', result: 'success' });
    s = runTo(s, 1995, 7, 1);
    expect(alive(s, 'char.cedric-diggory')).toBe(true);
    expect(st(s, 'hist.voldemort-return')).toBe('completed');
    expect(s.h.divergences.some((d) => d.kind === 'survival' && d.subject === 'char.cedric-diggory')).toBe(true);
  });
});

describe('§100 morte alternativa', () => {
  it('Dumbledore morre em 1993: nada que dependa dele acontece, e ele não volta', () => {
    let s = runTo(setup(), 1993, 3, 1);
    s = act(s, { type: 'person-death', at: at(1993, 3, 1), who: 'char.albus-dumbledore', cause: 'Teste de morte alternativa.' });
    s = runTo(s, 1999);
    expect(alive(s, 'char.albus-dumbledore')).toBe(false);
    expect(HAPPENED).not.toContain(st(s, 'hist.dumbledore-death'));
    expect(['impossible', 'unresolved', 'prevented']).toContain(st(s, 'hist.dumbledore-death'));
    expect(s.h.divergences.some((d) => d.kind === 'death' && d.subject === 'char.albus-dumbledore')).toBe(true);
    const twice = executeHistoryCommand(s.h, { type: 'person-death', operationId: 'pd2', at: at(1999), who: 'char.albus-dumbledore', cause: 'x' }, s.ctx, 'test');
    expect(twice.ok).toBe(false);
  });
});

describe('§101 protagonista ausente', () => {
  it('fora do mundo bruxo: a história segue igual e nenhuma notícia chega', () => {
    const away = runTo(setup({ self: { reachable: false, atSchool: false, schoolId: 'none', schoolYear: null } }), 2000);
    const home = runTo(setup(), 2000);
    for (const e of HISTORY_EVENTS) expect(away.h.events[e.id]!.status).toBe(home.h.events[e.id]!.status);
    expect(away.h.news).toEqual([]);
    expect(home.h.news.length).toBeGreaterThan(5);
  });
});

describe('§102–§103 conhecimento e spoilers', () => {
  it('o protagonista não herda o que o jogador sabe; notícias viram testemunho, nunca prova', () => {
    const s = runTo(setup(), 2000);
    const mine = s.h.knowledge.filter((k) => k.holderId === s.ctx.self.id);
    expect(mine.some((k) => (META_KNOWLEDGE_KEYS as readonly string[]).includes(k.key))).toBe(false);
    expect(mine.every((k) => k.belief !== 'confirmed' && k.belief !== 'evidence')).toBe(true);
    // Segredos nunca viram notícia (§47).
    const secretIds = new Set(HISTORY_EVENTS.filter((e) => e.visibility === 'secret').map((e) => e.id));
    expect(s.h.news.every((n) => !secretIds.has(s.h.records.find((r) => r.id === n.recordId)?.eventId ?? ''))).toBe(true);
    expect(s.h.records.filter((r) => r.known).every((r) => r.visibility !== 'secret' || r.kind === 'intervention')).toBe(true);
  });
  it('conhecimento prévio autorizado só dá suspeitas', () => {
    const s = setup({ config: { priorKnowledge: 'authorized' } });
    const mine = s.h.knowledge.filter((k) => k.holderId === s.ctx.self.id);
    expect(mine.length).toBe(META_KNOWLEDGE_KEYS.length);
    expect(mine.every((k) => k.belief === 'suspicion')).toBe(true);
  });
  it('contar a alguém degrada a crença; mortos não aprendem', () => {
    let s = runTo(setup(), 1996, 7, 1);
    s = act(s, { type: 'learn', at: at(1996, 7, 1), holderId: 'self', key: 'horcrux-theory', belief: 'evidence', via: 'cena' });
    s = act(s, { type: 'share', at: at(1996, 7, 1), fromId: 'self', toIds: ['char.ron-weasley', 'char.sirius-black'], key: 'horcrux-theory', via: 'conversa' });
    const ron = s.h.knowledge.find((k) => k.holderId === 'char.ron-weasley' && k.key === 'horcrux-theory');
    expect(ron?.belief).toBe('testimony');
    expect(s.h.knowledge.some((k) => k.holderId === 'char.sirius-black' && k.key === 'horcrux-theory')).toBe(false);
  });
});

describe('§104 isolamento, ramificação e idempotência', () => {
  it('a sincronização nunca altera a entrada; ramos não se contaminam', () => {
    const base = runTo(setup(), 1991, 10, 1);
    const snapshot = JSON.stringify(base.h);
    const a = act(base, { type: 'intervene', at: at(1991, 10, 1), interventionId: 'int.observe-scabbers', result: 'success' });
    const b = runTo(base, 1999);
    expect(JSON.stringify(base.h)).toBe(snapshot);
    expect(a.h.knowledge.length).toBeGreaterThan(base.h.knowledge.length);
    expect(b.h.knowledge.some((k) => k.key === 'pettigrew-is-scabbers' && k.holderId === b.ctx.self.id)).toBe(false);
  });
  it('mesma semente + mesmas decisões = mesmo resultado; sincronizar em partes = de uma vez', () => {
    const once = runTo(setup(), 1999);
    let parts = setup();
    for (let y = 1991; y <= 1998; y++) for (const m of [3, 6, 9, 12]) parts = runTo(parts, y, m, 15);
    parts = runTo(parts, 1999);
    for (const e of HISTORY_EVENTS) {
      expect([e.id, parts.h.events[e.id]!.status, parts.h.events[e.id]!.at]).toEqual([e.id, once.h.events[e.id]!.status, once.h.events[e.id]!.at]);
    }
    expect(parts.h.records.length).toBe(once.h.records.length);
  });
  it('operação repetida é rejeitada; sincronizar de novo não muda nada', () => {
    const s = runTo(setup(), 1992);
    const r1 = executeHistoryCommand(s.h, { type: 'learn', operationId: 'op-x', at: at(1992), holderId: 'self', key: 'k', belief: 'rumor', via: 'v' }, s.ctx, 'test');
    expect(r1.ok).toBe(true);
    const r2 = executeHistoryCommand(r1.ok ? r1.state : s.h, { type: 'learn', operationId: 'op-x', at: at(1992), holderId: 'self', key: 'k', belief: 'rumor', via: 'v' }, s.ctx, 'test');
    expect(r2.ok).toBe(false);
    const again = syncHistory(s.h, { now: at(1992), seed: s.ctx.seed, self: s.ctx.self });
    expect(again.state).toBe(s.h);
  });
});

describe('§90 limites da IA e das origens', () => {
  it('a IA não mata, não destrói, não aprende por conta própria; só cria acontecimentos pequenos', () => {
    const s = runTo(setup(), 1992);
    for (const cmd of [
      { type: 'person-death', operationId: 'ai1', at: at(1992), who: 'char.harry-potter', cause: 'x' },
      { type: 'artifact', operationId: 'ai2', at: at(1992), id: 'inst.riddle-diary', change: 'destroy', means: 'fiendfyre' },
      { type: 'learn', operationId: 'ai3', at: at(1992), holderId: 'self', key: 'k', belief: 'confirmed', via: 'ia' },
      { type: 'intervene', operationId: 'ai4', at: at(1992), interventionId: 'int.observe-scabbers', result: 'success' },
    ]) expect(executeHistoryCommand(s.h, cmd, s.ctx, 'ai').ok).toBe(false);
    const big = executeHistoryCommand(s.h, { type: 'original-event', operationId: 'ai5', at: at(1992), title: 'Guerra', text: '', scale: 'national', visibility: 'public', participants: [], causes: [], known: true }, s.ctx, 'ai');
    expect(big.ok).toBe(false);
    const small = executeHistoryCommand(s.h, { type: 'original-event', operationId: 'ai6', at: at(1992), title: 'Discussão no corredor', text: 'Dois alunos discutem.', scale: 'interpersonal', visibility: 'local', participants: ['char.draco-malfoy'], causes: [], known: true }, s.ctx, 'ai');
    expect(small.ok).toBe(true);
    const ghost = executeHistoryCommand(runTo(s, 1998, 6).h, { type: 'original-event', operationId: 'ai7', at: at(1998, 6), title: 'Conversa', text: '', scale: 'interpersonal', visibility: 'local', participants: ['char.fred-weasley'], causes: [], known: true }, s.ctx, 'ai');
    expect(ghost.ok).toBe(false);
  });
  it('o resultado de um teste só vem do motor', () => {
    const s = runTo(setup(), 1991, 10, 1);
    const r = executeHistoryCommand(s.h, { type: 'intervene', operationId: 'p1', at: at(1991, 10, 1), interventionId: 'int.observe-scabbers', result: 'success' }, s.ctx, 'player');
    expect(r.ok).toBe(false);
  });
  it('correção preserva o original (§85)', () => {
    let s = runTo(setup(), 1992);
    s = act(s, { type: 'original-event', at: at(1992), title: 'Briga no Salão', text: 'Versão errada.', scale: 'local', visibility: 'local', participants: [], causes: [], known: true });
    const id = s.h.records.at(-1)!.id;
    s = act(s, { type: 'correction', at: at(1992), recordId: id, reason: 'Detalhe errado', text: 'Versão certa.' });
    expect(s.h.records.find((r) => r.id === id)!.text).toBe('Versão errada.');
    expect(s.h.records.at(-1)!.corrects).toBe(id);
  });
});

describe('§54 modos e alterações iniciais', () => {
  it('Sirius julgado em 1981: começa livre, e a fuga de Azkaban nunca acontece', () => {
    const s0 = setup({ alterations: ['alt.sirius-tried-1981'] });
    expect(s0.issues).toEqual([]);
    expect(s0.h.people['char.sirius-black']!.legal).toBe('exonerated');
    const s = runTo(s0, 1996);
    expect(HAPPENED).not.toContain(st(s, 'hist.sirius-escape'));
    expect(s.h.divergences.some((d) => d.kind === 'initial')).toBe(true);
  });
  it('alteração desconhecida é recusada; modo rígido não aceita intervenções', () => {
    expect(setup({ alterations: ['alt.nao-existe'] }).issues.length).toBe(1);
    const strict = runTo(setup({ mode: 'strict' }), 1991, 10, 1);
    const r = executeHistoryCommand(strict.h, { type: 'intervene', operationId: 'st1', at: at(1991, 10, 1), interventionId: 'int.observe-scabbers', result: 'success' }, strict.ctx, 'test');
    expect(r.ok).toBe(false);
  });
  it('sandbox: o cânone posterior ao início não é agendado', () => {
    const s = runTo(setup({ mode: 'sandbox' }), 1999);
    expect(st(s, 'hist.potters-killed')).toBe('completed');
    expect(st(s, 'hist.voldemort-return')).toBe('potential');
  });
  it('mudar o modo só antes de qualquer acontecimento vivido', () => {
    const s = setup();
    const ok = executeHistoryCommand(s.h, { type: 'set-config', operationId: 'm1', at: s.h.initializedAt, patch: { mode: 'alternate' } }, s.ctx, 'player');
    expect(ok.ok).toBe(true);
    const lived = runTo(s, 1992);
    const no = executeHistoryCommand(lived.h, { type: 'set-config', operationId: 'm2', at: at(1992), patch: { mode: 'strict' } }, lived.ctx, 'player');
    expect(no.ok).toBe(false);
    const cmp = executeHistoryCommand(lived.h, { type: 'set-config', operationId: 'm3', at: at(1992), patch: { compareWithCanon: true } }, lived.ctx, 'player');
    expect(cmp.ok).toBe(true);
  });
});
