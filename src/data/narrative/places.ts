/**
 * Lugares e situações do narrador LOCAL (etapa 6). Conteúdo ORIGINAL e genérico: nenhum personagem
 * canônico, nenhum segredo, nenhum trecho dos livros (a lore completa é da etapa 7). Os papéis
 * genéricos ("colega de turma", "balconista") são marcados como não canônicos.
 *
 * Marcadores de texto: ⟨2ª pessoa|3ª pessoa|1ª pessoa⟩, ⟪masc|fem|neutro⟫, {n} = nome.
 */
import type { Approach, IntentTag, SceneKind, Temperament } from '@/services/validation/narrativeSchemas';

export interface GenericRole {
  key: string;
  name: string;
  role: string;
  temperament: Temperament;
}

export interface ChoiceSeed {
  text: string;
  actionId: string;
  approach: Approach;
  tags: IntentTag[];
  /** Papel genérico ou 'family' / 'any' (primeiro presente) / '' (sem alvo). */
  target?: string;
  quote?: string;
  risk?: 'none' | 'low' | 'moderate' | 'high';
  riskNote?: string;
  minutes?: number;
  /** Só oferecida se houver alguém presente. */
  needsPeople?: boolean;
}

export interface PlaceTemplate {
  id: string;
  label: string;
  kind: SceneKind;
  /** Palavras-chave normalizadas (sem acentos) para "vou até a biblioteca". */
  keywords: string[];
  /** Local do calendário (data/time/locations) quando existir. */
  timeLocationId: string | null;
  /** Lugar exige estar em período letivo de escola de magia. */
  school?: boolean;
  roles: GenericRole[];
  openings: string[];
  situations: string[];
  /** Detalhes observáveis (revelados por observar/investigar com sucesso). Sabor, nunca segredos. */
  details: string[];
  seeds: ChoiceSeed[];
}

const R = {
  classmateA: { key: 'colega-a', name: 'Colega de turma (Tamsin)', role: 'colega', temperament: 'curious' },
  classmateB: { key: 'colega-b', name: 'Colega de turma (Ravi)', role: 'colega', temperament: 'sarcastic' },
  teacher: { key: 'professor', name: 'Professora da aula', role: 'professora', temperament: 'strict' },
  librarian: { key: 'bibliotecario', name: 'Bibliotecário de plantão', role: 'bibliotecário', temperament: 'serious' },
  clerk: { key: 'balconista', name: 'Balconista', role: 'balconista', temperament: 'warm' },
  traveler: { key: 'viajante', name: 'Passageira desconhecida', role: 'passageira', temperament: 'aloof' },
  student: { key: 'estudante', name: 'Estudante mais velho', role: 'estudante', temperament: 'playful' },
  coworker: { key: 'colega-trabalho', name: 'Colega de trabalho (Odile)', role: 'colega de trabalho', temperament: 'anxious' },
  neighbor: { key: 'vizinho', name: 'Vizinho', role: 'vizinho', temperament: 'irritable' },
} satisfies Record<string, GenericRole>;

/** Escolhas que cabem em quase toda cena (a geração filtra pelo contexto e pela variedade). */
export const UNIVERSAL_SEEDS: ChoiceSeed[] = [
  { text: 'Observar com calma antes de decidir', actionId: 'observe', approach: 'observe', tags: ['cautious'], minutes: 10 },
  { text: 'Esperar para ver o que acontece', actionId: 'wait', approach: 'wait', tags: ['passive'], minutes: 15 },
  { text: 'Fazer um comentário engraçado', actionId: 'joke', approach: 'joke', tags: ['humorous'], quote: '', needsPeople: true },
  { text: 'Puxar conversa com alguém', actionId: 'say', approach: 'talk', tags: ['diplomatic'], target: 'any', needsPeople: true },
  { text: 'Perguntar o que está acontecendo', actionId: 'ask', approach: 'investigate', tags: ['investigative'], target: 'any', needsPeople: true },
  { text: 'Ignorar tudo e cuidar da própria vida', actionId: 'ignore', approach: 'ignore', tags: ['passive'] },
  { text: 'Ir embora sem dar explicações', actionId: 'leave', approach: 'leave', tags: ['impulsive'], risk: 'low', riskNote: 'Sair sem explicação pode ser malvisto.' },
  { text: 'Fazer uma reverência exagerada para ninguém em especial', actionId: 'perform', approach: 'absurd', tags: ['unusual', 'humorous'], needsPeople: true },
  { text: 'Ficar em silêncio', actionId: 'stay-silent', approach: 'nothing', tags: ['passive'], needsPeople: true },
  { text: 'Anotar no diário o que está sentindo', actionId: 'write-note', approach: 'study', tags: ['rational'], minutes: 10 },
  { text: 'Provocar alguém só para ver a reação', actionId: 'provoke', approach: 'provoke', tags: ['provocative', 'risky'], target: 'any', needsPeople: true, risk: 'moderate', riskNote: 'Provocações costumam gerar atrito.' },
  { text: 'Oferecer ajuda a quem parece precisar', actionId: 'help', approach: 'help', tags: ['kind'], target: 'any', needsPeople: true },
];

export const PLACES: readonly PlaceTemplate[] = [
  {
    id: 'home-living', label: 'Sala de casa', kind: 'everyday', keywords: ['casa', 'sala', 'lar'], timeLocationId: 'home', roles: [],
    openings: [
      '⟨Você está|{n} está|Estou⟩ na sala de casa. A luz da janela desenha um retângulo no tapete, e os sons comuns da casa preenchem o silêncio.',
      'A casa está no ritmo de sempre: uma porta que range, uma chaleira esquecida, passos no andar de cima. ⟨Você está|{n} está|Estou⟩ na sala.',
    ],
    situations: ['Um momento comum, sem nada marcado.', 'A rotina da casa segue sem pressa.'],
    details: ['Há uma pilha de cartas antigas sobre a mesa de canto.', 'Um livro esquecido no sofá está aberto numa página dobrada.', 'Pela janela, um gato da vizinhança observa a rua com desdém.'],
    seeds: [
      { text: 'Pegar um livro da estante e estudar um pouco', actionId: 'study', approach: 'study', tags: ['rational'], minutes: 120 },
      { text: 'Ajudar a arrumar a casa', actionId: 'help', approach: 'help', tags: ['kind'], target: 'family', needsPeople: true, minutes: 30 },
      { text: 'Deitar no sofá e descansar', actionId: 'rest', approach: 'rest', tags: ['passive'], minutes: 60 },
      { text: 'Conversar com um objeto da sala como se fosse uma pessoa', actionId: 'perform', approach: 'absurd', tags: ['unusual', 'humorous'] },
      { text: 'Sair para caminhar pelo bairro', actionId: 'walk', approach: 'rest', tags: [], minutes: 45 },
    ],
  },
  {
    id: 'home-kitchen', label: 'Cozinha de casa', kind: 'meal', keywords: ['cozinha', 'jantar', 'almoco', 'cafe da manha'], timeLocationId: 'home', roles: [],
    openings: ['A cozinha cheira a pão e a alguma coisa que passou do ponto. ⟨Você se senta|{n} se senta|Eu me sento⟩ à mesa.', 'Pratos, talheres e conversas pela metade: é hora de comer em casa.'],
    situations: ['Uma refeição comum em família.', 'A mesa está posta.'],
    details: ['Alguém deixou um bilhete preso à porta do armário.', 'A toalha da mesa tem uma mancha antiga em forma de ilha.'],
    seeds: [
      { text: 'Comer e prestar atenção nas conversas', actionId: 'eat', approach: 'rest', tags: [], minutes: 30 },
      { text: 'Contar como foi o dia', actionId: 'say', approach: 'talk', tags: ['kind'], target: 'family', needsPeople: true },
      { text: 'Reclamar da comida em voz alta', actionId: 'provoke', approach: 'provoke', tags: ['provocative'], target: 'family', needsPeople: true, risk: 'low', riskNote: 'Pode irritar quem cozinhou.' },
    ],
  },
  {
    id: 'street', label: 'Rua do bairro', kind: 'exploration', keywords: ['rua', 'bairro', 'praca', 'parque', 'fora'], timeLocationId: null, roles: [R.neighbor],
    openings: ['A rua tem o movimento de sempre: bicicletas, um cachorro latindo para nada, um vizinho regando plantas com atenção excessiva.'],
    situations: ['Nada de extraordinário: só o bairro vivendo o seu dia.'],
    details: ['Uma janela no fim da rua está sempre fechada, até de dia.', 'Alguém riscou um desenho de estrela na calçada.'],
    seeds: [
      { text: 'Caminhar sem rumo pelo bairro', actionId: 'walk', approach: 'rest', tags: [], minutes: 45 },
      { text: 'Cumprimentar o vizinho com entusiasmo exagerado', actionId: 'perform', approach: 'absurd', tags: ['humorous'], target: 'vizinho', needsPeople: true },
      { text: 'Voltar para casa', actionId: 'move', approach: 'direct', tags: [], minutes: 15 },
    ],
  },
  {
    id: 'shop', label: 'Loja de materiais', kind: 'shopping', keywords: ['loja', 'compras', 'comprar', 'beco', 'mercado'], timeLocationId: 'diagon-alley', roles: [R.clerk],
    openings: ['Prateleiras altas demais, etiquetas escritas à mão e um sininho que toca toda vez que a porta se abre. A balconista ergue os olhos ⟨para você|para {n}|para mim⟩.'],
    situations: ['Há uma lista de materiais a conferir.', 'A loja está cheia de coisas que ⟨você não conhece|{n} não conhece|não conheço⟩.'],
    details: ['Um caldeirão no canto tem uma etiqueta de preço riscada três vezes.', 'Um cliente apressado esqueceu um embrulho no balcão.'],
    seeds: [
      { text: 'Perguntar à balconista o que é indispensável', actionId: 'ask', approach: 'investigate', tags: ['rational'], target: 'balconista', needsPeople: true },
      { text: 'Pechinchar com uma proposta ridícula', actionId: 'negotiate', approach: 'negotiate', tags: ['humorous', 'unusual'], target: 'balconista', needsPeople: true, risk: 'low' },
      { text: 'Comprar os materiais da lista', actionId: 'trade', approach: 'direct', tags: [], target: 'balconista', needsPeople: true },
      { text: 'Fingir ser especialista nos objetos da loja', actionId: 'feign', approach: 'absurd', tags: ['unusual', 'humorous'], target: 'balconista', needsPeople: true, risk: 'low' },
    ],
  },
  {
    id: 'train', label: 'Vagão de trem', kind: 'travel', keywords: ['trem', 'vagao', 'expresso', 'estacao', 'plataforma'], timeLocationId: 'kings-cross', school: true, roles: [R.student, R.classmateA],
    openings: ['O vagão balança. Lá fora, o campo passa em faixas verdes e cinzentas. Na cabine, dois estudantes ainda decidem se vale a pena falar ⟨com você|com {n}|comigo⟩.'],
    situations: ['A viagem é longa e ninguém parece saber exatamente o que esperar.'],
    details: ['Um dos estudantes tem tinta seca nos dedos.', 'O carrinho de doces passa ao longe, devagar.'],
    seeds: [
      { text: 'Apresentar-se aos colegas de cabine', actionId: 'say', approach: 'talk', tags: ['diplomatic'], target: 'any', needsPeople: true },
      { text: 'Fingir que está dormindo para não conversar', actionId: 'feign', approach: 'avoid', tags: ['passive', 'unusual'] },
      { text: 'Inventar uma história impressionante sobre a própria família', actionId: 'deceive', approach: 'deceive', tags: ['deceptive'], target: 'any', needsPeople: true, risk: 'low', riskNote: 'Mentiras podem ser lembradas depois.' },
      { text: 'Olhar pela janela e pensar na vida', actionId: 'wait', approach: 'wait', tags: ['passive'], minutes: 30 },
    ],
  },
  {
    id: 'classroom', label: 'Sala de aula', kind: 'class', keywords: ['aula', 'sala de aula', 'classe', 'turma'], timeLocationId: 'hogwarts', school: true, roles: [R.teacher, R.classmateA, R.classmateB],
    openings: [
      'A aula já começou. A professora escreve no quadro com uma letra inclinada e, sem se virar, pergunta quem saberia explicar o princípio da lição do dia. Alguns colegas desviam o olhar ao mesmo tempo.',
      'Carteiras de madeira riscadas por gerações, cheiro de pergaminho e uma pergunta pairando no ar: a professora espera uma resposta da turma.',
    ],
    situations: ['A professora fez uma pergunta à turma e aguarda uma resposta.'],
    details: ['Um colega desenha na margem do pergaminho em vez de anotar.', 'Há um erro pequeno numa das linhas do quadro.', 'A professora consulta discretamente um relógio de bolso.'],
    seeds: [
      { text: 'Levantar a mão e responder com o que sabe', actionId: 'say', approach: 'direct', tags: ['rational'], target: 'professor', needsPeople: true },
      { text: 'Admitir que não sabe a resposta', actionId: 'say', approach: 'talk', tags: ['kind'], target: 'professor', quote: 'Eu não sei.', needsPeople: true },
      { text: 'Inventar uma resposta com toda a confiança', actionId: 'deceive', approach: 'deceive', tags: ['deceptive', 'risky'], target: 'professor', needsPeople: true, risk: 'moderate', riskNote: 'Professores costumam perceber respostas inventadas.' },
      { text: 'Fazer uma piada sobre a pergunta', actionId: 'joke', approach: 'joke', tags: ['humorous', 'risky'], target: 'professor', needsPeople: true, risk: 'moderate', riskNote: 'Interromper a aula pode render advertência.' },
      { text: 'Fingir um desmaio para escapar da pergunta', actionId: 'feign', approach: 'absurd', tags: ['unusual', 'risky'], target: 'professor', needsPeople: true, risk: 'moderate' },
      { text: 'Provocar a professora', actionId: 'provoke', approach: 'provoke', tags: ['provocative', 'risky'], target: 'professor', needsPeople: true, risk: 'high', riskNote: 'Desafiar uma professora pode resultar em punição.' },
      { text: 'Cochichar com o colega ao lado', actionId: 'say', approach: 'talk', tags: [], target: 'colega-b', needsPeople: true, risk: 'low' },
      { text: 'Anotar tudo com atenção', actionId: 'observe', approach: 'observe', tags: ['rational'], minutes: 15 },
    ],
  },
  {
    id: 'library', label: 'Biblioteca', kind: 'study', keywords: ['biblioteca', 'livros', 'estante'], timeLocationId: null, roles: [R.librarian],
    openings: ['Estantes até o teto, o farfalhar de páginas e um silêncio que parece vigiado. O bibliotecário de plantão ergue uma sobrancelha a cada ruído.'],
    situations: ['Um bom lugar para estudar — desde que em silêncio.'],
    details: ['Uma seção está separada por uma corda e uma placa de "acesso restrito".', 'Alguém deixou anotações a lápis num livro emprestado.'],
    seeds: [
      { text: 'Estudar até a próxima refeição', actionId: 'study', approach: 'study', tags: ['rational'], minutes: 120 },
      { text: 'Pedir ajuda ao bibliotecário para achar um livro', actionId: 'ask', approach: 'investigate', tags: ['rational'], target: 'bibliotecario', needsPeople: true },
      { text: 'Espiar a seção restrita', actionId: 'sneak', approach: 'investigate', tags: ['risky'], risk: 'moderate', riskNote: 'Áreas restritas costumam ter regras.' },
      { text: 'Ler algo por puro prazer', actionId: 'read', approach: 'rest', tags: [], minutes: 60 },
    ],
  },
  {
    id: 'common-room', label: 'Sala comunal', kind: 'social', keywords: ['sala comunal', 'dormitorio', 'quarto'], timeLocationId: 'hogwarts', school: true, roles: [R.classmateA, R.student],
    openings: ['Poltronas desiguais, uma lareira teimosa e conversas que se sobrepõem. Alguém joga uma partida de xadrez sem muita convicção.'],
    situations: ['O fim do dia escolar: cada um cuida de si.'],
    details: ['Há um aviso novo no mural.', 'Uma poltrona perto da lareira está sempre ocupada pelo mesmo estudante.'],
    seeds: [
      { text: 'Juntar-se à partida de xadrez', actionId: 'say', approach: 'talk', tags: ['diplomatic'], target: 'estudante', needsPeople: true, minutes: 30 },
      { text: 'Ler o aviso do mural', actionId: 'observe', approach: 'observe', tags: ['investigative'] },
      { text: 'Ir dormir cedo', actionId: 'sleep', approach: 'rest', tags: ['passive'], minutes: 480 },
    ],
  },
  {
    id: 'great-hall', label: 'Salão principal', kind: 'meal', keywords: ['salao principal', 'grande salao', 'refeitorio', 'banquete', 'mesa da casa'], timeLocationId: 'hogwarts', school: true, roles: [R.classmateA, R.classmateB, R.student],
    openings: [
      'Quatro mesas compridas, centenas de vozes ao mesmo tempo e um teto que parece não terminar. Travessas aparecem cheias e somem vazias sem que ninguém as carregue.',
      'O salão ecoa com talheres, risadas e conversas atravessadas de uma mesa para outra. O cheiro de pão quente chega antes de qualquer pensamento.',
    ],
    situations: ['Hora da refeição no salão principal.'],
    details: ['Na mesa dos professores, alguém lê o jornal sem tocar no prato.', 'Um estudante do último ano repete o mesmo pedaço de torta pela terceira vez.', 'As velas flutuam um pouco mais baixo perto da porta.'],
    seeds: [
      { text: 'Comer com calma e ouvir as conversas ao redor', actionId: 'observe', approach: 'observe', tags: ['cautious'], minutes: 30 },
      { text: 'Perguntar a alguém da mesa como foi o dia', actionId: 'ask', approach: 'talk', tags: ['diplomatic'], target: 'colega-a', needsPeople: true },
      { text: 'Experimentar o prato mais estranho da mesa', actionId: 'eat', approach: 'experiment', tags: ['unusual', 'humorous'] },
      { text: 'Sentar perto de quem está sozinho', actionId: 'help', approach: 'help', tags: ['kind'], target: 'colega-b', needsPeople: true },
    ],
  },
  {
    id: 'castle-grounds', label: 'Terrenos do castelo', kind: 'exploration', keywords: ['jardins', 'gramado', 'terrenos', 'lago', 'patio', 'campo'], timeLocationId: 'hogwarts', school: true, roles: [R.student],
    openings: [
      'O vento desce das colinas e arrasta folhas pelo gramado. Ao longe, o lago reflete um céu que muda de ideia a cada minuto.',
      'Estudantes espalhados pela grama, cada grupo num assunto. A floresta, na borda dos terrenos, parece observar de volta.',
    ],
    situations: ['Tempo livre ao ar livre, nos terrenos do castelo.'],
    details: ['Há uma trilha pouco usada que contorna o lago.', 'Alguém esqueceu um cachecol num banco de pedra.', 'Uma placa avisa que a floresta é proibida aos alunos.'],
    seeds: [
      { text: 'Caminhar até a beira do lago', actionId: 'walk', approach: 'investigate', tags: ['cautious'], minutes: 30 },
      { text: 'Deitar na grama e não pensar em nada', actionId: 'rest', approach: 'rest', tags: ['passive'], minutes: 45 },
      { text: 'Chegar perto da borda da floresta', actionId: 'sneak', approach: 'investigate', tags: ['risky'], risk: 'high', riskNote: 'A floresta é proibida aos alunos.' },
    ],
  },
  {
    id: 'workplace', label: 'Local de trabalho', kind: 'everyday', keywords: ['trabalho', 'escritorio', 'oficina', 'emprego'], timeLocationId: null, roles: [R.coworker],
    openings: ['Papéis demais, tempo de menos e um colega de trabalho que parece prestes a pedir um favor.'],
    situations: ['Mais um dia de trabalho comum.'],
    details: ['A pilha de pendências do colega cresceu desde ontem.', 'Há um quadro de avisos com uma vaga anunciada.'],
    seeds: [
      { text: 'Trabalhar concentrado', actionId: 'continue-activity', approach: 'direct', tags: ['rational'], minutes: 120 },
      { text: 'Perguntar ao colega se está tudo bem', actionId: 'ask', approach: 'help', tags: ['kind'], target: 'colega-trabalho', needsPeople: true },
      { text: 'Fingir estar ocupadíssimo para fugir do favor', actionId: 'feign', approach: 'avoid', tags: ['selfish', 'humorous'], target: 'colega-trabalho', needsPeople: true },
    ],
  },
];

export const findPlace = (id: string): PlaceTemplate | undefined => PLACES.find((p) => p.id === id);

/** Primeira cena por cenário inicial da criação (§10). */
export interface OpeningTemplate {
  placeId: string;
  kind: SceneKind;
  title: string;
  /** Parágrafos extras específicos do cenário (somam-se à abertura do lugar). */
  lines: string[];
  situation: string;
  /** Família presente (só faz sentido em casa). */
  withFamily: boolean;
  seeds: ChoiceSeed[];
}

export const SCENARIO_OPENINGS: Record<string, OpeningTemplate> = {
  'home-before-magic': {
    placeId: 'home-living', kind: 'everyday', title: 'Um dia comum', withFamily: true,
    lines: ['Nada indica que hoje seja diferente de ontem. Às vezes coisas estranhas acontecem perto ⟨de você|de {n}|de mim⟩ — uma porta que se fecha sozinha, um copo que não cai —, mas ninguém dá muita importância.'],
    situation: 'Um dia comum em casa.',
    seeds: [
      { text: 'Tentar repetir de propósito uma das "coisas estranhas"', actionId: 'cast-spell', approach: 'experiment', tags: ['creative', 'unusual'], risk: 'none' },
      { text: 'Perguntar à família se coisas estranhas já aconteceram com alguém', actionId: 'ask', approach: 'investigate', tags: ['investigative'], target: 'family', needsPeople: true },
    ],
  },
  'receiving-letter': {
    placeId: 'home-kitchen', kind: 'discovery', title: 'Uma carta inesperada', withFamily: true,
    lines: ['Entre as contas e os folhetos, há um envelope pesado, de papel grosso, endereçado ⟨a você|a {n}|a mim⟩ com uma precisão desconcertante. A família para de mastigar.'],
    situation: 'Uma carta endereçada ao protagonista acabou de chegar.',
    seeds: [
      { text: 'Abrir a carta na frente de todos', actionId: 'interact-object', approach: 'direct', tags: [] },
      { text: 'Esconder a carta e abrir sozinho mais tarde', actionId: 'sneak', approach: 'avoid', tags: ['cautious'] },
      { text: 'Declarar que é claramente uma pegadinha', actionId: 'joke', approach: 'joke', tags: ['humorous'], target: 'family', needsPeople: true },
      { text: 'Pedir que alguém da família leia em voz alta', actionId: 'ask', approach: 'talk', tags: [], target: 'family', needsPeople: true },
    ],
  },
  'preparing-supplies': {
    placeId: 'home-living', kind: 'everyday', title: 'A lista de materiais', withFamily: true,
    lines: ['Uma lista de materiais escolares está aberta sobre a mesa. Metade dos itens tem nomes que ninguém em casa sabe pronunciar com segurança.'],
    situation: 'É preciso decidir como e quando comprar os materiais.',
    seeds: [
      { text: 'Ler a lista item por item com atenção', actionId: 'observe', approach: 'observe', tags: ['rational'] },
      { text: 'Propor sair hoje mesmo para as compras', actionId: 'persuade', approach: 'talk', tags: [], target: 'family', needsPeople: true },
    ],
  },
  'diagon-alley': { placeId: 'shop', kind: 'shopping', title: 'Compras de materiais', withFamily: false, lines: ['Lá fora, a rua de comércio fervilha; aqui dentro, o tempo parece andar mais devagar.'], situation: 'Compras de materiais escolares.', seeds: [] },
  'hogwarts-express': { placeId: 'train', kind: 'travel', title: 'A viagem para a escola', withFamily: false, lines: ['A plataforma já ficou para trás. A partir daqui, ninguém sabe ainda quem ⟨você é|{n} é|eu sou⟩.'], situation: 'Viagem até a escola.', seeds: [] },
  'arriving-castle': {
    placeId: 'common-room', kind: 'important-decision', title: 'Chegada à escola', withFamily: false,
    lines: ['O castelo é maior do que qualquer descrição. A seleção para as casas ainda não aconteceu: por enquanto, todos são só alunos novos, esperando.'],
    situation: 'Chegada à escola; a casa ainda não foi definida.',
    seeds: [{ text: 'Perguntar a um estudante mais velho como é a seleção', actionId: 'ask', approach: 'investigate', tags: ['investigative'], target: 'estudante', needsPeople: true }],
  },
  'later-school-year': { placeId: 'classroom', kind: 'class', title: 'Mais um dia de aula', withFamily: false, lines: [], situation: 'Uma aula comum no meio do ano letivo.', seeds: [] },
  'after-graduation': { placeId: 'home-living', kind: 'everyday', title: 'Depois da escola', withFamily: false, lines: ['A escola terminou. Não há mais horários impostos por ninguém — o que é, ao mesmo tempo, ótimo e assustador.'], situation: 'Vida adulta sem rumo definido.', seeds: [] },
  'starting-profession': { placeId: 'workplace', kind: 'everyday', title: 'Primeiro dia de trabalho', withFamily: false, lines: ['É o começo de uma vida profissional. Ninguém aqui espera grandes coisas ainda — o que também significa que ninguém está olhando muito.'], situation: 'Início da vida profissional.', seeds: [] },
  'family-residence': { placeId: 'home-living', kind: 'everyday', title: 'Em casa', withFamily: true, lines: [], situation: 'Um dia em casa.', seeds: [] },
  custom: { placeId: 'home-living', kind: 'everyday', title: 'Começo', withFamily: true, lines: [], situation: 'Início da história no local escolhido.', seeds: [] },
};
