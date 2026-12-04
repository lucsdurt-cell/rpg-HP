/**
 * Acervo da biblioteca de Hogwarts (etapa 10, §90–§94). Dados estáticos.
 *
 * Livros são FONTES DE CONHECIMENTO: cobrem unidades do currículo e melhoram a qualidade do estudo
 * (`resources` do treino da etapa 3), nunca concedem domínio. Títulos marcados `canon` aparecem nas
 * obras (nome da tradução brasileira); os demais são títulos de design do jogo. A Seção Reservada
 * existe no catálogo, mas seus títulos só aparecem para quem tem autorização ou já os conhece (§94).
 */
import type { SubjectId } from './subjects';

export interface LibraryBook {
  id: string;
  title: string;
  author: string;
  subjectId: SubjectId | null;
  /** Anos a que o livro serve (nível). */
  years: number[];
  /** Unidades do currículo que o livro cobre (prefixos de id valem: `charms.y1`). */
  covers: string[];
  restricted: boolean;
  canon: boolean;
  /** Horas para uma leitura completa. */
  readHours: number;
  /** Qualidade como material de estudo. */
  quality: 'basic' | 'good' | 'excellent';
  copies: number;
  summary: string;
  /** Palavras de busca. */
  keywords: string[];
}

const B = (b: LibraryBook) => b;

export const LIBRARY_BOOKS: readonly LibraryBook[] = [
  B({ id: 'book.standard-spells-1', title: 'Livro Padrão de Feitiços (1ª série)', author: 'Miranda Goshawk', subjectId: 'charms', years: [1], covers: ['charms.y1'], restricted: false, canon: true, readHours: 14, quality: 'good', copies: 12, summary: 'Os encantamentos do primeiro ano, com movimentos e pronúncias.', keywords: ['feiticos', 'encantamento', 'levitacao', 'primeiro ano'] }),
  B({ id: 'book.standard-spells-2', title: 'Livro Padrão de Feitiços (2ª série)', author: 'Miranda Goshawk', subjectId: 'charms', years: [2], covers: ['charms.y2'], restricted: false, canon: true, readHours: 16, quality: 'good', copies: 10, summary: 'Continuação da série padrão.', keywords: ['feiticos', 'segundo ano'] }),
  B({ id: 'book.standard-spells-3', title: 'Livro Padrão de Feitiços (3ª série)', author: 'Miranda Goshawk', subjectId: 'charms', years: [3], covers: ['charms.y3'], restricted: false, canon: true, readHours: 16, quality: 'good', copies: 10, summary: 'Animação e convocação em teoria.', keywords: ['feiticos', 'convocacao'] }),
  B({ id: 'book.standard-spells-4', title: 'Livro Padrão de Feitiços (4ª série)', author: 'Miranda Goshawk', subjectId: 'charms', years: [4], covers: ['charms.y4'], restricted: false, canon: true, readHours: 18, quality: 'good', copies: 8, summary: 'Convocação, banimento e proteções simples.', keywords: ['feiticos', 'convocacao', 'protecao'] }),
  B({ id: 'book.standard-spells-5', title: 'Livro Padrão de Feitiços (5ª série)', author: 'Miranda Goshawk', subjectId: 'charms', years: [5], covers: ['charms.y5'], restricted: false, canon: true, readHours: 20, quality: 'good', copies: 8, summary: 'O conteúdo cobrado nos N.O.M.s.', keywords: ['feiticos', 'nom'] }),
  B({ id: 'book.standard-spells-6', title: 'Livro Padrão de Feitiços (6ª série)', author: 'Miranda Goshawk', subjectId: 'charms', years: [6, 7], covers: ['charms.y6', 'charms.y7'], restricted: false, canon: true, readHours: 24, quality: 'good', copies: 6, summary: 'Feitiços não verbais e encantamentos duradouros.', keywords: ['feiticos', 'nao verbal', 'niem'] }),
  B({ id: 'book.history-of-magic', title: 'História da Magia', author: 'Batilda Bagshot', subjectId: 'history', years: [1, 2, 3, 4, 5], covers: ['history.y1', 'history.y2', 'history.y3', 'history.y4', 'history.y5'], restricted: false, canon: true, readHours: 40, quality: 'excellent', copies: 14, summary: 'A obra de referência da disciplina.', keywords: ['historia', 'revoltas', 'estatuto', 'sigilo'] }),
  B({ id: 'book.magical-theory', title: 'Teoria da Magia', author: 'Adalberto Waffling', subjectId: 'charms', years: [1, 2], covers: ['charms.y1.principios', 'transfiguration.y1.fundamentos'], restricted: false, canon: true, readHours: 12, quality: 'good', copies: 10, summary: 'Princípios gerais da magia para iniciantes.', keywords: ['teoria', 'magia', 'fundamentos'] }),
  B({ id: 'book.transfiguration-beginners', title: 'Guia de Transfiguração para Iniciantes', author: 'Emerico Switch', subjectId: 'transfiguration', years: [1, 2], covers: ['transfiguration.y1', 'transfiguration.y2'], restricted: false, canon: true, readHours: 14, quality: 'good', copies: 12, summary: 'Fundamentos e primeiras transformações.', keywords: ['transfiguracao', 'iniciantes'] }),
  B({ id: 'book.thousand-herbs', title: 'Mil Ervas e Fungos Mágicos', author: 'Fílida Spore', subjectId: 'herbology', years: [1, 2, 3], covers: ['herbology.y1', 'herbology.y2', 'herbology.y3'], restricted: false, canon: true, readHours: 20, quality: 'excellent', copies: 12, summary: 'Catálogo de plantas e fungos com usos e cuidados.', keywords: ['herbologia', 'plantas', 'fungos', 'mandragora'] }),
  B({ id: 'book.potions-draughts', title: 'Bebidas e Poções Mágicas', author: 'Arsênio Jigger', subjectId: 'potions', years: [1, 2], covers: ['potions.y1', 'potions.y2'], restricted: false, canon: true, readHours: 14, quality: 'good', copies: 12, summary: 'Procedimentos básicos de bancada.', keywords: ['pocoes', 'ingredientes', 'caldeirao'] }),
  B({ id: 'book.fantastic-beasts', title: 'Animais Fantásticos e Onde Habitam', author: 'Newt Scamander', subjectId: 'creatures', years: [1, 2, 3, 4, 5], covers: ['creatures.y3', 'creatures.y4', 'dada.y1.criaturas-menores'], restricted: false, canon: true, readHours: 10, quality: 'excellent', copies: 12, summary: 'Guia de criaturas mágicas e de sua periculosidade.', keywords: ['criaturas', 'animais', 'monstros'] }),
  B({ id: 'book.dark-forces', title: 'As Forças das Trevas: Um Guia de Autoproteção', author: 'Quintino Trimble', subjectId: 'dada', years: [1], covers: ['dada.y1'], restricted: false, canon: true, readHours: 10, quality: 'good', copies: 12, summary: 'Primeiras noções de perigo e defesa.', keywords: ['defesa', 'trevas', 'protecao'] }),
  B({ id: 'book.hogwarts-a-history', title: 'Hogwarts: Uma História', author: 'Autor não indicado nas obras', subjectId: 'history', years: [1, 2, 3, 4, 5, 6, 7], covers: ['history.y1.fundacao'], restricted: false, canon: true, readHours: 18, quality: 'good', copies: 6, summary: 'A escola, seus fundadores e suas tradições — leitura famosa entre quem lê tudo.', keywords: ['hogwarts', 'fundadores', 'castelo', 'historia'] }),
  B({ id: 'book.quidditch-ages', title: 'Quadribol Através dos Séculos', author: 'Kennilworthy Whisp', subjectId: 'flying', years: [1, 2, 3, 4, 5, 6, 7], covers: ['flying.y1.equilibrio'], restricted: false, canon: true, readHours: 6, quality: 'basic', copies: 4, summary: 'História do esporte (quadribol completo: etapa 14).', keywords: ['quadribol', 'vassoura', 'voo'] }),
  B({ id: 'book.advanced-potions', title: 'Estudos Avançados no Preparo de Poções', author: 'Libatius Borage', subjectId: 'potions', years: [6, 7], covers: ['potions.y6', 'potions.y7'], restricted: false, canon: true, readHours: 26, quality: 'good', copies: 6, summary: 'O livro do curso de N.I.E.M.', keywords: ['pocoes', 'avancado', 'niem'] }),
  B({ id: 'book.unfogging-future', title: 'Esclarecendo o Futuro', author: 'Cassandra Vablatsky', subjectId: 'divination', years: [3, 4], covers: ['divination.y3', 'divination.y4'], restricted: false, canon: true, readHours: 12, quality: 'basic', copies: 8, summary: 'Folhas de chá, mãos e bolas de cristal.', keywords: ['adivinhacao', 'cha', 'cristal'] }),
  B({ id: 'book.defensive-theory', title: 'Teoria da Magia Defensiva', author: 'Wilberto Slinkhard', subjectId: 'dada', years: [5], covers: ['dada.y5.revisao-nom'], restricted: false, canon: true, readHours: 16, quality: 'basic', copies: 10, summary: 'Teoria aprovada pelo Ministério; quase nada de prática.', keywords: ['defesa', 'teoria', 'ministerio'] }),
  // Títulos de design (sem correspondência nas obras)
  B({ id: 'book.numerology-tables', title: 'Tabelas Numéricas Comentadas (edição escolar)', author: 'Título do jogo', subjectId: 'arithmancy', years: [3, 4, 5], covers: ['arithmancy.y3', 'arithmancy.y4', 'arithmancy.y5'], restricted: false, canon: false, readHours: 18, quality: 'good', copies: 6, summary: 'Tabelas e exercícios resolvidos.', keywords: ['aritmancia', 'numeros', 'tabelas'] }),
  B({ id: 'book.runic-syllabary', title: 'Silabário Rúnico para Estudantes', author: 'Título do jogo', subjectId: 'runes', years: [3, 4, 5], covers: ['runes.y3', 'runes.y4', 'runes.y5'], restricted: false, canon: false, readHours: 16, quality: 'good', copies: 6, summary: 'Alfabetos e primeiros textos.', keywords: ['runas', 'traducao', 'silabario'] }),
  B({ id: 'book.muggle-life', title: 'Vida Trouxa Explicada a Bruxos', author: 'Título do jogo', subjectId: 'muggle-studies', years: [3, 4, 5], covers: ['muggle-studies.y3', 'muggle-studies.y4', 'muggle-studies.y5'], restricted: false, canon: false, readHours: 10, quality: 'good', copies: 6, summary: 'Eletricidade, transporte e cotidiano.', keywords: ['trouxas', 'eletricidade', 'cotidiano'] }),
  B({ id: 'book.sky-atlas', title: 'Atlas Celeste do Hemisfério Norte', author: 'Título do jogo', subjectId: 'astronomy', years: [1, 2, 3, 4, 5], covers: ['astronomy.y1', 'astronomy.y2', 'astronomy.y3'], restricted: false, canon: false, readHours: 12, quality: 'good', copies: 8, summary: 'Mapas e constelações.', keywords: ['astronomia', 'estrelas', 'mapas', 'planetas'] }),
  B({ id: 'book.transfiguration-intermediate', title: 'Transfiguração Intermediária', author: 'Título do jogo', subjectId: 'transfiguration', years: [3, 4, 5], covers: ['transfiguration.y3', 'transfiguration.y4', 'transfiguration.y5'], restricted: false, canon: false, readHours: 22, quality: 'good', copies: 8, summary: 'Seres vivos, massa e complexidade.', keywords: ['transfiguracao', 'intermediaria'] }),
  B({ id: 'book.potions-intermediate', title: 'Antídotos e Poções de Cura', author: 'Título do jogo', subjectId: 'potions', years: [3, 4, 5], covers: ['potions.y3', 'potions.y4', 'potions.y5'], restricted: false, canon: false, readHours: 20, quality: 'good', copies: 8, summary: 'Antídotos, venenos e curas leves.', keywords: ['pocoes', 'antidoto', 'veneno'] }),
  B({ id: 'book.defense-practical', title: 'Defesa Prática para Estudantes', author: 'Título do jogo', subjectId: 'dada', years: [2, 3, 4], covers: ['dada.y2', 'dada.y3', 'dada.y4'], restricted: false, canon: false, readHours: 16, quality: 'good', copies: 8, summary: 'Desarmamento, contra-ataques e criaturas.', keywords: ['defesa', 'desarmamento', 'criaturas'] }),
  B({ id: 'book.advanced-transfiguration', title: 'Transfiguração Avançada', author: 'Título do jogo', subjectId: 'transfiguration', years: [6, 7], covers: ['transfiguration.y6', 'transfiguration.y7'], restricted: false, canon: false, readHours: 28, quality: 'good', copies: 5, summary: 'Conjuração e não verbais.', keywords: ['transfiguracao', 'conjuracao', 'niem'] }),
  B({ id: 'book.advanced-defense', title: 'Defesa Avançada e Proteções', author: 'Título do jogo', subjectId: 'dada', years: [6, 7], covers: ['dada.y6', 'dada.y7'], restricted: false, canon: false, readHours: 26, quality: 'good', copies: 5, summary: 'Duelo defensivo e proteções de lugares.', keywords: ['defesa', 'duelo', 'protecao', 'niem'] }),
  // Seção Reservada (títulos só aparecem com autorização ou conhecimento prévio)
  B({ id: 'book.restricted-potent-potions', title: 'Poções Muito Potentes', author: 'Autor não indicado nas obras', subjectId: 'potions', years: [6, 7], covers: ['potions.y7.poções-complexas'], restricted: true, canon: true, readHours: 20, quality: 'excellent', copies: 1, summary: 'Preparos complexos e perigosos.', keywords: ['pocoes', 'potentes', 'reservada'] }),
  B({ id: 'book.restricted-dark-arts', title: 'Tratado das Artes das Trevas (cópia reservada)', author: 'Título do jogo', subjectId: 'dada', years: [6, 7], covers: ['dada.y6.inferi-teoria'], restricted: true, canon: false, readHours: 24, quality: 'excellent', copies: 1, summary: 'Teoria de magia das trevas para quem estuda defesa avançada.', keywords: ['trevas', 'maldicoes', 'reservada'] }),
  B({ id: 'book.restricted-ancient-magic', title: 'Magia Antiga e Rúnica (manuscrito)', author: 'Título do jogo', subjectId: 'runes', years: [6, 7], covers: ['runes.y7.magia-runica'], restricted: true, canon: false, readHours: 30, quality: 'excellent', copies: 1, summary: 'Inscrições de proteção e magia antiga.', keywords: ['runas', 'magia antiga', 'reservada'] }),
];

export const BOOK_BY_ID: ReadonlyMap<string, LibraryBook> = new Map(LIBRARY_BOOKS.map((b) => [b.id, b]));
