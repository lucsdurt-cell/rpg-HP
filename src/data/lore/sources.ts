/**
 * Registro de fontes e continuidades da biblioteca (etapa 7, §6–§7).
 *
 * Fontes são OBRAS, referenciadas por id. Nunca registramos capítulos, páginas, citações ou links
 * que não tenham sido verificados: a referência aponta a obra e, quando útil, uma nota curta.
 * Nenhum texto das obras é copiado; as descrições da biblioteca são originais e resumidas.
 */
import type { ContinuityId } from '@/services/validation/loreSchemas';

export interface CanonSource {
  id: string;
  label: string;
  kind: 'book' | 'supplement-book' | 'play' | 'film' | 'game' | 'official-writing' | 'rpg';
  continuity: ContinuityId;
  /** Posição sugerida na hierarquia padrão (menor = maior prioridade). */
  tier: 1 | 2 | 3 | 4 | 5 | 6;
}

export const CANON_SOURCES: readonly CanonSource[] = [
  { id: 'hp1', label: 'Harry Potter e a Pedra Filosofal (livro)', kind: 'book', continuity: 'books', tier: 1 },
  { id: 'hp2', label: 'Harry Potter e a Câmara Secreta (livro)', kind: 'book', continuity: 'books', tier: 1 },
  { id: 'hp3', label: 'Harry Potter e o Prisioneiro de Azkaban (livro)', kind: 'book', continuity: 'books', tier: 1 },
  { id: 'hp4', label: 'Harry Potter e o Cálice de Fogo (livro)', kind: 'book', continuity: 'books', tier: 1 },
  { id: 'hp5', label: 'Harry Potter e a Ordem da Fênix (livro)', kind: 'book', continuity: 'books', tier: 1 },
  { id: 'hp6', label: 'Harry Potter e o Enigma do Príncipe (livro)', kind: 'book', continuity: 'books', tier: 1 },
  { id: 'hp7', label: 'Harry Potter e as Relíquias da Morte (livro)', kind: 'book', continuity: 'books', tier: 1 },
  { id: 'fb-book', label: 'Animais Fantásticos e Onde Habitam (livro complementar)', kind: 'supplement-book', continuity: 'supplement', tier: 2 },
  { id: 'qta', label: 'Quadribol Através dos Séculos (livro complementar)', kind: 'supplement-book', continuity: 'supplement', tier: 2 },
  { id: 'tbb', label: 'Os Contos de Beedle, o Bardo (livro complementar)', kind: 'supplement-book', continuity: 'supplement', tier: 2 },
  { id: 'official-writing', label: 'Escritos oficiais complementares (textos publicados pela autora e pelo site oficial)', kind: 'official-writing', continuity: 'supplement', tier: 2 },
  { id: 'cursed-child', label: 'Harry Potter e a Criança Amaldiçoada (peça)', kind: 'play', continuity: 'cursed-child', tier: 3 },
  { id: 'fb-films', label: 'Filmes de Animais Fantásticos', kind: 'film', continuity: 'fantastic-beasts', tier: 3 },
  { id: 'hp-films', label: 'Filmes de Harry Potter', kind: 'film', continuity: 'films', tier: 4 },
  { id: 'hogwarts-legacy', label: 'Hogwarts Legacy (jogo)', kind: 'game', continuity: 'hogwarts-legacy', tier: 5 },
  { id: 'rpg', label: 'Wizarding World RPG (conteúdo original e estimativas deste projeto)', kind: 'rpg', continuity: 'rpg-original', tier: 6 },
];

export const SOURCE_BY_ID: ReadonlyMap<string, CanonSource> = new Map(CANON_SOURCES.map((s) => [s.id, s]));

export interface ContinuityInfo {
  id: ContinuityId;
  label: string;
  description: string;
}

export const CONTINUITIES: readonly ContinuityInfo[] = [
  { id: 'books', label: 'Sete livros principais', description: 'Referência prioritária.' },
  { id: 'supplement', label: 'Material oficial complementar', description: 'Livros complementares e escritos oficiais compatíveis com os livros.' },
  { id: 'fantastic-beasts', label: 'Animais Fantásticos (filmes)', description: 'Continuidade própria; algumas datas e relações divergem dos livros.' },
  { id: 'cursed-child', label: 'A Criança Amaldiçoada', description: 'Continuidade opcional ambientada a partir de 2017.' },
  { id: 'films', label: 'Filmes de Harry Potter', description: 'Referência secundária; diverge dos livros em vários pontos.' },
  { id: 'hogwarts-legacy', label: 'Hogwarts Legacy', description: 'Jogo ambientado no século XIX; continuidade opcional.' },
  { id: 'rpg-original', label: 'Conteúdo original do RPG', description: 'Preenche lacunas; sempre identificado como original.' },
];

export const CONTINUITY_LABEL: Record<ContinuityId, string> = Object.fromEntries(CONTINUITIES.map((c) => [c.id, c.label])) as Record<ContinuityId, string>;
