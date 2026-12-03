/**
 * Personagens: fundadores e figuras históricas, fantasmas, elfos domésticos, goblins e trouxas
 * (etapa 7). Seres conscientes são pessoas, nunca itens (§41).
 */
import { always, approx, between, char, d, dv, fact, since, span, unknownDate } from '../build';
import type { CharacterDefinition } from '@/types/lore';

const BOOKS = { src: ['hp1', 'hp2', 'hp3', 'hp4', 'hp5', 'hp6', 'hp7'] };
const FOUNDING = between(950, 1000, 'i', 'Viveram há mais de mil anos; datas exatas desconhecidas.');
const HW = 'inst.hogwarts';

const founder = (id: string, name: string, original: string, g: 'm' | 'f', house: 'gryffindor' | 'slytherin' | 'ravenclaw' | 'hufflepuff', summary: string, stable: string[]) =>
  char({ id, name, original, g, born: FOUNDING, died: between(1000, 1100, 'i'), roles: ['historical', 'teacher'], house, school: HW, fame: 'always', summary, stable, langs: ['inglês antigo (presumido)'],
    prof: [dv('Fundador(a) de Hogwarts', span(FOUNDING, null), HW)], p: { ...BOOKS, conf: 'probable', notes: 'Personalidades descritas de forma geral nas fontes; detalhes são interpretação.' }, dev: ['exceptional', {}, 'exceptional', 'Fundadores lendários; estimativa sem valores oficiais.'] });

export const OTHER_CHARACTERS: CharacterDefinition[] = [
  founder('godric-gryffindor', 'Godric Gryffindor', 'Godric Gryffindor', 'm', 'gryffindor', 'Fundador de Hogwarts que valorizava a coragem; dono original da espada que leva seu nome.', ['+coragem', '+cavalheirismo', '~impetuoso (interpretação)']),
  founder('helga-hufflepuff', 'Helga Hufflepuff', 'Helga Hufflepuff', 'f', 'hufflepuff', 'Fundadora de Hogwarts que aceitava todos os alunos e valorizava lealdade e trabalho.', ['+inclusiva', '+lealdade', '+talento com comida e encantamentos domésticos (interpretação)']),
  founder('rowena-ravenclaw', 'Rowena Ravenclaw', 'Rowena Ravenclaw', 'f', 'ravenclaw', 'Fundadora de Hogwarts que valorizava a inteligência e o saber.', ['+erudição', '+criatividade', '~exigente']),
  founder('salazar-slytherin', 'Salazar Slytherin', 'Salazar Slytherin', 'm', 'slytherin', 'Fundador de Hogwarts que valorizava a ambição e a astúcia e defendia aceitar apenas alunos de famílias bruxas.', ['+astúcia', '+ambição', '-preconceito de sangue', '~desconfiança de trouxas']),
  char({ id: 'merlin', name: 'Merlin', original: 'Merlin', g: 'm', born: unknownDate('Idade Média; datas desconhecidas.'), died: unknownDate(), roles: ['historical'], house: 'slytherin', school: HW, fame: 'always', summary: 'Bruxo lendário da Idade Média; dá nome à Ordem de Merlin.', stable: ['+sabedoria lendária'], p: { src: ['hp1', 'official-writing'], conf: 'uncertain', notes: 'Casa e detalhes vêm de material complementar.' } }),
  char({ id: 'bathilda-bagshot', name: 'Batilda Bagshot', original: 'Bathilda Bagshot', g: 'f', died: d(1997, null, null, 'b'), roles: ['historical', 'researcher'], fame: 'always', search: ['bathilda'], res: [dv("Godric's Hollow", always, 'loc.godrics-hollow')],
    summary: 'Historiadora da magia, autora do livro didático de História da Magia; tia-avó de Grindelwald.', stable: ['+erudição', '~solidão na velhice'], know: [['history-of-magic', 20, 'expert']], p: BOOKS }),
  char({ id: 'phineas-nigellus-black', name: 'Fineus Nigellus Black', original: 'Phineas Nigellus Black', g: 'm', ancestry: 'pure-blood', born: d(1847, null, null, 's'), died: d(1925, null, null, 's'), roles: ['headmaster', 'historical'], house: 'slytherin', family: 'fam.black', search: ['phineas'],
    prof: [dv('Diretor de Hogwarts', span(unknownDate(), unknownDate()), HW)], summary: 'Diretor de Hogwarts considerado o menos popular; seu retrato ainda conversa no escritório da direção.', stable: ['-arrogância', '-desdém pelos jovens', '~leal a Hogwarts à sua maneira'],
    facts: [fact('char.phineas-nigellus-black:portrait', 'Seu retrato pode transitar entre o escritório da direção e o Largo Grimmauld.', 'specialist', { domain: 'hogwarts-staff' })], p: { ...BOOKS, notes: 'Retrato não equivale a ressurreição (§28).' } }),
  // Fantasmas
  char({ id: 'nearly-headless-nick', name: 'Nick Quase Sem Cabeça', original: 'Nearly Headless Nick', full: 'Sir Nicholas de Mimsy-Porpington', g: 'm', species: 'ghost', died: d(1492, 10, 31, 'b'), roles: ['ghost'], house: 'gryffindor', school: HW, search: ['nick', 'nicholas'], fame: 'always', summary: 'Fantasma da Grifinória, decapitado de forma incompleta em 1492.', stable: ['+cortês', '~sensível sobre a cabeça mal cortada'], magical: false, p: BOOKS }),
  char({ id: 'helena-ravenclaw', name: 'Dama Cinzenta', original: 'The Grey Lady', full: 'Helena Ravenclaw', g: 'f', species: 'ghost', roles: ['ghost', 'historical'], house: 'ravenclaw', school: HW, search: ['grey lady', 'helena'], fame: 'always', nameFact: 'char.helena-ravenclaw:identity', summary: 'Fantasma da Corvinal, reservada e raramente fala com alunos.', stable: ['~reservada', '-orgulhosa', '*arrependida'], magical: false,
    facts: [fact('char.helena-ravenclaw:identity', 'É Helena, filha de Rowena Ravenclaw; roubou o diadema da mãe.', 'secret', { knownBy: ['char.tom-riddle'], publicFrom: null })], p: BOOKS }),
  char({ id: 'bloody-baron', name: 'Barão Sangrento', original: 'The Bloody Baron', g: 'm', species: 'ghost', roles: ['ghost'], house: 'slytherin', school: HW, fame: 'always', summary: 'Fantasma da Sonserina, coberto de manchas de sangue prateado; até Pirraça o teme.', stable: ['~sombrio', '-intimidador'], magical: false, p: BOOKS }),
  char({ id: 'fat-friar', name: 'Frei Gorducho', original: 'The Fat Friar', g: 'm', species: 'ghost', roles: ['ghost'], house: 'hufflepuff', school: HW, fame: 'always', summary: 'Fantasma da Lufa-Lufa, bonachão e conciliador.', stable: ['+bondoso', '+conciliador'], magical: false, p: BOOKS }),
  char({ id: 'moaning-myrtle', name: 'Murta Que Geme', original: 'Moaning Myrtle', g: 'f', species: 'ghost', died: d(1943, 6, null, 'i'), roles: ['ghost', 'student'], house: 'ravenclaw', school: HW, search: ['myrtle', 'murta'], summary: 'Fantasma de uma aluna morta em 1943; assombra um banheiro feminino.', stable: ['-melancólica e sensível', '~gosta de atenção', '+observadora'], magical: false, p: BOOKS }),
  char({ id: 'peeves', name: 'Pirraça', original: 'Peeves', g: 'm', species: 'poltergeist', roles: ['other-being'], school: HW, fame: 'always', search: ['peeves'], summary: 'Poltergeist de Hogwarts que vive de causar confusão; só respeita o Barão Sangrento (e, às vezes, Dumbledore).', stable: ['-caótico', '+engraçado', '~anárquico'], magical: false, p: BOOKS }),
  // Elfos domésticos e goblins
  char({ id: 'dobby', name: 'Dobby', original: 'Dobby', g: 'm', species: 'house-elf', died: d(1998, 3, null, 'i'), roles: ['house-elf'], nat: null, school: null,
    res: [dv('Mansão Malfoy (servo)', span(unknownDate(), d(1993, 6, null, 'i')), 'loc.malfoy-manor'), dv('Cozinhas de Hogwarts (empregado pago)', span(d(1995, null, null, 'i'), d(1997, null, null, 'i')), 'loc.hogwarts-kitchens')],
    summary: 'Elfo doméstico que serviu os Malfoy e foi libertado em 1993; orgulha-se de ser um elfo livre.', stable: ['+lealdade feroz', '+coragem', '~entusiasmo exagerado', '-tendência a se punir'], magical: false, abilities: ['magia élfica sem varinha (aparatação dentro de proteções)'], p: BOOKS }),
  char({ id: 'kreacher', name: 'Monstro', original: 'Kreacher', g: 'm', species: 'house-elf', roles: ['house-elf'], nat: null, school: null, family: 'fam.black', search: ['kreacher'], res: [dv('Largo Grimmauld, 12', always, 'loc.grimmauld-place')],
    summary: 'Elfo doméstico da família Black; ressentido e preconceituoso, transformado pela gentileza e pela memória de Régulo.', stable: ['-ressentido', '-preconceito aprendido com a família', '+leal à memória de Régulo'], magical: false, p: BOOKS }),
  char({ id: 'winky', name: 'Winky', original: 'Winky', g: 'f', species: 'house-elf', roles: ['house-elf'], nat: null, school: null, summary: 'Elfa doméstica dos Crouch, dispensada em 1994; sofre com a liberdade que não pediu.', stable: ['+leal', '-vergonha e tristeza', '~apego à servidão'], magical: false, p: BOOKS }),
  char({ id: 'griphook', name: 'Grampo', original: 'Griphook', g: 'm', species: 'goblin', roles: ['goblin'], nat: null, school: null, langs: ['gobbledegook', 'inglês'], search: ['griphook'], prof: [dv('Funcionário de Gringotes', always, 'inst.gringotts')],
    deathVariants: [{ continuity: 'films', date: d(1998, 5, null, 'f'), note: 'Nos filmes é morto por Voldemort após o assalto a Gringotes; nos livros, o destino é desconhecido.' }],
    summary: 'Goblin de Gringotes; orgulhoso, desconfiado de bruxos e convicto de que objetos feitos por goblins pertencem a quem os fez.', stable: ['-desconfiança de bruxos', '+astúcia', '~visão goblin de propriedade'], magical: false, p: BOOKS }),
  // Trouxas
  char({ id: 'vernon-dursley', name: 'Válter Dursley', original: 'Vernon Dursley', g: 'm', ancestry: 'muggle', roles: ['muggle'], school: null, family: 'fam.dursley', search: ['vernon'], res: [dv('Rua dos Alfeneiros, nº 4', always, 'loc.privet-drive')], prof: [dv('Diretor da Grunnings (brocas)', always)],
    summary: 'Tio de Harry; trouxa obcecado por normalidade, hostil a tudo que é mágico.', stable: ['-intolerância ao diferente', '-autoritarismo', '~devoção ao filho'], wizFrom: null, magical: false, p: BOOKS }),
  char({ id: 'petunia-dursley', name: 'Petúnia Dursley', original: 'Petunia Dursley', prev: ['Petúnia Evans'], g: 'f', ancestry: 'muggle', roles: ['muggle'], school: null, family: 'fam.dursley', search: ['petunia', 'evans'], res: [dv('Rua dos Alfeneiros, nº 4', always, 'loc.privet-drive')],
    summary: 'Tia de Harry e irmã de Lílian; ressentida com o mundo mágico que a excluiu.', stable: ['-ressentimento e inveja', '-obsessão com aparências', '*sabe mais sobre magia do que admite'], magical: false,
    knows: [['char.lily-potter:magic', d(1971, null, null, 'i')]], p: BOOKS }),
  char({ id: 'dudley-dursley', name: 'Duda Dursley', original: 'Dudley Dursley', g: 'm', ancestry: 'muggle', born: d(1980, 6, 23, 'i', 'Aniversário nos livros; ano pela cronologia.'), roles: ['muggle'], school: null, family: 'fam.dursley', search: ['dudley'],
    summary: 'Primo de Harry, mimado e valentão na infância; muda de atitude depois de 1995.', stable: ['-mimado', '-valentão na infância', '*capaz de gratidão tardia'], magical: false, p: BOOKS }),
  char({ id: 'mr-granger', name: 'Sr. Granger', original: 'Mr. Granger', g: 'm', ancestry: 'muggle', roles: ['muggle'], school: null, family: 'fam.granger', summary: 'Pai de Hermione, dentista trouxa; primeiro nome desconhecido nos livros.', stable: ['~curioso e desconfortável no mundo bruxo'], prof: [dv('Dentista', always)], magical: false, p: BOOKS }),
  char({ id: 'mrs-granger', name: 'Sra. Granger', original: 'Mrs. Granger', g: 'f', ancestry: 'muggle', roles: ['muggle'], school: null, family: 'fam.granger', summary: 'Mãe de Hermione, dentista trouxa; primeiro nome desconhecido nos livros.', stable: [], prof: [dv('Dentista', always)], magical: false, p: BOOKS }),
];

// Afirmação usada pelo conhecimento de Petúnia: existência de magia na família Evans.
export const OTHER_FACTS = [fact('char.lily-potter:magic', 'Lílian Evans é bruxa.', 'personal', { knownBy: ['char.petunia-dursley'], valid: since(1971, null, null, 'i') })];
void approx;
