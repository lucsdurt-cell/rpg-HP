/**
 * Biblioteca (etapa 10, §81–§92). Pura.
 *
 * A pesquisa só mostra o que o protagonista pode ver: obras da Seção Reservada só aparecem pelo
 * título depois de uma autorização assinada (antes, a busca informa apenas que há obras reservadas
 * sobre o tema). Ler não concede conhecimento por si: o livro entra num plano de estudo e melhora o
 * material (recursos/qualidade do treino); o ganho real vem do motor da etapa 3.
 */
import { SchoolRules } from '@/data/rules/schoolRules';
import { LIBRARY_BOOKS, BOOK_BY_ID, type LibraryBook } from '@/data/school/library';
import type { SchoolState } from '@/services/validation/schoolSchemas';

const norm = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();

export const hasPermission = (s: SchoolState, bookId: string) => s.library.permissions.some((p) => p.bookId === bookId);
export const activeLoans = (s: SchoolState) => s.library.loans.filter((l) => l.returned === null);

export interface SearchResult {
  books: LibraryBook[];
  /** Obras reservadas que combinam com a busca mas não podem ser listadas (só a contagem genérica). */
  restrictedHidden: boolean;
}

export function searchLibrary(s: SchoolState, query: string): SearchResult {
  const words = norm(query).split(/\s+/).filter((w) => w.length >= 3);
  const score = (b: LibraryBook) => {
    const hay = norm([b.title, b.author, b.summary, ...b.keywords, b.subjectId ?? ''].join(' '));
    return words.reduce((n, w) => n + (hay.includes(w) ? 1 : 0), 0);
  };
  const hits = LIBRARY_BOOKS.map((b) => ({ b, n: words.length ? score(b) : 0 })).filter((x) => x.n > 0).sort((a, b) => b.n - a.n || a.b.title.localeCompare(b.b.title));
  const visible = hits.filter((x) => !x.b.restricted || hasPermission(s, x.b.id)).map((x) => x.b).slice(0, SchoolRules.library.searchResults);
  const restrictedHidden = hits.some((x) => x.b.restricted && !hasPermission(s, x.b.id));
  return { books: visible, restrictedHidden };
}

export function borrowProblem(s: SchoolState, bookId: string): string | null {
  const b = BOOK_BY_ID.get(bookId);
  if (!b) return 'Livro inexistente no acervo.';
  if (b.restricted && !hasPermission(s, bookId)) return 'Obra da Seção Reservada: exige autorização assinada por um professor.';
  if (activeLoans(s).some((l) => l.bookId === bookId)) return 'Você já está com este livro.';
  if (activeLoans(s).length >= SchoolRules.library.maxLoans) return `Limite de ${SchoolRules.library.maxLoans} empréstimos ao mesmo tempo.`;
  return null;
}

/** O livro serve como material de estudo para a unidade/disciplina? */
export function bookCovers(b: LibraryBook, unitIdOrSubject: string): boolean {
  return b.subjectId === unitIdOrSubject || b.covers.some((c) => unitIdOrSubject.startsWith(c));
}

/** Qualidade do treino com o livro (material melhor, nunca ganho fixo). */
export const bookQuality = (b: LibraryBook | undefined): 'adequate' | 'good' | 'excellent' => (!b ? 'adequate' : b.quality === 'excellent' ? 'excellent' : b.quality === 'good' ? 'good' : 'adequate');
