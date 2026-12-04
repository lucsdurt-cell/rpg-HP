/**
 * Geografia dos sete livros (etapa 7C). Descrições ORIGINAIS e resumidas; nenhum trecho das obras.
 * Nomes da tradução brasileira, conferidos no texto dos livros. Hierarquia por `parentId`.
 */
import { loc, since } from '../build';
import type { LocationDefinition } from '@/types/lore';

const B = { src: ['hp1', 'hp2', 'hp3', 'hp4', 'hp5', 'hp6', 'hp7'] };
const b = (...n: number[]) => ({ src: n.map((x) => `hp${x}`) });
const HW = 'loc.hogwarts';

export const LOCATIONS: LocationDefinition[] = [
  loc('country', null, { id: 'loc.great-britain', display: 'Grã-Bretanha', country: 'Reino Unido', summary: 'Onde se passa quase toda a história dos livros; a comunidade bruxa vive escondida entre trouxas.', p: B }),
  loc('city', 'loc.great-britain', { id: 'loc.london', display: 'Londres', country: 'Reino Unido', summary: 'Capital trouxa que esconde o Beco Diagonal, o Ministério da Magia, o St. Mungus e a plataforma do Expresso de Hogwarts.', p: B }),

  /* Hogwarts */
  loc('building', 'loc.scottish-highlands', {
    id: HW, display: 'Castelo de Hogwarts', aliases: ['Hogwarts'], country: 'Reino Unido', institutions: ['inst.hogwarts'],
    summary: 'Castelo enorme em terras isoladas, cheio de escadas que mudam de lugar, retratos falantes e passagens secretas.',
    access: 'Expresso de Hogwarts até Hogsmeade, depois barcos (primeiro ano) ou carruagens.',
    magical: ['não se pode aparatar nem desaparatar no terreno', 'trouxas veem só ruínas perigosas', 'aparelhos elétricos não funcionam'],
    restrictions: ['alunos não saem do castelo à noite', 'Floresta Proibida fechada aos alunos'],
    p: B,
  }),
  loc('region', 'loc.great-britain', { id: 'loc.scottish-highlands', display: 'Terras altas', summary: 'Região montanhosa e isolada onde ficam Hogwarts e Hogsmeade (a localização exata não é dita nos livros).', p: { ...B, conf: 'probable', notes: 'A Escócia é indicada em material complementar.' } }),
  loc('room', HW, { id: 'loc.great-hall', display: 'Salão Principal', summary: 'Salão das refeições e cerimônias, com quatro mesas compridas das casas, a mesa dos professores e um teto encantado que imita o céu.', magical: ['teto encantado que mostra o céu lá fora', 'velas flutuantes'], p: B }),
  loc('room', HW, { id: 'loc.entrance-hall', display: 'Saguão de Entrada', summary: 'Saguão de pedra com a grande escadaria de mármore; ali ficam as ampulhetas que contam os pontos das casas.', p: B }),
  loc('area', HW, { id: 'loc.gryffindor-tower', display: 'Torre da Grifinória', summary: 'Sala comunal e dormitórios da Grifinória, atrás do retrato da Mulher Gorda, que pede senha.', access: 'senha dita ao retrato da Mulher Gorda', p: B }),
  loc('area', HW, { id: 'loc.slytherin-dungeon', display: 'Sala comunal da Sonserina', summary: 'Sala comunal nas masmorras, sob o lago, com luz esverdeada; a entrada é uma parede de pedra que pede senha.', access: 'senha dita à parede de pedra', p: b(2) }),
  loc('area', HW, { id: 'loc.ravenclaw-tower', display: 'Torre da Corvinal', summary: 'Torre da Corvinal; a porta não pede senha, faz uma pergunta que precisa de resposta pensada.', access: 'responder ao enigma da aldrava', p: b(7) }),
  loc('area', HW, { id: 'loc.hufflepuff-basement', display: 'Sala comunal da Lufa-Lufa', summary: 'Sala comunal da Lufa-Lufa, perto das cozinhas, no subsolo do castelo.', p: { ...b(7), conf: 'probable', notes: 'Os livros só indicam que fica perto das cozinhas.' } }),
  loc('room', HW, { id: 'loc.hogwarts-kitchens', display: 'Cozinhas de Hogwarts', summary: 'Cozinha sob o Salão Principal onde trabalham dezenas de elfos domésticos; a entrada é um quadro de uma fruteira — faz-se cócegas na pera.', access: 'fazer cócegas na pera do quadro', requiresDiscovery: true, p: b(4) }),
  loc('room', HW, { id: 'loc.hogwarts-library', display: 'Biblioteca de Hogwarts', summary: 'Biblioteca vigiada por Madame Pince, com milhares de livros e uma Seção Reservada.', p: B }),
  loc('area', 'loc.hogwarts-library', { id: 'loc.restricted-section', display: 'Seção Reservada', summary: 'Parte da biblioteca com livros de magia avançada ou perigosa; só com autorização assinada por um professor.', restrictions: ['exige bilhete assinado por professor'], p: B }),
  loc('room', HW, { id: 'loc.hospital-wing', display: 'Ala Hospitalar', summary: 'Enfermaria de Madame Pomfrey; cura ossos quebrados numa noite, mas não desfaz tudo.', p: B }),
  loc('area', HW, { id: 'loc.astronomy-tower', display: 'Torre de Astronomia', summary: 'Torre mais alta do castelo, usada nas aulas noturnas de Astronomia.', p: B }),
  loc('room', HW, { id: 'loc.room-of-requirement', display: 'Sala Precisa', summary: 'Sala no sétimo andar que só aparece para quem passa três vezes diante dela pensando no que precisa, e se transforma nisso.', access: 'passar três vezes diante da parede pensando na necessidade', requiresDiscovery: true, p: b(5, 6, 7) }),
  loc('room', HW, { id: 'loc.chamber-of-secrets', display: 'Câmara Secreta', summary: 'Câmara construída por Salazar Slytherin sob o castelo; a entrada fica num banheiro e só abre para quem fala a língua das cobras.', access: 'ofidioglossia', requiresDiscovery: true, risks: ['basilisco (até 1993)'], visibility: 'hidden', p: b(2, 7) }),
  loc('area', HW, { id: 'loc.potions-dungeon', display: 'Masmorras', summary: 'Andar frio sob o castelo onde ficam a sala de Poções e a sala comunal da Sonserina.', p: B }),
  loc('area', HW, { id: 'loc.owlery', display: 'Corujal', summary: 'Torre onde moram as corujas da escola e dos alunos.', p: B }),
  loc('room', HW, { id: 'loc.headmasters-office', display: 'Sala do diretor', summary: 'Sala circular guardada por uma gárgula que pede senha; retratos dos antigos diretores, instrumentos de prata e a Penseira.', access: 'senha dita à gárgula', p: B }),
  loc('area', HW, { id: 'loc.hogwarts-grounds', display: 'Terrenos de Hogwarts', summary: 'Gramados em volta do castelo, com o lago, o campo de quadribol, a cabana de Hagrid e a orla da floresta.', p: B }),
  loc('area', 'loc.hogwarts-grounds', { id: 'loc.forbidden-forest', display: 'Floresta Proibida', summary: 'Floresta densa e proibida aos alunos, onde vivem centauros, acromântulas, unicórnios e coisas piores.', risks: ['acromântulas', 'centauros hostis a invasores', 'criaturas perigosas'], restrictions: ['proibida aos alunos'], p: B }),
  loc('area', 'loc.hogwarts-grounds', { id: 'loc.black-lake', display: 'Lago', summary: 'Lago grande e escuro dos terrenos, com uma lula gigante e sereianos no fundo.', p: B }),
  loc('area', 'loc.hogwarts-grounds', { id: 'loc.quidditch-pitch', display: 'Campo de quadribol', summary: 'Estádio com arquibancadas das casas e três aros em cada ponta.', p: B }),
  loc('building', 'loc.hogwarts-grounds', { id: 'loc.hagrids-hut', display: 'Cabana de Hagrid', summary: 'Casinha de madeira na orla da floresta, morada do guarda-caça.', p: B }),
  loc('poi', 'loc.hogwarts-grounds', { id: 'loc.whomping-willow', display: 'Salgueiro Lutador', summary: 'Árvore violenta plantada nos anos 1970; esconde a entrada de um túnel até a Casa dos Gritos.', risks: ['galhos que atacam quem chega perto'], p: b(2, 3) }),

  /* Hogsmeade */
  loc('locality', 'loc.scottish-highlands', { id: 'loc.hogsmeade', display: 'Hogsmeade', summary: 'Único povoado inteiramente bruxo da Grã-Bretanha; alunos do terceiro ano em diante podem visitá-lo em fins de semana escolhidos, com autorização.', restrictions: ['visita de alunos só a partir do terceiro ano e com autorização'], p: B }),
  loc('building', 'loc.hogsmeade', { id: 'loc.three-broomsticks', display: 'Três Vassouras', summary: 'Bar acolhedor de Madame Rosmerta, famoso pela cerveja amanteigada.', p: b(3, 4, 5, 6) }),
  loc('building', 'loc.hogsmeade', { id: 'loc.honeydukes', display: 'Dedosdemel', summary: 'Loja de doces bruxos; uma passagem secreta liga o porão ao castelo.', p: b(3) }),
  loc('building', 'loc.hogsmeade', { id: 'loc.zonkos', display: 'Zonko', summary: 'Loja de logros e brincadeiras.', p: b(3) }),
  loc('building', 'loc.hogsmeade', { id: 'loc.hogs-head', display: 'Cabeça de Javali', summary: 'Taberna sombria e suja, frequentada por gente que não quer ser vista; o dono é Aberforth Dumbledore.', p: b(1, 5, 7) }),
  loc('building', 'loc.hogsmeade', { id: 'loc.shrieking-shack', display: 'Casa dos Gritos', summary: 'Casa abandonada tida como a mais mal-assombrada do país; os gritos vinham de um aluno lobisomem nos anos 1970.', p: b(3, 7) }),

  /* Londres bruxa */
  loc('district', 'loc.london', { id: 'loc.diagon-alley', display: 'Beco Diagonal', summary: 'Rua comercial bruxa escondida atrás do Caldeirão Furado: varinhas, livros, caldeirões, vestes, corujas e o banco.', access: 'tocar os tijolos certos no muro dos fundos do Caldeirão Furado', p: B }),
  loc('building', 'loc.london', { id: 'loc.leaky-cauldron', display: 'Caldeirão Furado', summary: 'Pub encardido em Londres que os trouxas não enxergam; é a passagem para o Beco Diagonal.', p: B }),
  loc('building', 'loc.diagon-alley', { id: 'loc.gringotts', display: 'Gringotes', summary: 'Banco dos bruxos, administrado por duendes; cofres no subsolo, alcançados por carrinhos, alguns guardados por dragões.', institutions: ['inst.gringotts'], risks: ['proteções contra ladrões'], p: B }),
  loc('building', 'loc.diagon-alley', { id: 'loc.ollivanders', display: 'Olivaras', summary: 'Loja estreita de varinhas, com milhares de caixas empilhadas até o teto; a varinha escolhe o bruxo.', p: b(1, 4, 7) }),
  loc('building', 'loc.diagon-alley', { id: 'loc.flourish-and-blotts', display: 'Floreios e Borrões', summary: 'Livraria onde os alunos compram o material da lista.', p: b(1, 2) }),
  loc('building', 'loc.diagon-alley', { id: 'loc.madam-malkins', display: 'Madame Malkin', summary: 'Loja de vestes para todas as ocasiões.', p: b(1, 6) }),
  loc('building', 'loc.diagon-alley', { id: 'loc.weasleys-wizard-wheezes', display: 'Gemialidades Weasley', existence: since(1996, null, null, 'i'), summary: 'Loja de logros de Fred e Jorge Weasley, aberta depois que saíram de Hogwarts.', p: b(6) }),
  loc('district', 'loc.london', { id: 'loc.knockturn-alley', display: 'Travessa do Tranco', summary: 'Ruela ao lado do Beco Diagonal dedicada às artes das trevas.', risks: ['comércio de objetos das trevas', 'gente perigosa'], p: b(2, 6) }),
  loc('building', 'loc.knockturn-alley', { id: 'loc.borgin-and-burkes', display: 'Borgin & Burkes', summary: 'Loja de antiguidades e objetos das trevas da Travessa do Tranco.', p: b(2, 6) }),
  loc('building', 'loc.london', { id: 'loc.ministry-of-magic', display: 'Ministério da Magia', institutions: ['inst.ministry-of-magic'], summary: 'Sede do governo bruxo, muitos andares abaixo das ruas de Londres; visitantes entram por uma cabine telefônica.', access: 'cabine telefônica de visitantes ou lareiras da Rede de Flu', p: b(5, 7) }),
  loc('area', 'loc.ministry-of-magic', { id: 'loc.department-of-mysteries', display: 'Departamento de Mistérios', summary: 'Andar secreto onde se estudam o tempo, a morte, o pensamento e as profecias.', visibility: 'specialist', requiresDiscovery: true, p: b(5) }),
  loc('building', 'loc.london', { id: 'loc.st-mungos', display: 'Hospital St. Mungus para Doenças e Acidentes Mágicos', aliases: ['St. Mungus'], summary: 'Hospital bruxo escondido atrás da vitrine de uma loja de departamentos fechada.', p: b(5) }),
  loc('poi', 'loc.london', { id: 'loc.kings-cross', display: "Estação de King's Cross", summary: 'Estação de trem trouxa; entre as plataformas nove e dez fica a passagem para a plataforma do Expresso.', p: B }),
  loc('poi', 'loc.kings-cross', { id: 'loc.platform-nine-three-quarters', display: 'Plataforma nove e meia', summary: 'Plataforma escondida de onde parte o Expresso de Hogwarts, às onze horas de 1º de setembro; entra-se atravessando a barreira.', access: 'atravessar a barreira entre as plataformas nove e dez', p: B }),
  loc('building', 'loc.london', { id: 'loc.grimmauld-place', display: 'Largo Grimmauld, número 12', summary: 'Casa sombria da família Black, protegida por feitiços; sede da Ordem da Fênix a partir de 1995.', requiresDiscovery: true, p: b(5, 7) }),

  /* Outros lugares */
  loc('locality', 'loc.great-britain', { id: 'loc.little-whinging', display: 'Little Whinging', summary: 'Subúrbio trouxa e arrumado em Surrey.', p: B }),
  loc('building', 'loc.little-whinging', { id: 'loc.privet-drive', display: 'Rua dos Alfeneiros, nº 4', summary: 'Casa dos Dursley, onde Harry cresceu, num armário sob a escada até os 11 anos.', magical: ['proteção ligada ao sangue da mãe de Harry enquanto ele a chamasse de lar (até os 17 anos)'], p: B }),
  loc('locality', 'loc.great-britain', { id: 'loc.ottery-st-catchpole', display: 'Ottery St. Catchpole', summary: 'Vila perto da Toca; também moram por ali os Lovegood e os Diggory.', p: b(4) }),
  loc('building', 'loc.ottery-st-catchpole', { id: 'loc.the-burrow', display: 'A Toca', summary: 'Casa torta e remendada da família Weasley, que parece de pé só por magia.', p: B }),
  loc('locality', 'loc.great-britain', { id: 'loc.godrics-hollow', display: "Godric's Hollow", summary: 'Vila de população mista onde os Potter viviam quando foram atacados em 31 de outubro de 1981.', p: b(7) }),
  loc('locality', 'loc.great-britain', { id: 'loc.little-hangleton', display: 'Little Hangleton', summary: 'Vila da família Riddle trouxa e do casebre dos Gaunt; o cemitério foi palco do retorno de Voldemort.', p: b(4, 6) }),
  loc('building', 'loc.little-hangleton', { id: 'loc.riddle-house', display: 'Casa dos Riddle', summary: 'Casarão no alto da colina, onde a família Riddle trouxa foi morta em 1943.', p: b(4) }),
  loc('poi', 'loc.little-hangleton', { id: 'loc.little-hangleton-graveyard', display: 'Cemitério de Little Hangleton', summary: 'Cemitério onde Voldemort recuperou o corpo, em junho de 1995.', p: b(4) }),
  loc('building', 'loc.great-britain', { id: 'loc.spinners-end', display: 'Rua da Fiação', summary: 'Rua pobre de uma cidade industrial onde Severo Snape tem a casa da família.', p: b(6) }),
  loc('building', 'loc.great-britain', { id: 'loc.shell-cottage', display: 'Chalé das Conchas', summary: 'Casa de Gui e Fleur à beira-mar, refúgio em 1998.', p: b(7) }),
  loc('building', 'loc.great-britain', { id: 'loc.malfoy-manor', display: 'Mansão dos Malfoy', summary: 'Casa luxuosa dos Malfoy em Wiltshire, quartel de Voldemort em 1997–98.', p: b(7) }),
  loc('building', 'loc.great-britain', { id: 'loc.azkaban', display: 'Azkaban', summary: 'Prisão bruxa numa ilha no mar do Norte, guardada por dementadores até 1998.', risks: ['dementadores'], p: B }),
  loc('building', null, { id: 'loc.nurmengard', display: 'Nurmengard', summary: 'Prisão construída por Grindelwald, onde ele mesmo ficou preso depois de 1945.', p: b(7) }),
];

