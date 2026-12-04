/**
 * Criaturas, animais conhecidos, objetos, vassouras, esporte e transporte dos sete livros
 * (etapa 7D). Descrições ORIGINAIS e resumidas; nomes da tradução brasileira, conferidos no texto.
 */
import { artifact, broom, creature, d, dv, generic, individual, since, span } from '../build';
import type { ArtifactDefinition, BroomDefinition, CreatureDefinition, CreatureIndividualDefinition, GenericDefinition } from '@/types/lore';

const B = { src: ['hp1', 'hp2', 'hp3', 'hp4', 'hp5', 'hp6', 'hp7'] };
const b = (...n: number[]) => ({ src: n.map((x) => `hp${x}`) });
const C = (id: string) => `char.${id}`;

export const CREATURES: CreatureDefinition[] = [
  creature({ id: 'creature.house-elf', display: 'Elfo doméstico', sentient: true, summary: 'Pequenos servos mágicos ligados a uma família ou a Hogwarts; só são libertados se o dono lhes der uma peça de roupa.', abilities: ['aparatam onde bruxos não podem', 'magia própria poderosa'], needs: ['obedecer ao dono (por magia e costume)'], p: B }),
  creature({ id: 'creature.goblin', display: 'Duende', sentient: true, summary: 'Seres inteligentes que dirigem Gringotes; excelentes ourives, com conceito próprio de posse.', abilities: ['metalurgia mágica'], p: B }),
  creature({ id: 'creature.centaur', display: 'Centauro', sentient: true, habitat: ['Floresta Proibida'], summary: 'Metade humano, metade cavalo; leem os astros e desconfiam de bruxos que se metem em seus assuntos.', risks: ['hostis a quem invade seu território'], p: b(1, 5, 7) }),
  creature({ id: 'creature.giant', display: 'Gigante', sentient: true, summary: 'Seres enormes e violentos, reduzidos a poucas tribos nas montanhas.', risks: ['força enorme', 'resistência a feitiços'], p: b(4, 5) }),
  creature({ id: 'creature.werewolf', display: 'Lobisomem', sentient: true, summary: 'Humano que vira lobo na lua cheia; a mordida transmite a condição.', risks: ['mordida em noite de lua cheia transmite a licantropia'], legal: 'Sofrem forte discriminação legal e social.', p: b(3, 6) }),
  creature({ id: 'creature.merpeople', display: 'Sereiano', sentient: true, habitat: ['lago de Hogwarts'], summary: 'Povo aquático de pele acinzentada, que vive no fundo do lago; fora d’água, a fala deles soa como gritos.', p: b(4) }),
  creature({ id: 'creature.dementor', display: 'Dementador', summary: 'Seres encapuzados que sugam a felicidade; o beijo deixa a vítima sem alma. Guardam Azkaban até 1998.', risks: ['desespero e frio', 'beijo que tira a alma'], abilities: ['invisíveis para trouxas'], p: b(3, 5, 7) }),
  creature({ id: 'creature.thestral', display: 'Testrálio', summary: 'Cavalos alados esqueléticos que só quem já viu a morte enxerga; puxam as carruagens de Hogwarts.', p: b(5, 7) }),
  creature({ id: 'creature.hippogriff', display: 'Hipogrifo', summary: 'Metade cavalo, metade águia; orgulhoso: é preciso fazer reverência e esperar a resposta.', risks: ['ataca quem o insulta'], p: b(3) }),
  creature({ id: 'creature.phoenix', display: 'Fênix', summary: 'Ave que renasce das cinzas; as lágrimas curam e carrega pesos enormes.', abilities: ['renascimento', 'lágrimas curativas'], p: b(2, 4) }),
  creature({ id: 'creature.basilisk', display: 'Basilisco', summary: 'Serpente gigante cujo olhar mata; ver o reflexo apenas petrifica. Foge do canto do galo.', risks: ['olhar mortal', 'veneno'], p: b(2) }),
  creature({ id: 'creature.acromantula', display: 'Acromântula', habitat: ['Floresta Proibida'], summary: 'Aranha gigante que fala e come gente.', risks: ['veneno', 'enxames'], p: b(2, 6) }),
  creature({ id: 'creature.dragon', display: 'Dragão', summary: 'Grandes répteis cuspidores de fogo, criados em reservas; no Torneio Tribruxo aparece o Rabo-Córneo Húngaro.', risks: ['fogo', 'força enorme'], p: b(1, 4, 7) }),
  creature({ id: 'creature.unicorn', display: 'Unicórnio', habitat: ['Floresta Proibida'], summary: 'Cavalo branco e puro; beber seu sangue prolonga a vida a um preço terrível.', p: b(1) }),
  creature({ id: 'creature.boggart', display: 'Bicho-papão', summary: 'Ser que vive em lugares escuros e assume a forma do que mais assusta quem o encontra.', p: b(3, 5) }),
  creature({ id: 'creature.inferius', display: 'Inferius', aliases: ['inferi'], summary: 'Cadáver animado por magia das trevas; teme fogo e luz.', risks: ['arrasta para a água'], p: b(6) }),
  creature({ id: 'creature.troll', display: 'Trasgo', summary: 'Ser enorme, forte e burro.', risks: ['força enorme'], p: b(1) }),
  creature({ id: 'creature.pixie', display: 'Diabrete', summary: 'Pequenos seres azuis da Cornualha que fazem uma bagunça enorme.', p: b(2) }),
  creature({ id: 'creature.grindylow', display: 'Grindylow', habitat: ['lago de Hogwarts'], summary: 'Demônio d’água de dedos longos e frágeis.', p: b(3, 4) }),
  creature({ id: 'creature.gnome', display: 'Gnomo de jardim', summary: 'Praga de jardim retirada girando e jogando por cima da cerca.', p: b(2) }),
  creature({ id: 'creature.niffler', display: 'Pelúcio', summary: 'Bicho de focinho comprido que adora coisas brilhantes e escava atrás delas.', p: b(4) }),
  creature({ id: 'creature.blast-ended-skrewt', display: 'Explosivin', summary: 'Cruza criada por Hagrid: explosiva, ferroadora e quase impossível de cuidar.', p: b(4) }),
  creature({ id: 'creature.cat', display: 'Gato', summary: 'Animal de estimação permitido em Hogwarts.', p: b(1, 3) }),
  creature({ id: 'creature.dog', display: 'Cachorro', summary: 'Cães comuns ou mágicos; Hagrid tem vários.', p: B }),
  creature({ id: 'creature.toad', display: 'Sapo', summary: 'Animal de estimação permitido em Hogwarts.', p: b(1) }),
  creature({ id: 'creature.snake', display: 'Cobra', summary: 'Serpentes comuns ou mágicas; ofidioglotas conversam com elas.', p: b(1, 2, 4, 7) }),
  creature({ id: 'creature.owl', display: 'Coruja', summary: 'Entregam as cartas e encomendas dos bruxos.', p: B }),
];

export const CREATURE_INDIVIDUALS: CreatureIndividualDefinition[] = [
  individual({ id: 'ind.hedwig', display: 'Edwiges', speciesId: 'creature.owl', ownerIds: [C('harry-potter')], birth: null, death: d(1997, 7, null, 'i'), summary: 'Coruja-das-neves de Harry, presente de aniversário de Hagrid.', p: b(1, 7) }),
  individual({ id: 'ind.fawkes', display: 'Fawkes', speciesId: 'creature.phoenix', ownerIds: [C('albus-dumbledore')], summary: 'Fênix de Dumbledore; salva Harry na Câmara Secreta.', p: b(2, 4, 5, 6) }),
  individual({ id: 'ind.buckbeak', display: 'Bicuço', aliases: ['Asafugaz'], speciesId: 'creature.hippogriff', ownerIds: [C('rubeus-hagrid')], summary: 'Hipogrifo de Hagrid, condenado depois de ferir Draco e salvo por Harry e Hermione.', p: b(3, 5, 7) }),
  individual({ id: 'ind.crookshanks', display: 'Bichento', speciesId: 'creature.cat', ownerIds: [C('hermione-granger')], summary: 'Gato de Hermione, meio amasso, muito esperto, que desconfia de Perebas.', p: b(3) }),
  individual({ id: 'ind.fang', display: 'Canino', speciesId: 'creature.dog', ownerIds: [C('rubeus-hagrid')], summary: 'Cachorro enorme e medroso de Hagrid.', p: B }),
  individual({ id: 'ind.norbert', display: 'Norberto', speciesId: 'creature.dragon', ownerIds: [C('rubeus-hagrid')], summary: 'Filhote de dragão norueguês que Hagrid choca em 1992 e é levado para a Romênia.', p: b(1) }),
  individual({ id: 'ind.aragog', display: 'Aragogue', speciesId: 'creature.acromantula', ownerIds: [C('rubeus-hagrid')], death: d(1997, 4, null, 'i'), summary: 'Acromântula criada por Hagrid, patriarca da colônia da Floresta Proibida.', p: b(2, 6) }),
  individual({ id: 'ind.fluffy', display: 'Fofo', speciesId: 'creature.dog', ownerIds: [C('rubeus-hagrid')], summary: 'Cão de três cabeças que guarda o alçapão em 1991–92; dorme com música.', p: b(1) }),
  individual({ id: 'ind.trevor', display: 'Trevo', speciesId: 'creature.toad', ownerIds: [C('neville-longbottom')], summary: 'Sapo de Neville, que vive fugindo.', p: b(1, 4) }),
  individual({ id: 'ind.errol', display: 'Errol', speciesId: 'creature.owl', ownerIds: [C('arthur-weasley')], summary: 'Coruja velhíssima dos Weasley, que vive caindo exausta.', p: b(2, 3) }),
  individual({ id: 'ind.pigwidgeon', display: 'Pichitinho', speciesId: 'creature.owl', ownerIds: [C('ron-weasley')], summary: 'Corujinha agitada que Sirius dá a Rony.', p: b(3, 4) }),
  individual({ id: 'ind.nagini', display: 'Nagini', speciesId: 'creature.snake', ownerIds: [C('tom-riddle')], death: d(1998, 5, 2, 's'), summary: 'Cobra enorme de Voldemort.', p: b(4, 7) }),
];

export const ARTIFACTS: ArtifactDefinition[] = [
  artifact({ id: 'art.philosophers-stone', display: 'Pedra Filosofal', creatorIds: ['char.nicolas-flamel'], powers: ['transforma metal em ouro', 'produz o Elixir da Vida'], states: [dv('destruída', since(1992, 6, null, 'i'))], locations: [dv('escondida em Hogwarts, atrás de proteções dos professores', span(d(1991, 7, 31), d(1992, 6, null, 'i')), 'loc.hogwarts')], summary: 'Única pedra conhecida, de Nicolau Flamel; destruída depois da tentativa de roubo em 1992.', p: b(1) }),
  artifact({ id: 'art.mirror-of-erised', display: 'Espelho de Ojesed', powers: ['mostra o desejo mais profundo de quem olha'], summary: 'Espelho que mostra o que mais se deseja; muitos definharam diante dele.', p: b(1) }),
  artifact({ id: 'art.sorting-hat', display: 'Chapéu Seletor', powers: ['lê a mente de quem o veste e escolhe a casa', 'pode entregar a espada de Gryffindor a quem precisar'], locations: [dv('sala do diretor', { from: null, to: null }, 'loc.headmasters-office')], summary: 'Chapéu velho e remendado que canta e decide a casa de cada aluno novo.', p: B }),
  artifact({ id: 'art.sword-of-gryffindor', display: 'Espada de Gryffindor', creatorIds: [], powers: ['absorve o que a fortalece', 'aparece para um grifinório que precise dela'], summary: 'Espada de prata feita por duendes, com rubis no punho.', p: b(2, 7) }),
  artifact({ id: 'art.marauders-map', display: 'Mapa do Maroto', creatorIds: [C('james-potter'), C('sirius-black'), C('remus-lupin'), C('peter-pettigrew')], powers: ['mostra Hogwarts e onde cada pessoa está, em tempo real'], owners: [dv('Fred e Jorge Weasley', span(null, d(1993, 12, null, 'i'))), dv('Harry Potter', since(1993, 12, null, 'i'), C('harry-potter'))], summary: 'Pergaminho criado por Aluado, Rabicho, Almofadinhas e Pontas; só se revela com a frase certa.', p: b(3) }),
  artifact({ id: 'art.time-turner', display: 'Vira-Tempo', unique: false, powers: ['volta algumas horas no tempo'], summary: 'Ampulheta num colar que faz voltar horas no tempo; controlada pelo Ministério.', p: b(3, 5) }),
  artifact({ id: 'art.pensieve', display: 'Penseira', powers: ['guarda lembranças e permite revê-las por dentro'], locations: [dv('sala do diretor', { from: null, to: null }, 'loc.headmasters-office')], summary: 'Bacia de pedra onde se depositam lembranças para revê-las.', p: b(4, 5, 6) }),
  artifact({ id: 'art.goblet-of-fire', display: 'Cálice de Fogo', powers: ['escolhe os campeões do Torneio Tribruxo', 'cria um contrato mágico'], summary: 'Taça de madeira que escolhe os campeões do torneio.', p: b(4) }),
  artifact({ id: 'art.deluminator', display: 'Desiluminador', creatorIds: [C('albus-dumbledore')], powers: ['apaga e devolve as luzes', 'guia o dono até quem ele procura'], owners: [dv('Alvo Dumbledore', span(null, d(1997, 6, null, 'i')), C('albus-dumbledore')), dv('Rony Weasley', since(1997, 8, 1, 'i'), C('ron-weasley'))], summary: 'Isqueiro que tira e devolve a luz das lâmpadas.', p: b(5, 7) }),
  artifact({ id: 'art.vanishing-cabinet', display: 'Armário Sumidouro', unique: false, powers: ['liga dois armários: o que entra num sai no outro'], summary: 'Par de armários ligados, um em Hogwarts e outro na Borgin & Burkes, usado para invadir o castelo em 1997.', p: b(2, 6) }),
  artifact({ id: 'art.elder-wand', display: 'Varinha das Varinhas', powers: ['a varinha mais poderosa do mundo, segundo a lenda'], visibility: 'secret', summary: 'Uma das Relíquias da Morte; passa a quem derrota o dono anterior.', p: b(7) }),
  artifact({ id: 'art.resurrection-stone', display: 'Pedra da Ressurreição', powers: ['traz sombras dos mortos, sem devolvê-los à vida'], visibility: 'secret', summary: 'Uma das Relíquias da Morte; esteve engastada no anel dos Gaunt.', p: b(7) }),
  artifact({ id: 'art.invisibility-cloak', display: 'Capa da Invisibilidade', powers: ['invisibilidade que não se desgasta'], owners: [dv('Tiago Potter', span(null, d(1981, 10, 31)), C('james-potter')), dv('Harry Potter', since(1991, 12, 25), C('harry-potter'))], summary: 'Capa herdada que Harry ganha no primeiro Natal; mais tarde se revela uma das Relíquias da Morte.', p: b(1, 7) }),
  artifact({ id: 'art.riddles-diary', display: 'Diário de Tom Riddle', creatorIds: [C('tom-riddle')], visibility: 'secret', states: [dv('destruído', since(1993, 5, null, 'i'))], summary: 'Diário que guardava a lembrança de Tom aos 16 anos; destruído com uma presa de basilisco.', p: b(2, 6) }),
  artifact({ id: 'art.slytherin-locket', display: 'Medalhão de Slytherin', visibility: 'secret', summary: 'Medalhão de ouro herdado pelos Gaunt; transformado por Voldemort em Horcrux.', p: b(6, 7) }),
  artifact({ id: 'art.hufflepuff-cup', display: 'Taça de Hufflepuff', visibility: 'secret', summary: 'Pequena taça de ouro com um texugo; transformada por Voldemort em Horcrux.', p: b(6, 7) }),
  artifact({ id: 'art.ravenclaw-diadem', display: 'Diadema de Ravenclaw', visibility: 'secret', summary: 'Diadema perdido de Rowena Ravenclaw; escondido na Sala Precisa como Horcrux.', p: b(7) }),
  artifact({ id: 'art.remembrall', display: 'Lembrol', unique: false, powers: ['fica vermelho quando o dono esqueceu alguma coisa'], summary: 'Bola de vidro que avisa que algo foi esquecido, sem dizer o quê.', p: b(1) }),
  artifact({ id: 'art.sneakoscope', display: 'Bisbilhoscópio', unique: false, powers: ['gira e apita perto de alguém suspeito'], summary: 'Pião de vidro que denuncia gente desonesta por perto.', p: b(3, 4) }),
  artifact({ id: 'art.howler', display: 'Berrador', unique: false, powers: ['grita a mensagem com a voz de quem escreveu'], summary: 'Carta vermelha que explode em gritos se não for aberta.', p: b(2, 5) }),
];

export const BROOMS: BroomDefinition[] = [
  broom({ id: 'broom.nimbus-2000', display: 'Nimbus 2000', maker: 'Nimbus', released: d(1991, null, null, 'i'), summary: 'Vassoura de corrida que Harry ganha no primeiro ano.', p: b(1) }),
  broom({ id: 'broom.nimbus-2001', display: 'Nimbus 2001', maker: 'Nimbus', released: d(1992, null, null, 'i'), summary: 'Modelo seguinte; Lúcio Malfoy dá sete ao time da Sonserina.', p: b(2) }),
  broom({ id: 'broom.firebolt', display: 'Firebolt', released: d(1993, null, null, 'i'), summary: 'A vassoura de corrida mais rápida da época; Harry ganha uma de Sirius.', p: b(3) }),
  broom({ id: 'broom.cleansweep', display: 'Cleansweep', summary: 'Linha antiga e popular de vassouras.', p: b(1, 5) }),
  broom({ id: 'broom.comet', display: 'Comet', summary: 'Linha de vassouras comum entre alunos.', p: b(1, 3) }),
];

export const CULTURE: GenericDefinition[] = [
  generic('sport', { id: 'sport.quidditch', display: 'Quadribol', points: ['sete jogadores por time', 'goles, dois balaços e o pomo de ouro', 'capturar o pomo vale 150 pontos e encerra o jogo'], summary: 'Esporte bruxo jogado em vassouras; em Hogwarts, as casas disputam a Taça de Quadribol.', p: B }),
  generic('transport', { id: 'transport.hogwarts-express', display: 'Expresso de Hogwarts', points: ['parte de King’s Cross às 11h de 1º de setembro', 'chega a Hogsmeade à noite'], summary: 'Trem vermelho a vapor que leva os alunos até Hogsmeade.', p: B }),
  generic('transport', { id: 'transport.floo-network', display: 'Rede de Flu', points: ['Pó de Flu jogado na lareira', 'dizer o destino com clareza'], summary: 'Viagem pelas lareiras ligadas à rede.', p: b(2, 4, 5) }),
  generic('transport', { id: 'transport.knight-bus', display: 'Nôitibus Andante', points: ['chamado estendendo a mão da varinha à beira da rua'], summary: 'Ônibus roxo de três andares para bruxos perdidos.', p: b(3) }),
  generic('transport', { id: 'transport.portkey', display: 'Chave de portal', points: ['objeto comum enfeitiçado', 'leva quem o toca ao destino na hora marcada'], summary: 'Objeto que transporta quem encosta nele.', p: b(4) }),
  generic('law', { id: 'law.underage-magic', display: 'Restrição à magia de menores', norm: 'law', jurisdiction: 'inst.ministry-of-magic', points: ['menores de 17 anos não podem fazer magia fora da escola', 'o Ministério detecta pelo rastreador'], summary: 'Lei que proíbe bruxos menores de idade de fazer magia fora de Hogwarts.', p: b(2, 5, 7) }),
  generic('law', { id: 'law.statute-of-secrecy', display: 'Estatuto Internacional de Sigilo', norm: 'law', jurisdiction: 'inst.icw', summary: 'Lei mundial que obriga a comunidade bruxa a se esconder dos trouxas.', p: b(2, 4, 5) }),
  generic('concept', { id: 'concept.horcrux', display: 'Horcrux', visibility: 'secret', points: ['exige um assassinato para partir a alma', 'Voldemort fez vários'], summary: 'Objeto onde se esconde um pedaço da alma, para não morrer. Magia das trevas das mais terríveis.', p: b(6, 7) }),
  generic('concept', { id: 'concept.deathly-hallows', display: 'Relíquias da Morte', points: ['Varinha das Varinhas', 'Pedra da Ressurreição', 'Capa da Invisibilidade'], summary: 'Três objetos lendários do conto dos três irmãos; quem os reúne seria o "senhor da morte".', p: b(7) }),
  generic('concept', { id: 'concept.blood-status', display: 'Pureza do sangue', norm: 'prejudice', points: ['sangue-puro', 'mestiço', 'nascido trouxa', 'aborto'], summary: 'Preconceito de parte da sociedade bruxa contra nascidos trouxas, xingados de "sangue-ruim".', p: B }),
];
