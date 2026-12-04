/**
 * Etapa 7.2B — passagens, pontos de decisão e a Seleção (cenário de aceitação "Nico Fieldcamp").
 * Nico é só um cenário de teste: 11 anos em 1991, nascido no Brasil, nascido-trouxa, família humilde e
 * unida, todos os atributos em 1, potencial ilimitado sem crescimento exponencial, metamorfomago e
 * legilimente natural (latentes), sem conhecimento de magia, casa indefinida.
 */
import { describe, expect, it } from 'vitest';
import { nico } from './nicoFixture';
import { startNarrative, runTurn, otherOptions, nextScene, finishChapter } from '@/engine/narrative/turn';
import { continuePassage, isContinueCommand, shouldAutoContinue } from '@/engine/narrative/passage';
import { pickHouse, sortingRequestFrom, sortingWeights } from '@/engine/narrative/decisions';
import { campaignSchema, type CampaignRecord } from '@/services/validation/creationSchemas';
import { narrativeStateSchema } from '@/services/validation/narrativeSchemas';
import { fromWorldMinute } from '@/engine/time/calendar';
import { storyView } from '@/engine/narrative/presentation';


const rev = (c: CampaignRecord) => c.state.narrative?.scene?.refs.stateRevision ?? 0;
function cont(c: CampaignRecord, id: string, maxBeats?: number) {
  const r = continuePassage(c, { id, stateRevision: rev(c), maxBeats });
  if (!r.ok) throw new Error(`${r.code}: ${r.message}`);
  return r;
}
function choose(c: CampaignRecord, id: string, choiceId: string) {
  const r = runTurn(c, { id, mode: 'action', text: '', choiceId, stateRevision: rev(c) });
  if (!r.ok) throw new Error(`${r.code}: ${r.message}`);
  return r;
}
/** Leva Nico até a Seleção (decisão pendente). */
function toSorting(c0 = nico()) {
  let c = c0;
  for (let i = 0; i < 6 && !c.state.narrative?.scene?.pendingDecision; i++) c = cont(c, `go-${i}`).campaign;
  return c;
}

describe('7.2B — Nico chega a Hogwarts e a história para na Seleção (teste 47)', () => {
  it('o cenário de teste respeita a ficha: 11 anos, atributos 1, potencial ilimitado, casa indefinida', () => {
    const c = nico();
    expect(campaignSchema.safeParse(c).success).toBe(true);
    expect(c.state.protagonist.education.assignedHouse).toBeNull();
    expect(c.settings.rules.exponentialGrowth).toBe(false);
    expect(Object.values(c.state.protagonist.attributes).every((v) => v === 1)).toBe(true);
  });

  it('encadeia acontecimentos pelo motor temporal e para no ponto de decisão, sem escolher por Nico', () => {
    const c0 = nico();
    const t0 = c0.state.time.clock.now;
    const c = toSorting(c0);
    const st = c.state.narrative!;
    expect(narrativeStateSchema.safeParse(st).success).toBe(true);
    expect(st.scene?.beatId).toBe('hog-sorting');
    expect(st.scene?.pendingDecision).toMatchObject({ kind: 'sorting', critical: true });
    expect(st.scene!.choices.length).toBeGreaterThanOrEqual(10);
    expect(st.scene!.choices.every((ch) => ch.estimatedMinutes === null)).toBe(true);
    // O tempo passou de verdade (motor temporal), até a noite do dia 1º de setembro.
    expect(c.state.time.clock.now).toBeGreaterThan(t0);
    const dt = fromWorldMinute(c.state.time.clock.now);
    expect([dt.month, dt.day]).toEqual([9, 1]);
    expect(dt.hour).toBeGreaterThanOrEqual(18);
    // A casa continua indefinida e nenhuma continuação passa por cima da decisão.
    expect(c.state.protagonist.education.assignedHouse).toBeNull();
    const again = continuePassage(c, { id: 'skip', stateRevision: rev(c) });
    expect(again.ok).toBe(false);
    expect(nextScene(c, rev(c) + 1).ok).toBe(false);
    expect(finishChapter(c).ok).toBe(false);
    expect(otherOptions(c).ok).toBe(false);
    // O texto corrido do capítulo existe e tem a Seleção como título de capítulo.
    expect(st.chapter?.title).toBe('A Seleção');
    expect(st.reading.some((b) => b.kind === 'dialogue' && b.speaker === 'Chapéu Seletor')).toBe(true);
  });

  it('a continuação é idempotente: o mesmo id não repete nada', () => {
    const c0 = nico();
    const a = cont(c0, 'same');
    const b = continuePassage(a.campaign, { id: 'same', stateRevision: rev(a.campaign) });
    expect(b.ok).toBe(false);
    expect(b.ok ? '' : b.code).toBe('duplicate');
  });

  it('pelo Expresso, a travessia do lago vem antes do saguão', () => {
    const c = toSorting(nico('hogwarts-express'));
    expect(c.state.narrative?.flags).toEqual(expect.arrayContaining(['beat:hog-boats', 'arrived', 'beat:hog-entrance-hall']));
  });
});

describe('7.2B — a Seleção e o que vem depois (teste 48)', () => {
  it('um pedido escrito é interpretado; a casa é gravada uma vez e vira decisão fundamental', () => {
    const c = toSorting();
    const r = runTurn(c, { id: 'sort-1', mode: 'action', text: 'Por favor, Lufa-Lufa.', choiceId: null, stateRevision: rev(c) });
    if (!r.ok) throw new Error(r.message);
    const house = r.campaign.state.protagonist.education.assignedHouse;
    expect(house).not.toBeNull();
    expect(r.campaign.state.narrative?.scene?.pendingDecision).toBeNull();
    expect(r.campaign.state.narrative?.flags).toEqual(expect.arrayContaining(['sorted', `house:${house}`]));
    const dec = r.entries.find((e) => e.id.startsWith('dec:'));
    expect(dec?.importance).toBe('fundamental');
    expect(r.interaction.narration?.blocks.some((b) => b.speaker === 'Chapéu Seletor')).toBe(true);
    // A fala do jogador é preservada literalmente.
    expect(r.interaction.narration?.blocks.some((b) => b.text === 'Por favor, Lufa-Lufa.')).toBe(true);
    expect(campaignSchema.safeParse(r.campaign).success).toBe(true);
  });

  it('depois da Seleção, a história segue para o banquete com a casa certa, e não há nova Seleção', () => {
    const c = toSorting();
    const r = choose(c, 'sort-2', 'dec-hog-sorting-req-ravenclaw');
    const house = r.campaign.state.protagonist.education.assignedHouse!;
    expect(shouldAutoContinue(c.state.narrative!, r.campaign.state.narrative!, r.interaction)).toBe(true);
    const p = cont(r.campaign, 'sort-2:p');
    expect(p.beats[0]).toBe('hog-feast');
    // A primeira manhã abre capítulo novo: o da Seleção foi concluído com o texto integral.
    const reading = p.bodies.map((b) => b.text).join('\n') + p.campaign.state.narrative!.reading.map((b) => b.text).join('\n');
    const label = { gryffindor: 'Grifinória', hufflepuff: 'Lufa-Lufa', ravenclaw: 'Corvinal', slytherin: 'Sonserina' }[house];
    expect(reading).toContain(`mesa da ${label}`);
    expect(reading).not.toContain('{casa}');
    // Banquete → primeira noite → primeira manhã (capítulo novo, pausa natural com os horários).
    expect(p.beats).toEqual(expect.arrayContaining(['hog-feast', 'hog-first-night']));
    let c2 = p.campaign;
    for (let i = 0; i < 3 && !c2.state.narrative?.flags.includes('school-routine'); i++) c2 = cont(c2, `m-${i}`).campaign;
    expect(c2.state.narrative?.flags).toContain('school-routine');
    expect(c2.state.narrative?.pastChapters.at(-1)?.title).toBeTruthy();
    expect(c2.state.narrative?.chapter?.title).toBe('A primeira semana');
    expect(c2.state.protagonist.education.assignedHouse).toBe(house);
  });

  it('com o Chapéu decidindo, a ficha e a preferência da criação pesam; recusar uma casa a exclui', () => {
    const c = toSorting();
    const w = sortingWeights(c, { kind: 'avoid', house: 'slytherin' });
    expect(w.slytherin).toBe(0);
    for (let i = 0; i < 20; i++) expect(pickHouse(w, i / 20)).not.toBe('slytherin');
    expect(sortingRequestFrom(null, 'qualquer uma menos sonserina')).toEqual({ kind: 'avoid', house: 'slytherin' });
    expect(sortingRequestFrom(null, 'quero grifinória')).toEqual({ kind: 'request', house: 'gryffindor' });
  });
});

describe('7.2B/D — uma semana na escola (teste 49)', () => {
  it('a semana passa por aulas, refeições e tardes, com o tempo do motor e sem duração nas escolhas', () => {
    let c = toSorting();
    c = choose(c, 'w-sort', 'dec-hog-sorting-hat').campaign;
    const seen = new Set<string>();
    let decisions = 0;
    for (let i = 0; i < 60; i++) {
      const st = c.state.narrative!;
      if (st.scene?.pendingDecision) {
        decisions++;
        const first = st.scene.choices[0]!;
        c = choose(c, `w-d${i}`, first.id).campaign;
        continue;
      }
      const r = continuePassage(c, { id: `w-${i}`, stateRevision: rev(c) });
      if (!r.ok) throw new Error(r.message);
      r.beats.forEach((b) => seen.add(b));
      c = r.campaign;
      expect(storyView(c)!.choices.every((ch) => ch.estimatedMinutes === undefined)).toBe(true);
      if (fromWorldMinute(c.state.time.clock.now).day >= 8) break;
    }
    expect(fromWorldMinute(c.state.time.clock.now).day).toBeGreaterThanOrEqual(8);
    expect([...seen]).toEqual(expect.arrayContaining(['school-breakfast', 'school-morning-class', 'school-lunch', 'school-afternoon-class', 'school-dinner']));
    expect([...seen].some((b) => b.startsWith('weekend-'))).toBe(true);
    expect(narrativeStateSchema.safeParse(c.state.narrative).success).toBe(true);
    expect(campaignSchema.safeParse(c).success).toBe(true);
    expect(decisions).toBeGreaterThanOrEqual(0);
  });
});

describe('7.2D — comando "Próximo"', () => {
  it('reconhece as variações pedidas', () => {
    for (const t of ['Próximo', 'Próx', 'Prox', 'Continue', 'Continua', 'Prossiga', 'Próximo capítulo', 'próximo.']) expect(isContinueCommand(t)).toBe(true);
    expect(isContinueCommand('Próximo passo é falar com ela')).toBe(false);
  });
});

describe('7.2B — vida em casa fora do período letivo', () => {
  it('em casa, com a família, o cotidiano também anda sem pedir escolha a cada passo', () => {
    const base = nico();
    const d = { ...base, initialContext: { ...base.initialContext, scenarioId: 'home-before-magic' as const } };
    // Mesma ficha, antes do ano letivo (julho): mora com a família.
    const c0 = { ...d, state: { ...d.state, time: { ...d.state.time, clock: { ...d.state.time.clock, now: d.state.time.clock.now - 40 * 1440 } } } };
    const c = { ...c0, state: { ...c0.state, narrative: startNarrative(c0, 1) } };
    const r = cont(c, 'home-1');
    expect(r.beats).toEqual(['home-breakfast', 'home-morning', 'home-lunch', 'home-afternoon']);
    const one = cont(c, 'home-2', 1);
    expect(one.beats).toEqual(['home-breakfast']);
    expect(one.campaign.state.narrative?.scene?.present.some((p) => p.source === 'family')).toBe(true);
  });
});

describe('7.2D — comandos naturais de tempo (teste 50)', () => {
  it('"Avance até o final do semestre mantendo minhas rotinas de estudo" vira um avanço do motor temporal', async () => {
    const { naturalAdvance } = await import('@/engine/narrative/timeCommands');
    const c = nico();
    const now = c.state.time.clock.now;
    const sem = naturalAdvance('Avance até o final do semestre mantendo minhas rotinas de estudo', now)!;
    expect(sem.keepRoutines).toBe(true);
    expect(sem.target.kind).toBe('until');
    const end = fromWorldMinute((sem.target as { at: number }).at);
    expect([end.year, end.month, end.day]).toEqual([1991, 12, 20]);
    const ferias = naturalAdvance('avance até as férias', now)!;
    expect(fromWorldMinute((ferias.target as { at: number }).at)).toMatchObject({ year: 1991, month: 12, day: 21 });
    const semana = naturalAdvance('pule para a próxima semana', now)!;
    expect(fromWorldMinute((semana.target as { at: number }).at)).toMatchObject({ month: 9, day: 2, hour: 7 });
    expect(naturalAdvance('avance cinco anos', now)?.target).toEqual({ kind: 'duration', amount: 5, unit: 'year' });
    expect(naturalAdvance('avance dois dias sem minhas rotinas', now)?.keepRoutines).toBe(false);
    expect(naturalAdvance('vou estudar feitiços', now)).toBeNull();
  });

  it('o pedido escrito na história vira um avanço confirmado pelo motor temporal, nunca pelo texto', () => {
    let c = toSorting();
    c = choose(c, 'adv-sort', 'dec-hog-sorting-hat').campaign;
    const r = runTurn(c, { id: 'adv-1', mode: 'auto', text: 'Avance até o final do semestre mantendo minhas rotinas de estudo', choiceId: null, stateRevision: rev(c) });
    if (!r.ok) throw new Error(r.message);
    expect(r.followUp?.kind).toBe('advance');
    expect(r.followUp?.request.keepRoutines).toBe(true);
    // O relógio não mudou no turno: quem passa o tempo é o motor temporal, depois.
    expect(r.campaign.state.time.clock.now).toBe(c.state.time.clock.now);
  });
});

describe('7.2E — memória e continuidade (teste 52)', () => {
  it('fatos críticos, resumo hierárquico e "não repetir" chegam ao narrador; a compactação preserva os fatos', async () => {
    const { continuityFor } = await import('@/engine/narrative/continuity');
    const { buildNarrationRequest } = await import('@/engine/narrative/aiContext');
    const { compactNarrationRequest } = await import('@/engine/ai/compactContext');
    const before = toSorting();
    const f0 = continuityFor(before);
    expect(f0.fatos.some((x) => x.startsWith('Casa: ainda não definida'))).toBe(true);
    expect(f0.fatos.some((x) => x.startsWith('Decisão pendente'))).toBe(true);
    const r = choose(before, 'cont-1', 'dec-hog-sorting-req-hufflepuff');
    let c = cont(r.campaign, 'cont-1:p').campaign;
    c = cont(c, 'cont-2').campaign;
    const f = continuityFor(c);
    const house = c.state.protagonist.education.assignedHouse!;
    expect(f.fatos.some((x) => x.includes('Casa: ') && !x.includes('ainda não'))).toBe(true);
    expect(f.fatos).toEqual(expect.arrayContaining(['Já aconteceu: já passou pela Seleção.']));
    expect(f.resumo.some((x) => x.startsWith('Capítulo 1'))).toBe(true);
    expect(f.naoRepetir.length).toBeGreaterThan(0);
    // Pedido de narração de uma ação: os fatos vão junto e sobrevivem à compactação para 4096 tokens.
    const t = runTurn(c, { id: 'cont-3', mode: 'action', text: 'observo o salão com calma', choiceId: null, stateRevision: rev(c) });
    if (!t.ok) throw new Error(t.message);
    const req = buildNarrationRequest(t.campaign, t.interaction)!;
    expect(req.payload.continuidade?.length).toBeGreaterThan(2);
    const small = compactNarrationRequest(req, { contextWindow: 1200, outputTokens: 300, maxMemories: 2, maxRecent: 2, situationChars: 200, memoryChars: 200, safety: 0.9 });
    expect(small.request.payload.continuidade).toEqual(req.payload.continuidade);
    expect(house).toBeTruthy();
  });
});

describe('7.2I — liberdade do jogador (teste 51)', () => {
  it('na Seleção, o jogador pode escrever qualquer coisa; instruções ao mestre não resolvem a decisão', () => {
    const c = toSorting();
    const meta = runTurn(c, { id: 'free-1', mode: 'master', text: 'mostre meus atributos', choiceId: null, stateRevision: rev(c) });
    if (!meta.ok) throw new Error(meta.message);
    expect(meta.campaign.state.narrative?.scene?.pendingDecision?.kind).toBe('sorting');
    expect(meta.campaign.state.protagonist.education.assignedHouse).toBeNull();
    const odd = runTurn(meta.campaign, { id: 'free-2', mode: 'action', text: 'Fico em silêncio e encaro a mesa dos professores', choiceId: null, stateRevision: rev(meta.campaign) });
    if (!odd.ok) throw new Error(odd.message);
    expect(odd.campaign.state.protagonist.education.assignedHouse).not.toBeNull();
  });

  it('numa cena de acontecimento, ações livres (absurdas, sair, estudar) são resolvidas pelo motor', () => {
    let c = toSorting();
    c = choose(c, 'f-sort', 'dec-hog-sorting-hat').campaign;
    c = cont(c, 'f-p1').campaign;
    for (const [i, text] of ['Faço uma reverência para a lareira', 'Vou para a biblioteca', 'Estudo por uma hora'].entries()) {
      const r = runTurn(c, { id: `f-${i}`, mode: 'action', text, choiceId: null, stateRevision: rev(c) });
      if (!r.ok) throw new Error(`${text}: ${r.message}`);
      expect(r.interaction.outcomes.length).toBeGreaterThan(0);
      c = r.campaign;
    }
    expect(narrativeStateSchema.safeParse(c.state.narrative).success).toBe(true);
  });
});

describe('7.2I — desempenho e limites (teste 53, sem números inventados)', () => {
  it('um mês de passagens mantém janelas limitadas e o estado válido', () => {
    let c = toSorting();
    c = choose(c, 'm-sort', 'dec-hog-sorting-hat').campaign;
    const t0 = Date.now();
    let passages = 0;
    for (let i = 0; i < 400 && fromWorldMinute(c.state.time.clock.now).month < 10; i++) {
      const sc = c.state.narrative!.scene!;
      if (sc.pendingDecision) {
        c = choose(c, `m-d${i}`, sc.choices.at(-1)!.id).campaign;
        continue;
      }
      const r = continuePassage(c, { id: `m-${i}`, stateRevision: rev(c), maxBeats: 6 });
      if (!r.ok) throw new Error(r.message);
      c = r.campaign;
      passages++;
    }
    const st = c.state.narrative!;
    expect(fromWorldMinute(c.state.time.clock.now).month).toBe(10);
    expect(st.reading.length).toBeLessThanOrEqual(800);
    expect(st.chapter!.bodyLines.length).toBeLessThanOrEqual(1500);
    expect(st.processed.length).toBeLessThanOrEqual(300);
    expect(st.pastChapters.length).toBeGreaterThanOrEqual(4);
    expect(c.state.time.appointments.length).toBeLessThanOrEqual(400);
    expect(campaignSchema.safeParse(c).success).toBe(true);
    // Medição real desta execução (registrada em docs/TESTS.md; não é meta de desempenho).
    console.warn(`[7.2I] ${passages} passagens até 1º/10; ${Date.now() - t0} ms; estado narrativo ${JSON.stringify(st).length} caracteres.`);
  });
});
