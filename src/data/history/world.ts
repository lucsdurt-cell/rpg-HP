/**
 * Estado de REFERÊNCIA do mundo para a linha temporal (etapa 8): pessoas acompanhadas, instâncias
 * de objetos únicos, objetivos persistentes e fatos de base (o mundo antes do primeiro acontecimento
 * modelado). Imutável; cada campanha copia e altera só a própria camada.
 *
 * Textos e nomes ORIGINAIS ou da tradução brasileira. Nada aqui é cópia dos livros.
 */
import type { ArtifactInstanceDef, FactValue, GoalDef, HDate, PersonDef } from '@/types/history';

/** Pessoas fora da biblioteca de lore, usadas só pela linha temporal (nascimento conhecido ou por acontecimento). */
export interface ExtraPerson {
  id: string;
  name: string;
  born: HDate | null;
  died: HDate | null;
  /** Só existe se este acontecimento ocorrer (genealogia condicional, contrato da etapa 18). */
  bornByEvent?: string;
}

export const EXTRA_PEOPLE: ExtraPerson[] = [
  { id: 'char.godric-gryffindor', name: 'Godrico Gryffindor', born: { year: 950 }, died: { year: 1050 } },
  { id: 'char.helga-hufflepuff', name: 'Helga Hufflepuff', born: { year: 950 }, died: { year: 1050 } },
  { id: 'char.rowena-ravenclaw', name: 'Rowena Ravenclaw', born: { year: 950 }, died: { year: 1050 } },
  { id: 'char.salazar-slytherin', name: 'Salazar Slytherin', born: { year: 950 }, died: { year: 1050 } },
  { id: 'char.bertha-jorkins', name: 'Berta Jorkins', born: null, died: { year: 1994 } },
  { id: 'char.teddy-lupin', name: 'Teddy Lupin', born: null, died: null, bornByEvent: 'hist.teddy-born' },
  { id: 'char.james-sirius-potter', name: 'Tiago Sirius Potter', born: null, died: null, bornByEvent: 'hist.birth-james-sirius' },
  { id: 'char.albus-severus-potter', name: 'Alvo Severo Potter', born: null, died: null, bornByEvent: 'hist.birth-albus-severus' },
  { id: 'char.lily-luna-potter', name: 'Lílian Luna Potter', born: null, died: null, bornByEvent: 'hist.birth-lily-luna' },
];

const C = (id: string, legal = 'free', location = ''): PersonDef => ({ id: `char.${id}`, legal, location });

/** Pessoas cuja vida e situação a linha temporal acompanha (as demais seguem só a biblioteca). */
export const TRACKED_PEOPLE: PersonDef[] = [
  C('harry-potter'), C('ron-weasley'), C('hermione-granger'), C('ginny-weasley'), C('neville-longbottom'), C('draco-malfoy'),
  C('albus-dumbledore'), C('minerva-mcgonagall'), C('severus-snape'), C('rubeus-hagrid'), C('quirinus-quirrell'), C('remus-lupin'),
  C('alastor-moody'), C('tom-riddle'), C('peter-pettigrew'), C('sirius-black'), C('james-potter'), C('lily-potter'),
  C('cedric-diggory'), C('barty-crouch-jr'), C('barty-crouch-sr'), C('lucius-malfoy'), C('narcissa-malfoy'), C('bellatrix-lestrange'),
  C('fred-weasley'), C('nymphadora-tonks'), C('dobby'), C('nicolas-flamel'), C('gellert-grindelwald'), C('kingsley-shacklebolt'),
  C('rufus-scrimgeour'), C('cornelius-fudge'), C('moaning-myrtle'), C('frank-longbottom'), C('alice-longbottom'), C('regulus-black'),
  C('kreacher'), C('vincent-crabbe'), C('bertha-jorkins'), C('sybill-trelawney'), C('viktor-krum'), C('fleur-delacour'),
  C('godric-gryffindor'), C('helga-hufflepuff'), C('rowena-ravenclaw'), C('salazar-slytherin'),
  C('teddy-lupin'), C('james-sirius-potter'), C('albus-severus-potter'), C('lily-luna-potter'),
  { id: 'ind.nagini', legal: 'free', location: '' },
];

const A = (o: Omit<ArtifactInstanceDef, 'unique'>): ArtifactInstanceDef => ({ ...o, unique: true });

/** Instâncias de objetos únicos (§82): identidade persistente, nunca duplicadas nem recriadas. */
export const ARTIFACT_INSTANCES: ArtifactInstanceDef[] = [
  A({ id: 'inst.philosophers-stone', definitionId: 'art.philosophers-stone', name: 'A Pedra Filosofal de Flamel', publicName: 'A Pedra Filosofal de Flamel', createdAt: { year: 1380 }, owner: 'char.nicolas-flamel', location: 'loc.gringotts', destroyMeans: ['owner-decision'] }),
  A({ id: 'inst.riddle-diary', definitionId: 'art.riddles-diary', name: 'O diário de Tom Riddle (horcrux)', publicName: 'Um diário antigo de capa preta', secretKey: 'horcrux:diary', createdAt: { year: 1943 }, owner: 'char.tom-riddle', location: '', destroyMeans: ['basilisk-fang', 'basilisk-venom', 'fiendfyre', 'sword-imbued'] }),
  A({ id: 'inst.gaunt-ring', definitionId: 'art.resurrection-stone', name: 'O anel dos Gaunt (horcrux)', publicName: 'Um anel antigo com uma pedra negra', secretKey: 'horcrux:ring', createdAt: { year: 1943 }, owner: '', location: 'loc.little-hangleton', destroyMeans: ['basilisk-venom', 'sword-imbued', 'fiendfyre'] }),
  A({ id: 'inst.slytherin-locket', definitionId: 'art.slytherin-locket', name: 'O medalhão de Slytherin (horcrux)', publicName: 'Um medalhão pesado com um S', secretKey: 'horcrux:locket', createdAt: { year: 1950 }, owner: 'char.tom-riddle', location: '', destroyMeans: ['basilisk-venom', 'sword-imbued', 'fiendfyre', 'basilisk-fang'] }),
  A({ id: 'inst.hufflepuff-cup', definitionId: 'art.hufflepuff-cup', name: 'A taça de Hufflepuff (horcrux)', publicName: 'Uma taça de ouro com um texugo', secretKey: 'horcrux:cup', createdAt: { year: 1950 }, owner: 'char.bellatrix-lestrange', location: 'loc.gringotts', destroyMeans: ['basilisk-fang', 'basilisk-venom', 'sword-imbued', 'fiendfyre'] }),
  A({ id: 'inst.ravenclaw-diadem', definitionId: 'art.ravenclaw-diadem', name: 'O diadema de Ravenclaw (horcrux)', publicName: 'Um diadema perdido', secretKey: 'horcrux:diadem', createdAt: { year: 1955 }, owner: '', location: 'loc.room-of-requirement', destroyMeans: ['fiendfyre', 'basilisk-fang', 'basilisk-venom', 'sword-imbued'] }),
  A({ id: 'inst.sword-of-gryffindor', definitionId: 'art.sword-of-gryffindor', name: 'A espada de Gryffindor', publicName: 'A espada de Gryffindor', createdAt: { year: 990 }, owner: 'inst.hogwarts', location: 'loc.headmasters-office', destroyMeans: [] }),
  A({ id: 'inst.elder-wand', definitionId: 'art.elder-wand', name: 'A Varinha das Varinhas', publicName: 'Uma varinha de sabugueiro', secretKey: 'hallow:wand', createdAt: { year: 1300 }, owner: 'char.gellert-grindelwald', location: '', destroyMeans: ['owner-decision'] }),
  A({ id: 'inst.goblet-of-fire', definitionId: 'art.goblet-of-fire', name: 'O Cálice de Fogo', publicName: 'O Cálice de Fogo', createdAt: { year: 1294 }, owner: 'inst.hogwarts', location: 'loc.hogwarts', destroyMeans: [] }),
];

/** Horcruxes (§42): a natureza é segredo; a destruição de todas é condição de acontecimentos. */
export const HORCRUX_INSTANCES = ['inst.riddle-diary', 'inst.gaunt-ring', 'inst.slytherin-locket', 'inst.hufflepuff-cup', 'inst.ravenclaw-diadem'];

/** Objetivos persistentes (§40): impedir uma ação não apaga o objetivo que a motivou. */
export const GOALS: GoalDef[] = [
  { id: 'goal.voldemort-power', ownerId: 'char.tom-riddle', label: 'Dominar a Grã-Bretanha bruxa', visibility: 'secret', initial: 'dormant' },
  { id: 'goal.voldemort-return', ownerId: 'char.tom-riddle', label: 'Recuperar um corpo', visibility: 'secret', initial: 'dormant' },
  { id: 'goal.voldemort-stone', ownerId: 'char.tom-riddle', label: 'Obter a Pedra Filosofal', visibility: 'secret', initial: 'dormant' },
  { id: 'goal.sirius-revenge', ownerId: 'char.sirius-black', label: 'Encontrar Pettigrew', visibility: 'secret', initial: 'dormant' },
  { id: 'goal.dumbledore-horcruxes', ownerId: 'char.albus-dumbledore', label: 'Descobrir e destruir as horcruxes', visibility: 'secret', initial: 'dormant' },
];

/** Fatos de base: o mundo ANTES do primeiro acontecimento modelado. */
export const BASE_FACTS: Record<string, FactValue> = {
  'hogwarts.open': false,
  'secrecy.statute': false,
  'ministry.exists': false,
  'ministry.control': 'legitimate',
  'ministry.minister': '',
  'grindelwald.power': 'none',
  'order.exists': false,
  'war.first': 'none',
  'war.second': 'none',
  'voldemort.state': 'embodied',
  'voldemort.servant': 'none',
  'voldemort.public': false,
  'voldemort.enemy-captive': false,
  'pettigrew.disguise': 'none',
  'pettigrew.alarmed': false,
  'basilisk.alive': true,
  'chamber.open': false,
  'dementors.hogwarts': false,
  'crouch-jr.impersonating': false,
  'triwizard.active': false,
  'triwizard.harry-champion': false,
  'triwizard.cedric-champion': false,
  'triwizard.winner': '',
  'graveyard.harry': false,
  'graveyard.cedric': false,
  'cedric.wary': false,
  'dumbledore.cursed': false,
  'dumbledore.warned-ring': false,
  'draco.task': false,
  'snape.vow': false,
  'umbridge.hogwarts': false,
  'dobby.free': false,
  'lockhart.memory-lost': false,
  'hogwarts.rebuilt': false,
  'harry.married-ginny': false,
  'remus.married-tonks': false,
  'quidditch.last-winner': '',
};

/** Conhecimentos "de livro" que o JOGADOR pode ter e o protagonista não (§29–§30). */
export const META_KNOWLEDGE_KEYS = ['pettigrew-is-scabbers', 'sirius-innocent', 'diary-danger', 'moody-impostor', 'cup-portkey', 'ring-curse', 'horcrux-theory', 'quirrell-servant'] as const;

/** Rótulos neutros dos conhecimentos (sem revelar o conteúdo a quem não sabe). */
export const KNOWLEDGE_LABEL: Record<string, string> = {
  'pettigrew-is-scabbers': 'O rato de estimação de um colega pode não ser um rato comum',
  'pettigrew-alive': 'Pedro Pettigrew está vivo',
  'sirius-innocent': 'Sirius Black pode ser inocente',
  'diary-danger': 'Um diário antigo é perigoso',
  'moody-impostor': 'O professor Moody pode não ser quem parece',
  'cup-portkey': 'A taça do torneio pode ser uma armadilha',
  'ring-curse': 'Um anel antigo carrega uma maldição',
  'horcrux-theory': 'Voldemort pode ter se protegido da morte com magia das trevas',
  'quirrell-servant': 'O professor Quirrell serve a alguém',
  'voldemort-returned': 'Voldemort voltou',
  'prophecy-partial': 'Parte de uma profecia',
  'crouch-jr-alive': 'Bartô Crouch Jr. está vivo',
  'triwizard-plan': 'Planos para o Torneio Tribruxo',
};
