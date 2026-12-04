/**
 * Acontecimentos da história (etapa 7.2) — o "roteiro aberto" do narrador local.
 *
 * Um acontecimento (beat) é um trecho de vida que o mestre pode narrar sem pedir escolha ao jogador:
 * a viagem, a chegada, a Seleção, o banquete, as aulas, as refeições, as tardes livres. O motor de
 * passagens (`engine/narrative/passage.ts`) encadeia acontecimentos, passando o tempo pelo motor
 * temporal, até um ponto de decisão, um acontecimento crítico ou o limite de ritmo.
 *
 * Regras do conteúdo:
 * - Texto ORIGINAL; nenhum trecho dos livros. Pessoas genéricas são marcadas como não canônicas.
 * - O protagonista nunca decide, fala ou sente algo importante aqui: só ações menores implícitas
 *   (andar, sentar, comer) e percepções. Decisões ficam nas `decision`.
 * - Nada concede itens, atributos ou relações: efeitos só pelo motor (tempo → `time-block`).
 * - Marcadores: ⟨2ª|3ª|1ª pessoa⟩, ⟪masc|fem|neutro⟫, {n} = nome, {casa} = casa atribuída.
 *   Parágrafo que começa com `@chave:` é fala da pessoa `chave` (ver `BEAT_ROLES`).
 */
import type { HOUSE_IDS } from '@/types/creationEnums';
import type { Approach, DecisionKind, IntentTag, SceneKind, Temperament } from '@/services/validation/narrativeSchemas';

export const STORY_BEATS_VERSION = '0.7.2-1';

export type HouseId = (typeof HOUSE_IDS)[number];
export const HOUSE_LABEL: Record<HouseId, string> = { gryffindor: 'Grifinória', slytherin: 'Sonserina', ravenclaw: 'Corvinal', hufflepuff: 'Lufa-Lufa' };

/** Pessoas dos acontecimentos: ids ESTÁVEIS (`npc:<chave>`), para a continuidade entre cenas. */
export const BEAT_ROLES: Record<string, { name: string; role: string; temperament: Temperament }> = {
  guia: { name: 'Professora responsável pelos alunos novos', role: 'professora', temperament: 'strict' },
  chapeu: { name: 'Chapéu Seletor', role: 'chapéu falante', temperament: 'curious' },
  lanterna: { name: 'Funcionário da escola com a lanterna', role: 'funcionário', temperament: 'warm' },
  'colega-a': { name: 'Colega de turma (Tamsin)', role: 'colega', temperament: 'curious' },
  'colega-b': { name: 'Colega de turma (Ravi)', role: 'colega', temperament: 'sarcastic' },
  monitor: { name: 'Monitor da casa', role: 'monitor', temperament: 'serious' },
  veterano: { name: 'Estudante mais velho', role: 'estudante', temperament: 'playful' },
  professora: { name: 'Professora da aula', role: 'professora', temperament: 'strict' },
  bibliotecario: { name: 'Bibliotecário de plantão', role: 'bibliotecário', temperament: 'serious' },
  vizinho: { name: 'Vizinho', role: 'vizinho', temperament: 'irritable' },
};

export interface DecisionOption {
  /** Sufixo do id da escolha (`dec-<beat>-<id>`). */
  id: string;
  text: string;
  approach: Approach;
  tags: IntentTag[];
  /** Ação do catálogo usada na resolução comum (decisões `meaningful`). */
  actionId: string;
  target?: string;
  quote?: string;
  risk?: 'none' | 'low' | 'moderate' | 'high';
  riskNote?: string;
}

export interface BeatDecision {
  kind: DecisionKind;
  prompt: string;
  /** Crítica = irreversível/importante: sempre para, mesmo com "parar em decisões" desligado. */
  critical: boolean;
  options: DecisionOption[];
}

export interface BeatDef {
  id: string;
  /** `story`: acontece uma vez, em ordem; `daily`: cotidiano, no máximo uma vez por dia. */
  kind: 'story' | 'daily';
  /** Ordem entre acontecimentos de história (menor primeiro). */
  order: number;
  title: string;
  sceneKind: SceneKind;
  placeId: string;
  location?: string;
  /** `school`: período letivo; `home`: mora com a família fora do período letivo. */
  context: 'school' | 'home';
  /** Só nestes cenários iniciais (história de chegada). */
  scenarios?: string[];
  /** Janela do dia em minutos [início, fim]: o acontecimento começa dentro dela. */
  window: [number, number];
  /** Dias da semana (0 = domingo). Ausente = todos. */
  weekdays?: number[];
  requires?: string[];
  forbids?: string[];
  /** Duração até o fim do trecho (ou até o ponto de decisão), passada pelo motor temporal. */
  minutes: number;
  activity: { id: string; category: 'training' | 'personal' | 'study' | 'social' | 'travel' };
  roles: string[];
  withFamily?: boolean;
  /** Variantes do texto (parágrafos). Uma é escolhida de forma repetível pelo dia. */
  variants: string[][];
  sets?: string[];
  /** Começa um capítulo novo com este título (o anterior é concluído antes, sem decisão pendente). */
  chapter?: string;
  decision?: BeatDecision;
  /** Chance (0–1) de o acontecimento ocorrer no dia, sorteada pelo motor. Ausente = sempre. */
  chance?: number;
  /** Ponto natural de pausa: devolve a palavra ao jogador mesmo sem decisão. */
  stop?: boolean;
  /** Elenco próprio (etapa 9: cenas sociais com NPCs da biblioteca), somado ao elenco canônico. */
  cast?: Record<string, { name: string; role: string }>;
}

const H = (h: number, m = 0) => h * 60 + m;
const WEEKDAYS = [1, 2, 3, 4, 5];
const WEEKEND = [0, 6];
/** Cenários que começam na chegada à escola: o cotidiano escolar só vem depois da primeira manhã. */
export const ARRIVAL_SCENARIOS = ['hogwarts-express', 'arriving-castle'];

const SUBJECTS = ['Feitiços', 'Transfiguração', 'Herbologia', 'Poções', 'História da Magia', 'Astronomia', 'Defesa Contra as Artes das Trevas'];
/** Matéria da aula do dia (repetível pela data; só apresentação). */
export const subjectFor = (day: number, slot: number) => SUBJECTS[(day * 2 + slot) % SUBJECTS.length] as string;

/* ---------------- Chegada a Hogwarts (história) ---------------- */

const ARRIVAL: BeatDef[] = [
  {
    id: 'hog-boats', kind: 'story', order: 10, title: 'A travessia do lago', sceneKind: 'travel', placeId: 'castle-grounds', location: 'Margem do lago, à noite',
    context: 'school', scenarios: ['hogwarts-express'], window: [H(17), H(23)], minutes: 45, activity: { id: 'travel', category: 'travel' }, roles: ['lanterna', 'colega-a', 'colega-b'],
    sets: ['arrived'],
    variants: [[
      'O trem desacelera até parar numa estação pequena, quase escondida pela noite. As portas se abrem para um ar frio que cheira a pedra molhada e a pinheiro, e por um instante ninguém sabe muito bem para onde ir.',
      'Uma lanterna balança acima das cabeças. Quem a segura é alguém grande, de voz larga, que chama os alunos do primeiro ano sem esperar resposta — e todos obedecem, porque a alternativa é ficar sozinho no escuro.',
      '@lanterna: Primeiro ano, por aqui! Cuidado com o degrau. Ninguém fica para trás, ouviram?',
      'O caminho desce até a margem de um lago negro e parado. Barcos pequenos esperam na água, quatro lugares em cada. ⟨Você divide|{n} divide|Divido⟩ um deles com dois colegas da viagem: Tamsin, que não para de perguntar coisas, e Ravi, que responde a todas com ironia.',
      'Os barcos começam a deslizar sozinhos. No meio do lago, alguém ofega — e então todos veem: o castelo, iluminado em centenas de janelas, empoleirado no alto do penhasco como se tivesse crescido ali.',
      '@colega-b: Bom. Pelo menos ninguém disse que era pequeno.',
      'A travessia termina numa espécie de gruta sob o castelo. Degraus de pedra sobem até uma porta enorme de madeira escura.',
    ]],
  },
  {
    id: 'hog-entrance-hall', kind: 'story', order: 20, title: 'Diante das portas do salão', sceneKind: 'important-decision', placeId: 'castle-grounds', location: 'Saguão de entrada do castelo',
    context: 'school', scenarios: ARRIVAL_SCENARIOS, window: [H(18), H(23, 30)], minutes: 20, activity: { id: 'free-time', category: 'personal' }, roles: ['guia', 'colega-a', 'colega-b'],
    variants: [[
      'O saguão de entrada é alto o bastante para que as vozes voltem com atraso. Archotes iluminam uma escadaria de mármore, e do outro lado de portas duplas chega o murmúrio de centenas de pessoas esperando alguma coisa.',
      'Uma professora de postura rígida aguarda no alto dos degraus. Não sorri, mas também não parece hostil — tem o ar de quem já fez aquilo muitas vezes e ainda leva a sério cada uma delas.',
      '@guia: Bem-vindos. Em instantes vocês entrarão no salão principal e serão selecionados para as suas casas. A casa de vocês será como uma família enquanto estiverem aqui. Acertos renderão pontos; quebras de regras custarão pontos. Esperem aqui, em silêncio.',
      'Ela atravessa as portas. O grupo se fecha um pouco mais. Alguém ajeita a gola; alguém ensaia em voz baixa uma resposta para uma prova que ninguém sabe qual é.',
      '@colega-a: Meu irmão disse que é um teste. Ele não disse de quê.',
      '@colega-b: O meu disse que tem que lutar com um trasgo. O meu irmão mente muito.',
      'As portas se abrem de novo. A professora faz um gesto curto: é hora.',
    ]],
  },
  {
    id: 'hog-sorting', kind: 'story', order: 30, title: 'A Seleção', sceneKind: 'important-decision', placeId: 'great-hall', location: 'Salão principal',
    context: 'school', scenarios: ARRIVAL_SCENARIOS, requires: ['beat:hog-entrance-hall'], window: [H(18), H(23, 59)], minutes: 25, activity: { id: 'free-time', category: 'personal' },
    roles: ['guia', 'chapeu', 'colega-a', 'colega-b'], chapter: 'A Seleção',
    variants: [[
      'O salão principal é maior por dentro do que qualquer coisa vista por fora. Quatro mesas compridas atravessam o espaço, cada uma cheia de estudantes que se viram ao mesmo tempo para olhar os recém-chegados. Velas flutuam sem apoio, e o teto não é teto: é o céu daquela noite, com nuvens e estrelas de verdade.',
      'Diante da mesa dos professores há um banquinho de três pernas e, sobre ele, um chapéu velho, remendado, tão gasto que parece ter sido usado por séculos. Então um rasgo perto da aba se abre — e o chapéu canta. A canção fala de coragem, de lealdade, de inteligência e de ambição, e termina dizendo que ninguém precisa ter medo de ser visto por inteiro.',
      'A professora desenrola um pergaminho longo e começa a chamar nomes. Um a um, os alunos sobem, sentam, recebem o chapéu na cabeça. Às vezes ele grita o nome da casa em um segundo; às vezes demora tanto que o salão inteiro prende a respiração.',
      'Tamsin é chamada antes. Ravi, logo depois. Cada mesa que comemora deixa um pouco mais de silêncio para quem ainda espera.',
      '@guia: {n}.',
      '⟨Você sobe|{n} sobe|Subo⟩ os degraus. O banquinho é mais baixo do que parecia. O chapéu desce sobre os olhos e o salão desaparece; resta só uma voz, perto demais, curiosa demais.',
      '@chapeu: Ora, ora. Uma cabeça nova, e nenhum livro dentro dela ainda… mas não está vazia. Nada aqui está decidido, sabia? Diga-me: o que você quer?',
    ]],
    decision: {
      kind: 'sorting', critical: true,
      prompt: 'O Chapéu Seletor espera. A casa definida agora é permanente.',
      options: [
        { id: 'hat', text: 'Deixar o Chapéu decidir sozinho', approach: 'wait', tags: ['passive'], actionId: 'wait' },
        { id: 'ask', text: 'Perguntar ao Chapéu o que ele enxerga em você', approach: 'investigate', tags: ['investigative'], actionId: 'ask', target: 'chapeu' },
        { id: 'req-gryffindor', text: 'Pedir, em pensamento, para ir para a Grifinória', approach: 'direct', tags: ['rational'], actionId: 'say', target: 'chapeu' },
        { id: 'req-hufflepuff', text: 'Pedir, em pensamento, para ir para a Lufa-Lufa', approach: 'direct', tags: ['kind'], actionId: 'say', target: 'chapeu' },
        { id: 'req-ravenclaw', text: 'Pedir, em pensamento, para ir para a Corvinal', approach: 'direct', tags: ['rational'], actionId: 'say', target: 'chapeu' },
        { id: 'req-slytherin', text: 'Pedir, em pensamento, para ir para a Sonserina', approach: 'direct', tags: ['rational'], actionId: 'say', target: 'chapeu' },
        { id: 'avoid-slytherin', text: 'Pedir só uma coisa: “Sonserina não”', approach: 'avoid', tags: ['cautious'], actionId: 'say', target: 'chapeu' },
        { id: 'avoid-gryffindor', text: 'Pedir só uma coisa: “Grifinória não”', approach: 'avoid', tags: ['cautious'], actionId: 'say', target: 'chapeu' },
        { id: 'argue', text: 'Discutir com o Chapéu sobre quem ele pensa que você é', approach: 'challenge', tags: ['provocative'], actionId: 'provoke', target: 'chapeu', risk: 'low', riskNote: 'O Chapéu tem opinião própria.' },
        { id: 'joke', text: 'Perguntar se ele já foi lavado alguma vez', approach: 'joke', tags: ['humorous'], actionId: 'joke', target: 'chapeu' },
        { id: 'silent', text: 'Pensar o mínimo possível e esperar acabar', approach: 'nothing', tags: ['passive'], actionId: 'stay-silent' },
      ],
    },
  },
  {
    id: 'hog-feast', kind: 'story', order: 40, title: 'O banquete de boas-vindas', sceneKind: 'meal', placeId: 'great-hall', location: 'Salão principal — mesa da {casa}',
    context: 'school', scenarios: ARRIVAL_SCENARIOS, requires: ['sorted'], window: [H(18), H(23, 59)], minutes: 75, activity: { id: 'meal', category: 'personal' }, roles: ['colega-a', 'colega-b', 'monitor'],
    sets: ['feast-done'],
    variants: [[
      'A mesa da {casa} recebe ⟨você|{n}|me⟩ com aplausos que duram mais do que a timidez permite aproveitar. Mãos estendidas, um lugar que abre no banco, alguém que diz um nome rápido demais para guardar.',
      'Quando o último aluno é selecionado, o diretor se levanta, diz meia dúzia de palavras que ninguém entende direito — e as travessas vazias se enchem de uma vez: assados, batatas de três jeitos, tortas, molhos, coisas que não têm nome em lugar nenhum fora dali.',
      '@monitor: Comam. Depois do banquete eu levo o primeiro ano até a sala comunal. A senha muda, então prestem atenção, porque eu não vou repetir.',
      'A conversa se espalha pela mesa. Os mais velhos contam histórias que provavelmente são mentira; os mais novos riem de nervoso. Alguém pergunta de onde ⟨você vem|{n} vem|eu venho⟩ e ouve a resposta com uma curiosidade sincera, sem julgamento.',
      'As sobremesas chegam quando ninguém mais aguenta comer, e todo mundo come assim mesmo. No fim, o diretor dá avisos sobre a floresta proibida e sobre corredores que não devem ser visitados, num tom tão casual que fica impossível saber se é brincadeira.',
    ]],
  },
  {
    id: 'hog-first-night', kind: 'story', order: 50, title: 'A primeira noite', sceneKind: 'rest', placeId: 'common-room', location: 'Sala comunal da {casa}',
    context: 'school', scenarios: ARRIVAL_SCENARIOS, requires: ['feast-done'], window: [H(19), H(23, 59)], minutes: 40, activity: { id: 'free-time', category: 'personal' }, roles: ['monitor', 'colega-a', 'colega-b'],
    sets: ['first-night'],
    variants: [[
      'O monitor conduz o primeiro ano por escadas que mudam de ideia, corredores com quadros que cochicham e uma passagem que só se abre com a senha certa. A sala comunal da {casa} é quente, cheia de poltronas desiguais e com uma lareira acesa como se estivesse esperando.',
      '@monitor: Dormitórios lá em cima. Café da manhã às sete. Horários amanhã cedo. Boa noite — e não se percam no primeiro dia, por favor.',
      'O dormitório tem camas de dossel e malas já colocadas ao pé de cada uma, sem que ninguém tenha visto quem as trouxe. Pela janela, o lago reflete uma lua quase cheia.',
      'Por um tempo, ninguém dorme. Conversas em voz baixa atravessam o quarto, primeiro sobre a Seleção, depois sobre casa, depois sobre nada. Uma a uma, as vozes se apagam.',
    ]],
  },
  {
    id: 'hog-first-morning', kind: 'story', order: 60, title: 'Os horários', sceneKind: 'meal', placeId: 'great-hall', location: 'Salão principal',
    context: 'school', scenarios: ARRIVAL_SCENARIOS, requires: ['first-night'], window: [H(7), H(9, 30)], minutes: 45, activity: { id: 'meal', category: 'personal' }, roles: ['monitor', 'colega-a', 'colega-b'],
    chapter: 'A primeira semana', sets: ['school-routine'], stop: true,
    variants: [[
      'A manhã chega cinzenta e cheia de barulho. No salão principal, o teto mostra nuvens baixas, e o cheiro de torrada parece mais forte do que deveria às sete da manhã.',
      'O monitor passa pela mesa distribuindo pergaminhos dobrados: os horários do primeiro ano. Feitiços, Transfiguração, Herbologia, Poções, História da Magia, Astronomia à meia-noite numa torre — e Defesa Contra as Artes das Trevas, com uma anotação à margem dizendo que a sala mudou.',
      '@colega-a: Astronomia à meia-noite? Isso é legal?',
      '@colega-b: É obrigatório. O que é pior.',
      'Correio chega pelo alto: corujas cruzam o salão e largam cartas e pacotes com uma pontaria nem sempre perfeita. A semana começa assim, sem cerimônia, como se tudo aquilo fosse normal. Para quase todo mundo ali, é.',
    ]],
  },
];

/* ---------------- Cotidiano escolar ---------------- */

const classBeat = (id: string, slot: number, window: [number, number], minutes: number): BeatDef => ({
  id, kind: 'daily', order: 0, title: slot === 0 ? 'Aula da manhã' : 'Aula da tarde', sceneKind: 'class', placeId: 'classroom', location: 'Sala de aula — {materia}',
  context: 'school', window, weekdays: WEEKDAYS, minutes, activity: { id: 'class', category: 'study' }, roles: ['professora', 'colega-a', 'colega-b'],
  variants: [
    [
      'A aula de {materia} começa sem rodeios. A professora escreve o tema no quadro e explica o princípio com paciência, mas sem repetir duas vezes.',
      'Durante a primeira parte, só anotações: definições, cuidados, a diferença entre saber o que um feitiço faz e conseguir fazê-lo. ⟨Você copia|{n} copia|Copio⟩ o que dá; o resto fica para depois.',
      '@professora: Ninguém aqui vai acertar na primeira vez. Se acertar, provavelmente foi sorte. Repitam.',
      'A segunda parte é prática. Varinhas erguidas, movimentos ensaiados no ar, um ou outro estalo inesperado. Ravi consegue arrancar uma faísca e finge que foi de propósito.',
      'Quando o sinal toca, metade da turma ainda está tentando. A professora passa uma leitura para a próxima aula.',
    ],
    [
      'A sala de {materia} cheira a pergaminho e a poeira de giz. A professora começa com uma pergunta, espera em silêncio e, quando ninguém responde, responde ela mesma — com um olhar que promete que da próxima vez vai esperar mais.',
      'O conteúdo do dia é básico, o que não quer dizer fácil. Há um vocabulário inteiro que todo mundo parece conhecer, menos quem cresceu longe da magia.',
      '@colega-a: Se quiser, depois eu te empresto minhas anotações. Minha letra é horrível, mas é completa.',
      'No fim, um exercício curto. Nada impressionante acontece em nenhuma carteira, e a professora parece achar isso perfeitamente esperado.',
    ],
  ],
});

const mealBeat = (id: string, title: string, window: [number, number], weekdays?: number[]): BeatDef => ({
  id, kind: 'daily', order: 0, title, sceneKind: 'meal', placeId: 'great-hall', location: 'Salão principal', context: 'school', window, weekdays, minutes: 40,
  activity: { id: 'meal', category: 'personal' }, roles: ['colega-a', 'colega-b'],
  variants: [
    ['O salão principal enche e esvazia em ondas. A mesa da {casa} já tem seus lugares de costume, ainda que ninguém tenha combinado nada.', '@colega-b: Se aparecer mais uma torta de rim, eu peço transferência de escola.', 'A conversa gira em torno das aulas, de quem se perdeu nas escadas e de um boato sobre o terceiro andar que ninguém confirma.'],
    ['Comida demais, tempo de menos. Tamsin lê um livro aberto ao lado do prato; Ravi rouba as batatas dela a cada página virada.', 'Pela janela alta, o céu do teto acompanha o de fora: hoje, nuvens.', '@colega-a: Você viu o mural? Tem aviso novo sobre voo. Acho que é para o primeiro ano.'],
    ['Na mesa da {casa}, os mais velhos discutem quadribol com uma seriedade que daria inveja a qualquer debate político. O primeiro ano escuta e finge entender.', 'Uma coruja atrasada pousa no meio das travessas e derruba um jarro de suco. Ninguém se incomoda muito.'],
  ],
});

const SCHOOL_DAILY: BeatDef[] = [
  mealBeat('school-breakfast', 'Café da manhã', [H(7), H(8, 30)], WEEKDAYS),
  classBeat('school-morning-class', 0, [H(9), H(10)], 120),
  mealBeat('school-lunch', 'Almoço', [H(12), H(13)], WEEKDAYS),
  classBeat('school-afternoon-class', 1, [H(13, 45), H(14, 30)], 100),
  {
    id: 'school-library', kind: 'daily', order: 0, title: 'Tarde na biblioteca', sceneKind: 'study', placeId: 'library', context: 'school', window: [H(15, 45), H(17)], weekdays: [1, 3, 5],
    minutes: 90, activity: { id: 'theory-study', category: 'study' }, roles: ['bibliotecario', 'colega-a'],
    variants: [
      ['A biblioteca é o único lugar do castelo em que o silêncio é regra e não sugestão. ⟨Você encontra|{n} encontra|Encontro⟩ uma mesa perto da janela e abre o livro da primeira aula da semana.', 'As palavras são estranhas no começo, depois um pouco menos. Tamsin aparece com uma pilha de livros maior do que ela e senta sem perguntar.', '@colega-a: Não estou te seguindo. É que esta mesa tem a melhor luz.', 'Quando o sino toca para o jantar, a lição está feita — não perfeita, mas feita.'],
      ['O bibliotecário observa cada estudante como se cada um fosse um risco à integridade das páginas. A tarde passa entre exercícios, um dicionário de termos mágicos e muitas consultas ao índice.', 'Algumas coisas começam a fazer sentido; outras ficam marcadas a lápis com um ponto de interrogação.'],
    ],
  },
  {
    id: 'school-grounds', kind: 'daily', order: 0, title: 'Tarde nos terrenos', sceneKind: 'exploration', placeId: 'castle-grounds', context: 'school', window: [H(15, 45), H(17)], weekdays: [2, 4],
    minutes: 90, activity: { id: 'leisure-walk', category: 'personal' }, roles: ['colega-b', 'veterano'],
    variants: [
      ['Depois das aulas, metade do castelo parece ter a mesma ideia: sair. O gramado fica cheio de mochilas largadas e de gente que finge estudar ao ar livre.', '@colega-b: Eu vim estudar. Estou estudando as nuvens. É Astronomia diurna.', 'O vento esfria quando o sol desce atrás das montanhas, e o caminho de volta ao castelo se enche de pressa.'],
      ['A beira do lago tem pedras planas boas para sentar e ruins para atirar. Um estudante mais velho tenta ensinar a fazer uma pedra quicar seis vezes e consegue duas.', 'Por um tempo, não há horário, nem casa, nem dever de casa. Só o lago, a floresta escura ao fundo e o castelo enorme por trás de tudo.'],
    ],
  },
  mealBeat('school-dinner', 'Jantar', [H(18, 30), H(19, 30)], WEEKDAYS),
  {
    id: 'school-evening', kind: 'daily', order: 0, title: 'Noite na sala comunal', sceneKind: 'study', placeId: 'common-room', location: 'Sala comunal da {casa}', context: 'school', window: [H(20), H(21, 30)],
    weekdays: [0, 1, 2, 3, 4], minutes: 75, activity: { id: 'theory-study', category: 'study' }, roles: ['colega-a', 'colega-b', 'veterano'],
    variants: [
      ['A sala comunal à noite é um campo de batalha de deveres de casa. Pergaminhos espalhados, tinteiros abertos, alguém lendo em voz alta para decorar.', '⟨Você termina|{n} termina|Termino⟩ o exercício de {materia} com a ajuda de três livros e de nenhuma certeza.', 'Perto da lareira, os mais velhos combinam algo em voz baixa e param de falar quando o primeiro ano chega perto demais.'],
    ],
  },
  {
    id: 'school-homework-copy', kind: 'daily', order: 0, title: 'Um pedido na sala comunal', sceneKind: 'drama', placeId: 'common-room', location: 'Sala comunal da {casa}', context: 'school', window: [H(21, 30), H(22)],
    weekdays: [1, 2, 3, 4], minutes: 10, activity: { id: 'conversation', category: 'social' }, roles: ['colega-b'], chance: 0.2,
    variants: [['Quando a sala começa a esvaziar, Ravi se aproxima com o pergaminho em branco e um sorriso que tenta parecer casual.', '@colega-b: Escuta… você terminou o dever? Eu só queria dar uma olhada. Para ver se estou no caminho certo. Que caminho, você pergunta. Exatamente.']],
    decision: {
      kind: 'meaningful', critical: false, prompt: 'Ravi quer copiar o seu dever de casa.',
      options: [
        { id: 'lend', text: 'Emprestar o dever sem fazer perguntas', approach: 'help', tags: ['kind'], actionId: 'help', target: 'colega-b' },
        { id: 'teach', text: 'Oferecer ajuda para ele fazer o próprio', approach: 'help', tags: ['kind', 'rational'], actionId: 'teach', target: 'colega-b' },
        { id: 'refuse', text: 'Recusar com educação', approach: 'talk', tags: ['diplomatic'], actionId: 'refuse', target: 'colega-b' },
        { id: 'trade', text: 'Trocar o dever por um favor futuro', approach: 'negotiate', tags: ['selfish'], actionId: 'trade', target: 'colega-b' },
        { id: 'joke', text: 'Fingir que o dever foi comido por uma coruja', approach: 'joke', tags: ['humorous'], actionId: 'joke', target: 'colega-b' },
        { id: 'ignore', text: 'Fingir que já está dormindo', approach: 'avoid', tags: ['passive'], actionId: 'ignore' },
      ],
    },
  },
  mealBeat('weekend-breakfast', 'Café da manhã sem pressa', [H(8), H(9, 30)], WEEKEND),
  {
    id: 'weekend-grounds', kind: 'daily', order: 0, title: 'Manhã livre', sceneKind: 'everyday', placeId: 'castle-grounds', context: 'school', window: [H(10), H(11)], weekdays: WEEKEND,
    minutes: 120, activity: { id: 'free-time', category: 'personal' }, roles: ['colega-a', 'colega-b'],
    variants: [['Fim de semana: nenhum sino, nenhuma aula, e um castelo inteiro ainda desconhecido. Os terrenos se enchem de gente que não tem nada para fazer e faz tudo ao mesmo tempo.', '@colega-a: Dizem que tem um corredor no quarto andar que muda de lugar aos sábados. Eu não acredito. Mas eu quero ver.', 'A manhã passa entre caminhadas, conversas sem rumo e uma tentativa frustrada de encontrar a cozinha.']],
  },
  {
    id: 'weekend-dare', kind: 'daily', order: 0, title: 'Um desafio à beira da floresta', sceneKind: 'conflict', placeId: 'castle-grounds', context: 'school', window: [H(11, 30), H(12)], weekdays: WEEKEND,
    minutes: 10, activity: { id: 'conversation', category: 'social' }, roles: ['veterano', 'colega-b'], chance: 0.25, requires: ['school-routine'],
    variants: [['Perto da cerca que separa os terrenos da floresta proibida, um estudante mais velho reúne um grupinho do primeiro ano.', '@veterano: Tradição da casa. Quem tocar naquela árvore torta ali dentro e voltar, ganha respeito eterno. Quem não for… bom, ninguém vai lembrar o seu nome mesmo.', 'Ravi olha para a árvore. Depois para ⟨você|{n}|mim⟩.']],
    decision: {
      kind: 'meaningful', critical: false, prompt: 'Um veterano desafia o primeiro ano a entrar na floresta proibida.',
      options: [
        { id: 'go', text: 'Aceitar o desafio e correr até a árvore', approach: 'impulsive', tags: ['risky', 'impulsive'], actionId: 'sneak', risk: 'high', riskNote: 'A floresta é proibida e perigosa.' },
        { id: 'refuse', text: 'Recusar e dizer que é uma regra idiota de seguir', approach: 'talk', tags: ['rational'], actionId: 'refuse', target: 'veterano' },
        { id: 'expose', text: 'Perguntar em voz alta se a tradição é dele mesmo', approach: 'provoke', tags: ['provocative'], actionId: 'provoke', target: 'veterano', risk: 'moderate' },
        { id: 'stop-friend', text: 'Segurar Ravi pelo braço antes que ele vá', approach: 'help', tags: ['kind', 'cautious'], actionId: 'help', target: 'colega-b' },
        { id: 'joke', text: 'Propor que o veterano vá primeiro, para mostrar como se faz', approach: 'joke', tags: ['humorous'], actionId: 'joke', target: 'veterano' },
        { id: 'leave', text: 'Ir embora e deixar o grupo decidir sozinho', approach: 'leave', tags: ['passive'], actionId: 'leave' },
      ],
    },
  },
  mealBeat('weekend-lunch', 'Almoço de sábado', [H(12, 30), H(13, 30)], WEEKEND),
  {
    id: 'weekend-library', kind: 'daily', order: 0, title: 'Tarde de estudos', sceneKind: 'study', placeId: 'library', context: 'school', window: [H(14), H(15)], weekdays: WEEKEND,
    minutes: 120, activity: { id: 'theory-study', category: 'study' }, roles: ['bibliotecario'],
    variants: [['A biblioteca no fim de semana pertence a poucos: os do quinto ano em pânico com exames, e alguns do primeiro ano tentando entender o que perderam na semana.', '⟨Você revisa|{n} revisa|Reviso⟩ as anotações da semana. Algumas palavras ainda parecem de outra língua; outras já soam quase familiares.']],
  },
  mealBeat('weekend-dinner', 'Jantar de fim de semana', [H(18, 30), H(19, 30)], WEEKEND),
];

/* ---------------- Cotidiano em casa (fora do período letivo) ---------------- */

const HOME_DAILY: BeatDef[] = [
  {
    id: 'home-breakfast', kind: 'daily', order: 0, title: 'Café da manhã em casa', sceneKind: 'meal', placeId: 'home-kitchen', context: 'home', window: [H(7, 30), H(9)], minutes: 40,
    activity: { id: 'meal', category: 'personal' }, roles: [], withFamily: true,
    variants: [
      ['A cozinha acorda antes de todo mundo: chaleira, rádio baixo, pão na torradeira. A conversa da família é feita de frases pela metade e de planos para o dia.', 'Ninguém tem pressa de verdade, mas todo mundo finge ter.'],
      ['O café da manhã é rápido e barulhento. Alguém procura uma chave; alguém reclama do tempo; alguém pergunta se ⟨você dormiu|{n} dormiu|eu dormi⟩ bem e não espera a resposta.'],
    ],
  },
  {
    id: 'home-morning', kind: 'daily', order: 0, title: 'Uma manhã comum', sceneKind: 'everyday', placeId: 'home-living', context: 'home', window: [H(9, 30), H(10, 30)], minutes: 120,
    activity: { id: 'free-time', category: 'personal' }, roles: [], withFamily: true,
    variants: [['A manhã se arrasta do jeito que só as manhãs de férias sabem. A casa tem seus barulhos de sempre, e o mundo lá fora parece longe.', 'Há tarefas pequenas, uma ou outra conversa, e tempo demais para pensar.']],
  },
  {
    id: 'home-lunch', kind: 'daily', order: 0, title: 'Almoço em família', sceneKind: 'meal', placeId: 'home-kitchen', context: 'home', window: [H(12), H(13)], minutes: 50,
    activity: { id: 'meal', category: 'personal' }, roles: [], withFamily: true,
    variants: [['O almoço reúne quem está em casa ao redor da mesa. A comida é simples e conhecida, do jeito que só a comida de casa consegue ser.', 'A conversa passa por contas, vizinhos e notícias, e volta sempre para os mesmos assuntos.']],
  },
  {
    id: 'home-afternoon', kind: 'daily', order: 0, title: 'Tarde no bairro', sceneKind: 'exploration', placeId: 'street', context: 'home', window: [H(14), H(15, 30)], minutes: 120,
    activity: { id: 'leisure-walk', category: 'personal' }, roles: ['vizinho'],
    variants: [['A rua do bairro tem o movimento de sempre: crianças, cachorros, um vizinho que reclama de tudo com a mesma energia de sempre.', 'A tarde passa devagar, entre uma volta no quarteirão e uma parada na praça.']],
  },
  {
    id: 'home-dinner', kind: 'daily', order: 0, title: 'Jantar em casa', sceneKind: 'meal', placeId: 'home-kitchen', context: 'home', window: [H(19), H(20)], minutes: 50,
    activity: { id: 'meal', category: 'personal' }, roles: [], withFamily: true,
    variants: [['O jantar é o único momento em que a casa inteira para ao mesmo tempo. Pratos passam de mão em mão; o dia de cada um é contado em versão resumida.']],
  },
  {
    id: 'home-evening', kind: 'daily', order: 0, title: 'Noite em família', sceneKind: 'everyday', placeId: 'home-living', context: 'home', window: [H(20, 15), H(21, 15)], minutes: 60,
    activity: { id: 'family-time', category: 'social' }, roles: [], withFamily: true,
    variants: [['A sala à noite tem a televisão ligada para ninguém e conversas que começam e não terminam. Aos poucos, cada um vai se recolhendo.']],
  },
];

export const STORY_BEATS: readonly BeatDef[] = [...ARRIVAL, ...SCHOOL_DAILY, ...HOME_DAILY];
export const findBeat = (id: string) => STORY_BEATS.find((b) => b.id === id);
