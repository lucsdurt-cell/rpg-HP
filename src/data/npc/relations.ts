/**
 * Relações canônicas PRÉ-EXISTENTES (etapa 9, §42–§44). Só o que já existe antes de a história dos
 * livros começar: família, colegas de trabalho, vínculos de infância. Amizades que nascem DURANTE os
 * livros (o trio, por exemplo) NÃO são semeadas: precisam surgir da convivência simulada — o cânone
 * é uma trajetória possível, não um roteiro (§43, "não force relacionamentos").
 *
 * Números são ESTIMATIVAS DO SISTEMA (0–100), direcionais (A→B ≠ B→A).
 */
import type { CanonRelationSeed } from '@/types/npc';
import type { BondTagId, DimensionId } from '@/data/npc/vocabulary';

type Dims = Partial<Record<DimensionId, number>>;
const rel = (from: string, to: string, dims: Dims, tags: BondTagId[], note: string, since: CanonRelationSeed['since'] = null): CanonRelationSeed => ({ from, to, dims, tags, since, note });
const both = (a: string, b: string, ab: Dims, ba: Dims, tags: BondTagId[], note: string, since: CanonRelationSeed['since'] = null): CanonRelationSeed[] => [rel(a, b, ab, tags, note, since), rel(b, a, ba, tags, note, since)];

const sib = (a: string, b: string, ab: Dims = {}, ba: Dims = {}) =>
  both(a, b, { familiarity: 95, affection: 70, trust: 60, comfort: 70, ...ab }, { familiarity: 95, affection: 70, trust: 60, comfort: 70, ...ba }, ['family', 'sibling'], 'Irmãos.');

const W = {
  ron: 'char.ron-weasley', ginny: 'char.ginny-weasley', fred: 'char.fred-weasley', george: 'char.george-weasley', percy: 'char.percy-weasley',
  bill: 'char.bill-weasley', charlie: 'char.charlie-weasley', molly: 'char.molly-weasley', arthur: 'char.arthur-weasley',
};
const parentOf = (p: string, c: string, pc: Dims = {}, cp: Dims = {}) => [
  rel(p, c, { familiarity: 98, affection: 85, trust: 60, comfort: 75, ...pc }, ['family', 'parent'], 'Mãe/pai.'),
  rel(c, p, { familiarity: 98, affection: 80, trust: 70, comfort: 70, respect: 60, ...cp }, ['family', 'child'], 'Filho/filha.'),
];

export const CANON_RELATIONS: CanonRelationSeed[] = [
  // Weasley
  ...[W.ron, W.ginny, W.fred, W.george, W.percy, W.bill, W.charlie].flatMap((c) => [...parentOf(W.molly, c), ...parentOf(W.arthur, c)]),
  ...both(W.fred, W.george, { familiarity: 100, affection: 95, trust: 95, comfort: 95, intimacy: 85, loyalty: 95 }, { familiarity: 100, affection: 95, trust: 95, comfort: 95, intimacy: 85, loyalty: 95 }, ['family', 'sibling', 'twin'], 'Gêmeos inseparáveis, mas pessoas distintas.'),
  ...sib(W.ron, W.ginny, { affection: 72 }, { affection: 70 }),
  ...sib(W.ron, W.fred, { resentment: 15, affection: 62 }, { affection: 65 }), ...sib(W.ron, W.george, { resentment: 15, affection: 62 }, { affection: 65 }),
  ...sib(W.ron, W.percy, { affection: 50, comfort: 45, resentment: 12 }, { affection: 60, respect: 30 }),
  ...sib(W.fred, W.percy, { affection: 50, comfort: 40, respect: 25 }, { affection: 55, resentment: 15 }), ...sib(W.george, W.percy, { affection: 50, comfort: 40, respect: 25 }, { affection: 55, resentment: 15 }),
  ...sib(W.ginny, W.fred), ...sib(W.ginny, W.george), ...sib(W.ginny, W.percy, { affection: 58 }),
  ...sib(W.ron, W.bill, { admiration: 60 }), ...sib(W.ron, W.charlie, { admiration: 60 }),
  ...both(W.molly, W.arthur, { familiarity: 100, affection: 92, trust: 92, intimacy: 85, comfort: 90, romance: 80 }, { familiarity: 100, affection: 92, trust: 92, intimacy: 85, comfort: 90, romance: 80 }, ['family', 'partner', 'married'], 'Casados.'),
  // Malfoy
  ...parentOf('char.lucius-malfoy', 'char.draco-malfoy', { affection: 65, trust: 40 }, { admiration: 80, affection: 70 }),
  ...parentOf('char.narcissa-malfoy', 'char.draco-malfoy', { affection: 95, trust: 60 }, { affection: 85 }),
  ...both('char.lucius-malfoy', 'char.narcissa-malfoy', { familiarity: 100, affection: 75, trust: 80, intimacy: 60, romance: 60 }, { familiarity: 100, affection: 80, trust: 75, intimacy: 60, romance: 60 }, ['family', 'partner', 'married'], 'Casados.'),
  // Amizades de infância (famílias próximas antes de Hogwarts)
  ...['char.vincent-crabbe', 'char.gregory-goyle'].flatMap((id) => both('char.draco-malfoy', id, { familiarity: 70, affection: 25, respect: 15, comfort: 50 }, { familiarity: 70, admiration: 45, loyalty: 55, comfort: 50, affection: 35 }, [], 'Filhos de famílias ligadas: convivem desde pequenos.')),
  ...both('char.vincent-crabbe', 'char.gregory-goyle', { familiarity: 75, affection: 40, comfort: 60, trust: 40 }, { familiarity: 75, affection: 40, comfort: 60, trust: 40 }, [], 'Convivência desde a infância.'),
  ...both('char.parvati-patil', 'char.padma-patil', { familiarity: 100, affection: 85, trust: 80, comfort: 85, intimacy: 70 }, { familiarity: 100, affection: 85, trust: 80, comfort: 85, intimacy: 70 }, ['family', 'sibling', 'twin'], 'Gêmeas, em casas diferentes.'),
  // Longbottom
  ...both('char.augusta-longbottom', 'char.neville-longbottom', { familiarity: 98, affection: 70, trust: 30, respect: 20 }, { familiarity: 98, affection: 65, respect: 70, comfort: 30 }, ['family'], 'Avó que o criou; cobra muito.'),
  // Granger
  ...parentOf('char.mr-granger', 'char.hermione-granger'), ...parentOf('char.mrs-granger', 'char.hermione-granger'),
  // Dursley
  ...both('char.petunia-dursley', 'char.harry-potter', { familiarity: 95, resentment: 55, affection: 5, distrust: 50 }, { familiarity: 95, resentment: 45, affection: 8, comfort: 5, distrust: 40 }, ['family'], 'Tia que o criou sem afeto.'),
  ...both('char.vernon-dursley', 'char.harry-potter', { familiarity: 95, resentment: 70, distrust: 70 }, { familiarity: 95, resentment: 55, comfort: 2, distrust: 50 }, ['family'], 'Tio hostil.'),
  ...both('char.dudley-dursley', 'char.harry-potter', { familiarity: 95, rivalry: 30, resentment: 25 }, { familiarity: 95, resentment: 45, comfort: 5 }, ['family'], 'Primo que o persegue.'),
  // Equipe de Hogwarts (desde antes de 1991)
  ...both('char.albus-dumbledore', 'char.minerva-mcgonagall', { familiarity: 90, trust: 90, respect: 90, affection: 70, comfort: 75 }, { familiarity: 90, trust: 92, respect: 95, affection: 70, admiration: 70, comfort: 70 }, ['employer'], 'Diretor e vice-diretora de longa data.'),
  ...both('char.albus-dumbledore', 'char.severus-snape', { familiarity: 85, trust: 90, respect: 70 }, { familiarity: 85, trust: 70, respect: 75, loyalty: 80, comfort: 30 }, ['employer'], 'Confiança que ninguém mais entende.'),
  ...both('char.albus-dumbledore', 'char.rubeus-hagrid', { familiarity: 90, trust: 92, affection: 70 }, { familiarity: 90, trust: 98, loyalty: 98, admiration: 95, affection: 85 }, ['employer'], 'Dumbledore o defendeu quando ninguém mais o fez.'),
  ...both('char.minerva-mcgonagall', 'char.severus-snape', { familiarity: 85, respect: 55, rivalry: 45, trust: 50 }, { familiarity: 85, respect: 55, rivalry: 45, trust: 40 }, [], 'Colegas e rivais na disputa entre as casas.'),
  ...both('char.minerva-mcgonagall', 'char.rubeus-hagrid', { familiarity: 85, affection: 55, trust: 60 }, { familiarity: 85, respect: 75, affection: 60 }, [], 'Colegas de longa data.'),
  ...both('char.minerva-mcgonagall', 'char.filius-flitwick', { familiarity: 85, respect: 75, affection: 55, comfort: 60 }, { familiarity: 85, respect: 75, affection: 55, comfort: 60 }, [], 'Colegas.'),
  ...both('char.minerva-mcgonagall', 'char.pomona-sprout', { familiarity: 85, respect: 70, affection: 55, comfort: 60 }, { familiarity: 85, respect: 75, affection: 55, comfort: 60 }, [], 'Colegas.'),
  ...both('char.filius-flitwick', 'char.pomona-sprout', { familiarity: 85, affection: 55, comfort: 65 }, { familiarity: 85, affection: 55, comfort: 65 }, [], 'Colegas.'),
  ...both('char.albus-dumbledore', 'char.filius-flitwick', { familiarity: 80, trust: 75, respect: 80 }, { familiarity: 80, trust: 80, respect: 90 }, ['employer'], 'Diretor e professor.'),
  ...both('char.albus-dumbledore', 'char.pomona-sprout', { familiarity: 80, trust: 75, respect: 75 }, { familiarity: 80, trust: 80, respect: 85 }, ['employer'], 'Diretor e professora.'),
  ...both('char.severus-snape', 'char.filius-flitwick', { familiarity: 80, respect: 50 }, { familiarity: 80, respect: 50, distrust: 25 }, [], 'Colegas distantes.'),
  // Time de quadribol da Grifinória (formado antes de 1991)
  ...both('char.oliver-wood', W.fred, { familiarity: 70, respect: 65, trust: 55 }, { familiarity: 70, respect: 60, comfort: 55, affinity: 50 }, ['teammate'], 'Capitão e batedor.', { year: 1990, month: 9 }),
  ...both('char.oliver-wood', W.george, { familiarity: 70, respect: 65, trust: 55 }, { familiarity: 70, respect: 60, comfort: 55, affinity: 50 }, ['teammate'], 'Capitão e batedor.', { year: 1990, month: 9 }),
  ...both(W.fred, 'char.angelina-johnson', { familiarity: 70, affinity: 60, affection: 45, comfort: 60 }, { familiarity: 70, affinity: 60, affection: 45, comfort: 60 }, ['teammate', 'classmate'], 'Colegas de ano e de time.', { year: 1989, month: 9 }),
  ...both(W.george, 'char.angelina-johnson', { familiarity: 70, affinity: 55, affection: 40, comfort: 55 }, { familiarity: 70, affinity: 55, affection: 40, comfort: 55 }, ['teammate', 'classmate'], 'Colegas de ano e de time.', { year: 1989, month: 9 }),
  // Percy e a escola
  ...both('char.percy-weasley', 'char.minerva-mcgonagall', { familiarity: 60, admiration: 75, respect: 85 }, { familiarity: 60, respect: 55, trust: 50 }, ['student', 'teacher'], 'Aluno exemplar da casa.', { year: 1987, month: 9 }),
];

/** Seeds que valem em uma data (ano/mês). */
export function seedsAt(year: number, month: number): CanonRelationSeed[] {
  return CANON_RELATIONS.filter((s) => !s.since || year > s.since.year || (year === s.since.year && month >= (s.since.month ?? 1)));
}
