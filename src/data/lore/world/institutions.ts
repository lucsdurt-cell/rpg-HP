/**
 * Instituições e organizações dos sete livros (etapa 7C). Descrições ORIGINAIS e resumidas.
 * Mudanças de comando ao longo do tempo ficam em afirmações datadas.
 */
import { d, fact, inst, since, span } from '../build';
import type { InstitutionDefinition } from '@/types/lore';

const B = { src: ['hp1', 'hp2', 'hp3', 'hp4', 'hp5', 'hp6', 'hp7'] };
const b = (...n: number[]) => ({ src: n.map((x) => `hp${x}`) });

export const INSTITUTIONS: InstitutionDefinition[] = [
  inst('institution', {
    id: 'inst.hogwarts', display: 'Escola de Magia e Bruxaria de Hogwarts', aliases: ['Hogwarts'], locationId: 'loc.hogwarts', country: 'Reino Unido',
    purpose: 'Formar jovens bruxos da Grã-Bretanha e da Irlanda em sete anos de estudo.',
    structure: ['diretor', 'vice-diretor', 'diretores das casas', 'professores', 'monitores e monitores-chefes', 'zelador', 'guarda-caça'],
    school: {
      languages: ['inglês'], entryAge: 11, divisions: ['Grifinória', 'Lufa-Lufa', 'Corvinal', 'Sonserina'],
      admission: 'Carta enviada a quem completa 11 anos com magia registrada; nascidos trouxas recebem visita de um professor.',
      specialties: ['N.O.M.s no quinto ano', 'N.I.E.M.s no sétimo ano', 'Taça das Casas', 'Taça de Quadribol'],
      traditions: ['Seleção pelo Chapéu Seletor no banquete de abertura', 'chegada dos alunos novos de barco pelo lago', 'banquetes de Dia das Bruxas, Natal e encerramento', 'visitas a Hogsmeade a partir do terceiro ano'],
    },
    summary: 'Escola fundada há mais de mil anos por Godrico Gryffindor, Helga Hufflepuff, Rowena Ravenclaw e Salazar Slytherin.',
    facts: [
      fact('hogwarts:founders', 'Fundada por quatro bruxos, um por casa; Slytherin saiu depois de brigar por admitir alunos nascidos trouxas.', 'public'),
      fact('hogwarts:snape-head', 'Severo Snape é diretor no ano letivo de 1997–98, com os Carrow como professores.', 'public', { valid: span(d(1997, 9, 1), d(1998, 5, 2, 's')) }),
      fact('hogwarts:umbridge-head', 'Dolores Umbridge assume a direção depois da fuga de Dumbledore.', 'public', { valid: span(d(1996, 4, null, 'i'), d(1996, 6, null, 'i')) }),
    ],
    p: B,
  }),
  inst('institution', { id: 'inst.durmstrang', display: 'Instituto Durmstrang', country: 'norte da Europa (local mantido em segredo)', purpose: 'Escola de magia com fama de ensinar artes das trevas.', school: { languages: [], entryAge: null, divisions: [], admission: 'Não aceita nascidos trouxas.', specialties: ['artes das trevas (estudo)'], traditions: ['chegou ao Torneio Tribruxo num navio que surgiu do lago'] }, summary: 'Escola rival do Torneio Tribruxo de 1994–95; Karkaroff era o diretor e Vítor Krum, o campeão.', p: b(4) }),
  inst('institution', { id: 'inst.beauxbatons', display: 'Academia de Beauxbatons', country: 'França', purpose: 'Escola de magia francesa.', school: { languages: ['francês'], entryAge: null, divisions: [], admission: null, specialties: [], traditions: ['chegou ao Torneio Tribruxo numa carruagem puxada por cavalos alados'] }, summary: 'Escola dirigida por Madame Maxime; Fleur Delacour foi a campeã no Torneio Tribruxo.', p: b(4) }),
  inst('institution', {
    id: 'inst.ministry-of-magic', display: 'Ministério da Magia', locationId: 'loc.ministry-of-magic', country: 'Reino Unido',
    purpose: 'Governar a comunidade bruxa britânica e mantê-la escondida dos trouxas.',
    structure: ['Ministro da Magia', 'Departamento de Execução das Leis da Magia (Seção de Aurores, Seção de Controle do Uso Indevido da Magia)', 'Departamento de Mistérios', 'Departamento de Cooperação Internacional em Magia', 'Departamento de Jogos e Esportes Mágicos', 'Departamento para Regulamentação e Controle das Criaturas Mágicas', 'Seção de Controle do Mau Uso dos Artefatos dos Trouxas'],
    summary: 'Governo bruxo britânico. Os ministros dos livros são Cornélio Fudge, Rufo Scrimgeour, Pio Thicknesse (sob a Maldição Imperius) e Kingsley Shacklebolt.',
    facts: [
      fact('ministry:fudge', 'Cornélio Fudge é o Ministro da Magia e nega o retorno de Voldemort até junho de 1996.', 'public', { valid: span(null, d(1996, 7, null, 'i')) }),
      fact('ministry:scrimgeour', 'Rufo Scrimgeour, ex-chefe dos aurores, é Ministro da Magia.', 'public', { valid: span(d(1996, 7, null, 'i'), d(1997, 8, 1, 'i')) }),
      fact('ministry:fallen', 'O Ministério cai sob o controle de Voldemort; Pio Thicknesse é ministro sob a Maldição Imperius e nascidos trouxas são perseguidos.', 'public', { valid: span(d(1997, 8, 1, 'i'), d(1998, 5, 2, 's')) }),
      fact('ministry:kingsley', 'Kingsley Shacklebolt é Ministro da Magia interino depois da Batalha de Hogwarts.', 'public', { valid: since(1998, 5, 2, 's') }),
    ],
    p: B,
  }),
  inst('institution', { id: 'inst.wizengamot', display: 'Suprema Corte dos Bruxos', aliases: ['Wizengamot'], purpose: 'Tribunal e assembleia legislativa da comunidade bruxa britânica.', locationId: 'loc.ministry-of-magic', summary: 'Corte de dezenas de membros com vestes cor de ameixa; julgou Harry pelo uso de magia em agosto de 1995.', p: b(4, 5) }),
  inst('institution', { id: 'inst.gringotts', display: 'Banco Gringotes', locationId: 'loc.gringotts', purpose: 'Guardar o ouro e os objetos de valor dos bruxos.', structure: ['duendes administradores', 'cofres de alta segurança no subsolo'], summary: 'Único banco bruxo da Grã-Bretanha, administrado por duendes. Tido como o lugar mais seguro do mundo depois de Hogwarts.', p: B }),
  inst('institution', { id: 'inst.daily-prophet', display: 'O Profeta Diário', purpose: 'Jornal diário da comunidade bruxa.', summary: 'Principal jornal bruxo; nos anos de 1995 a 1998 publica a versão que interessa ao Ministério.', p: B }),
  inst('institution', { id: 'inst.the-quibbler', display: 'O Pasquim', purpose: 'Revista excêntrica editada por Xenofílio Lovegood.', summary: 'Revista de teorias estranhas que publica a entrevista de Harry sobre a volta de Voldemort em 1996.', p: b(5, 7) }),
  inst('institution', { id: 'inst.st-mungos', display: 'Hospital St. Mungus', locationId: 'loc.st-mungos', purpose: 'Tratar doenças e acidentes mágicos.', summary: 'Hospital bruxo de Londres, com curandeiros de vestes verde-limão.', p: b(5) }),
  inst('institution', { id: 'inst.icw', display: 'Confederação Internacional dos Bruxos', purpose: 'Coordenar as comunidades bruxas dos países e manter o Estatuto de Sigilo.', summary: 'Organismo internacional bruxo; Dumbledore foi o Chefe Supremo.', p: B }),
  inst('organization', { id: 'org.order-of-the-phoenix', display: 'Ordem da Fênix', purpose: 'Combater Voldemort e os Comensais da Morte.', structure: ['liderada por Dumbledore', 'membros adultos que juram segredo'], locationId: 'loc.grimmauld-place', visibility: 'secret', summary: 'Sociedade secreta fundada por Dumbledore na primeira guerra e reunida de novo em 1995.', p: b(5, 6, 7) }),
  inst('organization', { id: 'org.death-eaters', display: 'Comensais da Morte', purpose: 'Servir Voldemort e impor a supremacia dos sangues-puros.', structure: ['círculo íntimo', 'seguidores marcados com a Marca Negra no antebraço'], summary: 'Seguidores de Voldemort, marcados com a Marca Negra.', p: B }),
  inst('organization', { id: 'org.dumbledores-army', display: 'Armada de Dumbledore', aliases: ['A.D.'], existence: span(d(1995, 10, null, 'i'), null), purpose: 'Aprender Defesa Contra as Artes das Trevas na prática, escondido de Umbridge.', locationId: 'loc.room-of-requirement', visibility: 'secret', summary: 'Grupo de alunos fundado em 1995 e ensinado por Harry; volta a se reunir em 1997–98.', p: b(5, 7) }),
  inst('organization', { id: 'org.inquisitorial-squad', display: 'Brigada Inquisitorial', existence: span(d(1996, 3, null, 'i'), d(1996, 6, null, 'i')), purpose: 'Ajudar Umbridge a vigiar e punir alunos.', summary: 'Alunos escolhidos por Umbridge, quase todos da Sonserina, com poder de tirar pontos.', p: b(5) }),
  inst('organization', { id: 'org.spew', display: 'F.A.L.E.', aliases: ['Fundo de Apoio à Liberação dos Elfos'], existence: since(1994, 10, null, 'i'), purpose: 'Defender os direitos dos elfos domésticos.', summary: 'Campanha criada por Hermione no quarto ano, com poucos membros convictos.', p: b(4) }),
];
