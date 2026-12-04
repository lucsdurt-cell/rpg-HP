/**
 * Livros de referência importados pelo jogador (etapa 7G). Puro.
 *
 * O texto dos livros NUNCA faz parte do jogo, do repositório nem das exportações: o jogador importa
 * os próprios arquivos e eles ficam só no navegador dele. Aqui ficam a detecção do livro, a divisão
 * em trechos, os termos de pesquisa e as regras de spoiler (que livros podem ser consultados numa data).
 */
import { normalizeText } from '@/engine/memory/normalize';
import { fromWorldMinute } from '@/engine/time/calendar';

export const REFERENCE_RULES = {
  version: '0.7.3-1',
  /** Tamanho-alvo de um trecho (caracteres); parágrafos não são cortados no meio quando possível. */
  chunkChars: 1400,
  maxChunkChars: 2400,
  /** Termos guardados por trecho (os mais longos e raros primeiro). */
  termsPerChunk: 90,
  minTermLength: 4,
  /** Trechos entregues ao narrador por pedido e tamanho máximo de cada um. */
  excerpts: 2,
  excerptChars: 700,
  /** Maior arquivo aceito (caracteres). */
  maxFileChars: 4_000_000,
} as const;

export interface BookInfo {
  no: number;
  title: string;
  /** Ano em que começa o ano letivo narrado (1º de setembro). */
  schoolYear: number;
  patterns: RegExp[];
}

export const BOOKS: readonly BookInfo[] = [
  { no: 1, title: 'Harry Potter e a Pedra Filosofal', schoolYear: 1991, patterns: [/pedra filosofal/, /philosopher/, /sorcerer/] },
  { no: 2, title: 'Harry Potter e a Câmara Secreta', schoolYear: 1992, patterns: [/camara secreta/, /chamber of secrets/] },
  { no: 3, title: 'Harry Potter e o Prisioneiro de Azkaban', schoolYear: 1993, patterns: [/prisioneiro de azkaban/, /prisoner of azkaban/] },
  { no: 4, title: 'Harry Potter e o Cálice de Fogo', schoolYear: 1994, patterns: [/calice de fogo/, /calicedefogo/, /goblet of fire/] },
  { no: 5, title: 'Harry Potter e a Ordem da Fênix', schoolYear: 1995, patterns: [/ordem da fenix/, /ordem_da_f/, /order of the phoenix/] },
  { no: 6, title: 'Harry Potter e o Enigma do Príncipe', schoolYear: 1996, patterns: [/enigma do principe/, /enigma_do_pr/, /half-blood prince/] },
  { no: 7, title: 'Harry Potter e as Relíquias da Morte', schoolYear: 1997, patterns: [/reliquias da morte/, /rel_quias_da_morte/, /deathly hallows/] },
];

/** Qual dos sete livros é este arquivo (pelo nome e pelo começo do texto). `null` = não reconhecido. */
export function detectBook(fileName: string, text: string): number | null {
  const name = normalizeText(fileName).replace(/[-_.]+/g, ' ');
  const nameRaw = normalizeText(fileName);
  const head = normalizeText(text.slice(0, 20_000));
  for (const src of [name, nameRaw, head]) {
    const hit = BOOKS.find((b) => b.patterns.some((p) => p.test(src)));
    if (hit) return hit.no;
  }
  return null;
}

const STOP = new Set(
  'para pelo pela pelos pelas como mais mas muito muita muitos muitas quando onde ainda entao depois antes sobre entre isso isto esse essa esses essas este esta estes estas aquele aquela aqueles aquelas tinha tinham tambem porque disse dizer estava estavam seria seriam fazer feito foram sido havia haviam alguma algum algumas alguns nada tudo todo toda todos todas outro outra outros outras mesmo mesma voce voces dele dela deles delas nosso nossa ninguem alguem coisa coisas agora aqui sempre nunca talvez pouco pouca enquanto apenas cada qualquer eram sera estao tenho temos fosse fossem pode podia podiam olhou olhava parecia voltou'.split(' '),
);

/** Termos de pesquisa de um trecho: palavras normalizadas, sem palavras vazias, das mais longas às mais curtas. */
export function termsOf(text: string, max: number = REFERENCE_RULES.termsPerChunk): string[] {
  const seen = new Set<string>();
  for (const raw of normalizeText(text).split(/[^a-z0-9]+/)) {
    if (raw.length < REFERENCE_RULES.minTermLength || STOP.has(raw) || /^\d+$/.test(raw)) continue;
    seen.add(raw.slice(0, 30));
  }
  return [...seen].sort((a, b) => b.length - a.length).slice(0, max);
}

export interface BookChunk {
  idx: number;
  chapter: number;
  text: string;
}

const CHAPTER = /^\s*[—–-]?\s*cap[ií]tulo\b/i;

/** Divide o livro em trechos de parágrafos inteiros, contando os capítulos pelo caminho. */
export function splitBook(text: string): BookChunk[] {
  const lines = text.replace(/\r\n?/g, '\n').split('\n');
  const out: BookChunk[] = [];
  let chapter = 0;
  let buf: string[] = [];
  let size = 0;
  const flush = () => {
    const t = buf.join(' ').replace(/\s+/g, ' ').trim();
    if (t.length > 40) out.push({ idx: out.length, chapter, text: t.slice(0, REFERENCE_RULES.maxChunkChars) });
    buf = [];
    size = 0;
  };
  for (const line of lines) {
    if (CHAPTER.test(line) && line.trim().length < 80) {
      flush();
      chapter += 1;
      continue;
    }
    const l = line.trim();
    if (!l) continue;
    buf.push(l);
    size += l.length + 1;
    // Fecha o trecho num fim de frase depois do tamanho-alvo.
    if ((size >= REFERENCE_RULES.chunkChars && /[.!?…»"”]$/.test(l)) || size >= REFERENCE_RULES.maxChunkChars) flush();
  }
  flush();
  return out;
}

/**
 * Livros que o narrador pode consultar numa data da campanha: só os cujo ano letivo já começou
 * (nada do futuro). Sem cânone (sandbox), nenhum.
 */
export function allowedBooks(now: number, canonActive: boolean): number[] {
  if (!canonActive) return [];
  const d = fromWorldMinute(now);
  const k = d.year * 10000 + d.month * 100 + d.day;
  return BOOKS.filter((b) => b.schoolYear * 10000 + 901 <= k).map((b) => b.no);
}

/** Corta um trecho no tamanho de entrega, em fim de frase quando possível. */
export function clipExcerpt(text: string, max: number = REFERENCE_RULES.excerptChars): string {
  if (text.length <= max) return text;
  const cut = text.slice(0, max);
  const end = Math.max(cut.lastIndexOf('. '), cut.lastIndexOf('! '), cut.lastIndexOf('? '));
  return `${end > max * 0.5 ? cut.slice(0, end + 1) : cut}…`;
}

/**
 * Pontua trechos candidatos: cada termo da consulta vale mais quanto mais raro for entre os
 * candidatos; nomes próprios (peso 3) valem mais que palavras comuns.
 */
export function rankChunks<T extends { terms: string[] }>(candidates: readonly T[], query: ReadonlyArray<{ term: string; weight: number }>, k: number): T[] {
  if (candidates.length === 0 || query.length === 0) return [];
  const df = new Map<string, number>();
  for (const c of candidates) for (const q of query) if (c.terms.includes(q.term)) df.set(q.term, (df.get(q.term) ?? 0) + 1);
  const n = candidates.length;
  const scored = candidates.map((c) => {
    let score = 0;
    for (const q of query) if (c.terms.includes(q.term)) score += q.weight * Math.log(1 + n / (df.get(q.term) ?? 1));
    return { c, score };
  });
  return scored
    .filter((x) => x.score > 0)
    .sort((a, b) => b.score - a.score)
    .slice(0, k)
    .map((x) => x.c);
}

/** Termos da consulta a partir da cena: nomes (peso 3), lugar (peso 2) e o texto do jogador (peso 1). */
export function queryFromScene(o: { names: string[]; place: string; text: string }): { term: string; weight: number }[] {
  const out = new Map<string, number>();
  const add = (s: string, w: number) => {
    for (const t of termsOf(s, 20)) out.set(t, Math.max(out.get(t) ?? 0, w));
  };
  for (const n of o.names) add(n, 3);
  add(o.place, 2);
  add(o.text, 1);
  return [...out].map(([term, weight]) => ({ term, weight })).slice(0, 24);
}
