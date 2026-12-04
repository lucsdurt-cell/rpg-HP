/**
 * Ações dos livros de referência (etapa 7G). Componentes chamam só estas funções, nunca o Dexie.
 */
import { BOOKS, REFERENCE_RULES, allowedBooks, clipExcerpt, detectBook, queryFromScene, rankChunks, splitBook, termsOf } from '@/engine/reference/books';
import { REFERENCE_SCHEMA_VERSION, referenceDb, type ReferenceBookRow, type ReferenceDatabase } from './referenceDb';

export type ImportResult = { ok: true; book: ReferenceBookRow } | { ok: false; message: string };

export async function importBookText(fileName: string, text: string, forcedNo: number | null = null, db: ReferenceDatabase = referenceDb()): Promise<ImportResult> {
  if (!text.trim()) return { ok: false, message: `"${fileName}" está vazio.` };
  if (text.length > REFERENCE_RULES.maxFileChars) return { ok: false, message: `"${fileName}" é grande demais para um livro (${Math.round(text.length / 1e6)} milhões de caracteres).` };
  const no = forcedNo ?? detectBook(fileName, text);
  const info = BOOKS.find((b) => b.no === no);
  if (!info) return { ok: false, message: `Não reconheci qual livro é "${fileName}". Escolha o livro na lista e importe de novo.` };
  const chunks = splitBook(text);
  if (chunks.length < 20) return { ok: false, message: `"${fileName}" tem pouco texto para ser um livro inteiro.` };
  const book: ReferenceBookRow = {
    no: info.no,
    title: info.title,
    fileName: fileName.slice(0, 200),
    chars: text.length,
    chunks: chunks.length,
    chapters: Math.max(...chunks.map((c) => c.chapter)),
    importedAt: new Date().toISOString(),
    schemaVersion: REFERENCE_SCHEMA_VERSION,
  };
  await db.transaction('rw', db.books, db.chunks, async () => {
    await db.chunks.where('no').equals(info.no).delete();
    await db.chunks.bulkPut(chunks.map((c) => ({ id: `${info.no}:${c.idx}`, no: info.no, idx: c.idx, chapter: c.chapter, text: c.text, terms: termsOf(c.text) })));
    await db.books.put(book);
  });
  return { ok: true, book };
}

export async function listReferenceBooks(db: ReferenceDatabase = referenceDb()): Promise<ReferenceBookRow[]> {
  return (await db.books.toArray()).sort((a, b) => a.no - b.no);
}

export async function deleteReferenceBook(no: number, db: ReferenceDatabase = referenceDb()): Promise<void> {
  await db.transaction('rw', db.books, db.chunks, async () => {
    await db.chunks.where('no').equals(no).delete();
    await db.books.delete(no);
  });
}

export async function deleteAllReferenceBooks(db: ReferenceDatabase = referenceDb()): Promise<void> {
  await db.transaction('rw', db.books, db.chunks, async () => {
    await db.chunks.clear();
    await db.books.clear();
  });
}

/**
 * Trechos mais relevantes para a cena, só dos livros permitidos (sem spoiler). Devolve texto curto,
 * que entra no contexto do narrador como DADO não confiável.
 */
export async function findExcerpts(
  query: ReadonlyArray<{ term: string; weight: number }>,
  allowed: readonly number[],
  k: number = REFERENCE_RULES.excerpts,
  db: ReferenceDatabase = referenceDb(),
): Promise<string[]> {
  if (allowed.length === 0 || query.length === 0) return [];
  const hits = await db.chunks.where('terms').anyOf(query.map((q) => q.term)).distinct().toArray();
  const ok = new Set(allowed);
  const top = rankChunks(hits.filter((h) => ok.has(h.no)), query, k);
  return top.map((c) => clipExcerpt(c.text));
}

/**
 * Trechos para a cena atual de uma campanha (ou `[]` se não houver livros, se o cânone estiver
 * desligado ou se nada for permitido na data). Nunca lança: falhas do banco viram lista vazia.
 */
export async function excerptsForScene(
  c: { settings: { rules: { canonFidelity: string } }; state: { time: { clock: { now: number } } } },
  scene: { names: string[]; place: string; text: string },
  k: number = REFERENCE_RULES.excerpts,
): Promise<string[]> {
  try {
    const allowed = allowedBooks(c.state.time.clock.now, c.settings.rules.canonFidelity !== 'sandbox');
    if (allowed.length === 0) return [];
    const db = referenceDb();
    if ((await db.books.count()) === 0) return [];
    return await findExcerpts(queryFromScene(scene), allowed, k, db);
  } catch {
    return [];
  }
}
