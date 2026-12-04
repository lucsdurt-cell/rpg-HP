/**
 * Etapa 7G — livros de referência importados pelo jogador. Os textos de teste são SINTÉTICOS:
 * nenhum trecho das obras entra no repositório.
 */
import 'fake-indexeddb/auto';
import { afterEach, describe, expect, it } from 'vitest';
import { allowedBooks, clipExcerpt, detectBook, queryFromScene, rankChunks, splitBook, termsOf } from '@/engine/reference/books';
import { deleteAllReferenceBooks, deleteReferenceBook, excerptsForScene, findExcerpts, importBookText, listReferenceBooks } from '@/services/reference/actions';
import { ReferenceDatabase } from '@/services/reference/referenceDb';
import { minuteOfDate } from '@/engine/time/calendar';
import { compactNarrationRequest } from '@/engine/ai/compactContext';
import { buildNarrationRequest } from '@/engine/narrative/aiContext';

function fakeBook(title: string, chapters = 6, topic = 'lanterna') {
  const parts = [title, 'Sumário'];
  for (let c = 1; c <= chapters; c++) {
    parts.push(`CAPÍTULO ${c}`);
    for (let p = 0; p < 30; p++)
      parts.push(`Parágrafo ${p} do capítulo ${c}. A guardiã Zelinda carregava a ${topic} pelo corredor de pedra, contando passos e portas. Ninguém respondia ao chamado na torre norte. O vento batia nas janelas altas do castelo imaginário.`);
  }
  return parts.join('\n');
}

const db = () => new ReferenceDatabase(`ref-test-${Math.random()}`);

describe('Livros de referência — regras puras', () => {
  it('reconhece o livro pelo nome do arquivo ou pelo começo do texto', () => {
    expect(detectBook('j-k-rowling-1-harry-potter-e-a-pedra-filosofal.pdf.txt', '')).toBe(1);
    expect(detectBook('Harry_Potter_e_o_enigma_do_Pr_ncipe.txt', '')).toBe(6);
    expect(detectBook('04-ocalicedefogo.pdf.txt', '')).toBe(4);
    expect(detectBook('livro.txt', 'HARRY POTTER E A CÂMARA SECRETA\nSumário')).toBe(2);
    expect(detectBook('qualquer.txt', 'um texto sem título conhecido')).toBeNull();
  });

  it('divide em trechos de parágrafos inteiros e conta capítulos', () => {
    const chunks = splitBook(fakeBook('Livro de teste'));
    expect(chunks.length).toBeGreaterThan(5);
    expect(Math.max(...chunks.map((c) => c.chapter))).toBe(6);
    for (const c of chunks) expect(c.text.length).toBeLessThanOrEqual(2400);
  });

  it('só permite livros cujo ano letivo já começou; nenhum no sandbox', () => {
    expect(allowedBooks(minuteOfDate({ year: 1991, month: 8, day: 31 }), true)).toEqual([]);
    expect(allowedBooks(minuteOfDate({ year: 1991, month: 9, day: 1 }), true)).toEqual([1]);
    expect(allowedBooks(minuteOfDate({ year: 1994, month: 12, day: 25 }), true)).toEqual([1, 2, 3, 4]);
    expect(allowedBooks(minuteOfDate({ year: 2000, month: 1, day: 1 }), true)).toEqual([1, 2, 3, 4, 5, 6, 7]);
    expect(allowedBooks(minuteOfDate({ year: 1995, month: 1, day: 1 }), false)).toEqual([]);
  });

  it('pontua por termos raros e nomes, e corta trechos em fim de frase', () => {
    const cands = [
      { id: 'a', terms: termsOf('Zelinda guarda a torre com a lanterna') },
      { id: 'b', terms: termsOf('a torre do castelo') },
      { id: 'c', terms: termsOf('outra coisa qualquer') },
    ];
    const top = rankChunks(cands, queryFromScene({ names: ['Zelinda'], place: 'torre', text: '' }), 2);
    expect(top.map((x) => x.id)).toEqual(['a', 'b']);
    expect(clipExcerpt('Primeira frase. Segunda frase bem mais longa que continua.', 25)).toBe('Primeira frase.…');
  });
});

describe('Livros de referência — armazenamento local', () => {
  afterEach(async () => {
    await deleteAllReferenceBooks();
  });

  it('importa, lista, consulta respeitando os livros permitidos e remove', async () => {
    const d = db();
    const r1 = await importBookText('j-k-rowling-1-harry-potter-e-a-pedra-filosofal.txt', fakeBook('Pedra', 6, 'lanterna'), null, d);
    const r3 = await importBookText('livro3.txt', fakeBook('Outro', 6, 'ampulheta'), 3, d);
    expect(r1.ok && r3.ok).toBe(true);
    expect((await listReferenceBooks(d)).map((b) => b.no)).toEqual([1, 3]);
    const q = queryFromScene({ names: ['Zelinda'], place: '', text: 'ampulheta' });
    expect((await findExcerpts(q, [1], 2, d)).every((t) => !t.includes('ampulheta'))).toBe(true);
    expect((await findExcerpts(q, [1, 3], 2, d)).some((t) => t.includes('ampulheta'))).toBe(true);
    expect(await findExcerpts(q, [], 2, d)).toEqual([]);
    await deleteReferenceBook(3, d);
    expect((await listReferenceBooks(d)).map((b) => b.no)).toEqual([1]);
    expect(await d.chunks.where('no').equals(3).count()).toBe(0);
  });

  it('recusa arquivos não reconhecidos ou curtos demais', async () => {
    const d = db();
    expect((await importBookText('x.txt', 'texto qualquer', null, d)).ok).toBe(false);
    expect((await importBookText('x.txt', 'curto\nCAPÍTULO 1\nfim.', 1, d)).ok).toBe(false);
  });

  it('sem livros, a cena não recebe trechos (e nunca lança)', async () => {
    const c = { settings: { rules: { canonFidelity: 'balanced' } }, state: { time: { clock: { now: minuteOfDate({ year: 1995, month: 1, day: 1 }) } } } };
    expect(await excerptsForScene(c, { names: ['Zelinda'], place: '', text: '' })).toEqual([]);
  });
});

describe('Livros de referência — contexto do narrador', () => {
  it('os trechos entram como dado não confiável e são os primeiros a sair na compactação', async () => {
    const { nico } = await import('./nicoFixture');
    const { continuePassage } = await import('@/engine/narrative/passage');
    const { runTurn } = await import('@/engine/narrative/turn');
    let c = nico();
    const r = continuePassage(c, { id: 'p1', stateRevision: 0, maxBeats: 1 });
    if (r.ok) c = r.campaign;
    const sc = c.state.narrative?.scene;
    const choice = sc?.choices.find((x) => x.available);
    const t = runTurn(c, { id: 't1', mode: 'action', text: '', choiceId: choice?.id ?? null, stateRevision: sc?.refs.stateRevision ?? 0 });
    expect(t.ok).toBe(true);
    if (!t.ok) return;
    const it2 = t.campaign.state.narrative?.scene?.interactions.at(-1);
    expect(it2).toBeTruthy();
    if (!it2) return;
    const req = buildNarrationRequest(t.campaign, it2, [], ['Trecho sintético A.', 'Trecho sintético B.']);
    expect(req?.payload.dados_nao_confiaveis.trechos_de_referencia).toEqual(['Trecho sintético A.', 'Trecho sintético B.']);
    if (!req) return;
    const small = compactNarrationRequest(req, { contextWindow: 600, outputTokens: 100, maxMemories: 4, maxRecent: 3, situationChars: 400, memoryChars: 200, safety: 0.9 });
    expect(small.dropped).toContain('trechos dos livros');
  });
});
