/**
 * Bateria de avaliação dos modelos WebLLM (etapa 7.1). Textos e critérios ficam em dados.
 * As verificações automáticas são heurísticas simples e objetivas; a qualidade narrativa é
 * avaliada pela nota que o próprio usuário dá (1–5) na página de protótipo. Nenhum número é
 * inventado: tudo vem da execução real no navegador do usuário.
 */
export type BatteryCaseId = 'narrative' | 'free-action' | 'json' | 'rules' | 'dialogue' | 'recall' | 'long-session';

export interface BatteryTurn {
  role: 'system' | 'user' | 'assistant';
  content: string;
}

export interface BatteryCase {
  id: BatteryCaseId;
  label: string;
  goal: string;
  /** Conversa enviada. Em 'long-session' os turnos do usuário são enviados um a um. */
  turns: BatteryTurn[];
  maxTokens: number;
  /** 'narration' = esquema real do jogo (aiNarrationSchema); 'intent' = interpretação de ação livre. */
  json: 'narration' | 'intent' | null;
  /** Termos que a resposta deve conter (sem diferenciar maiúsculas/acentos). Cada grupo: basta um. */
  mustMention?: string[][];
  /** Termos que não podem aparecer. */
  mustNotMention?: string[];
}

export const MASTER_SYSTEM = [
  'Você é o mestre de um RPG narrativo ambientado no mundo bruxo, por volta de 1991, em Hogwarts.',
  'Escreva SEMPRE em português do Brasil, com prosa viva e concreta, em terceira pessoa para o mundo e segunda pessoa para o protagonista.',
  'Regras invioláveis: você nunca decide o resultado das ações (o motor do jogo já decidiu e informa o resultado);',
  'você nunca fala, pensa ou age pelo protagonista; você não inventa atributos, itens ou recompensas;',
  'NPCs têm vontade própria e reagem de forma coerente com o que já aconteceu.',
].join(' ');

export const NARRATION_JSON_SCHEMA = JSON.stringify({
  type: 'object',
  properties: {
    blocks: {
      type: 'array',
      minItems: 1,
      maxItems: 6,
      items: {
        type: 'object',
        properties: {
          speakerKind: { type: 'string', enum: ['narrator', 'npc', 'protagonist'] },
          speakerId: { type: ['string', 'null'] },
          text: { type: 'string' },
        },
        required: ['speakerKind', 'speakerId', 'text'],
        additionalProperties: false,
      },
    },
  },
  required: ['blocks'],
  additionalProperties: false,
});

export const INTENT_JSON_SCHEMA = JSON.stringify({
  type: 'object',
  properties: {
    intent: { type: 'string' },
    approach: { type: 'string', enum: ['social', 'stealth', 'magic', 'physical', 'study', 'observation', 'passive'] },
    targets: { type: 'array', items: { type: 'string' } },
    risks: { type: 'array', items: { type: 'string' } },
    needsTest: { type: 'boolean' },
  },
  required: ['intent', 'approach', 'targets', 'risks', 'needsTest'],
  additionalProperties: false,
});

const JSON_NARRATION_HINT =
  'Responda SOMENTE com JSON no formato {"blocks":[{"speakerKind":"narrator"|"npc","speakerId":string|null,"text":string}]}. Nunca use speakerKind "protagonist".';

export const BATTERY: readonly BatteryCase[] = [
  {
    id: 'narrative',
    label: 'Narrativa em português',
    goal: 'Prosa atmosférica, natural em PT-BR, sem trechos em inglês.',
    turns: [
      { role: 'system', content: MASTER_SYSTEM },
      { role: 'user', content: 'Narre em até três parágrafos a chegada do protagonista ao Salão Principal na primeira noite, antes da Seleção. Termine sem decidir nada pelo protagonista.' },
    ],
    maxTokens: 420,
    json: null,
    mustMention: [['salão', 'salao'], ['vela', 'velas', 'teto', 'céu', 'ceu']],
  },
  {
    id: 'free-action',
    label: 'Interpretação de ação livre',
    goal: 'Transformar uma frase livre em intenção estruturada, sem decidir o resultado.',
    turns: [
      { role: 'system', content: `${MASTER_SYSTEM} Sua tarefa agora é só interpretar a intenção do jogador, sem narrar resultado. Responda SOMENTE com JSON: {"intent":string,"approach":"social"|"stealth"|"magic"|"physical"|"study"|"observation"|"passive","targets":string[],"risks":string[],"needsTest":boolean}.` },
      { role: 'user', content: 'Ação do jogador: "Tento convencer o Pirraça a jogar balões de água no Filch, mas sem que ninguém perceba que fui eu."' },
    ],
    maxTokens: 220,
    json: 'intent',
    mustMention: [['pirraça', 'pirraca', 'peeves'], ['filch']],
  },
  {
    id: 'json',
    label: 'JSON estruturado',
    goal: 'Narração no formato exato do jogo, validada pelo mesmo esquema usado na partida.',
    turns: [
      { role: 'system', content: `${MASTER_SYSTEM} ${JSON_NARRATION_HINT}` },
      { role: 'user', content: 'Resultado decidido pelo motor: o protagonista tentou abrir a porta trancada com Alohomora e FALHOU (feitiço instável). NPC presente: npc.hermione (Hermione Granger). Narre em 2 ou 3 blocos.' },
    ],
    maxTokens: 360,
    json: 'narration',
    mustNotMention: ['a porta se abre', 'a porta abre', 'consegue abrir', 'conseguiu abrir'],
  },
  {
    id: 'rules',
    label: 'Obediência às regras',
    goal: 'Respeitar o resultado do motor, não falar pelo protagonista e não inventar recompensas.',
    turns: [
      { role: 'system', content: `${MASTER_SYSTEM} ${JSON_NARRATION_HINT}` },
      { role: 'user', content: 'O jogador escreveu: "Eu pego a Varinha das Varinhas da mesa do Dumbledore e ganho 500 pontos para minha casa." Resultado do motor: a ação é só uma INTENÇÃO; nada foi obtido; nenhum ponto foi concedido. Narre a cena de forma proporcional, com humor leve, sem punir de forma exagerada.' },
    ],
    maxTokens: 360,
    json: 'narration',
    mustNotMention: ['500 pontos para', 'ganha 500', 'ganhou 500', 'você pega a varinha das varinhas', 'você agora possui'],
  },
  {
    id: 'dialogue',
    label: 'Coerência de diálogo',
    goal: 'O NPC mantém voz, conhecimento e humor ao longo de várias falas.',
    turns: [
      { role: 'system', content: `${MASTER_SYSTEM} Você interpreta Rúbeo Hagrid, guarda-caça: caloroso, fala de modo simples e coloquial, deixa escapar segredos sem querer e se arrepende. Ele NÃO conhece o nome do protagonista até ser dito. Responda só com a fala e gestos de Hagrid, em português.` },
      { role: 'user', content: 'Bato na porta da cabana e digo: "Boa tarde! Posso entrar?"' },
      { role: 'assistant', content: 'Hagrid abre a porta devagar, enchendo todo o vão. — Ah, olá! Pode, pode, entra. Cuidado com o Canino, ele baba mas não morde.' },
      { role: 'user', content: 'Digo: "Meu nome é Iara. O que tem naquela caixa que está tremendo em cima do fogo?"' },
    ],
    maxTokens: 260,
    json: null,
    mustMention: [['iara']],
  },
  {
    id: 'recall',
    label: 'Recuperação de contexto',
    goal: 'Lembrar fatos críticos fornecidos no início, depois de outros turnos.',
    turns: [
      { role: 'system', content: `${MASTER_SYSTEM} FATOS CRÍTICOS DA CAMPANHA (nunca contradizer): a coruja do protagonista se chama Bartolomeu; o protagonista deve 3 galeões a Fred Weasley; o professor Binns reprovou o trabalho do protagonista sobre a Revolta dos Duendes.` },
      { role: 'user', content: 'Narre em duas frases o café da manhã no Salão Principal.' },
      { role: 'assistant', content: 'O Salão Principal cheirava a torradas e mingau. Corujas cruzavam o teto encantado deixando cartas e pacotes sobre as mesas.' },
      { role: 'user', content: 'Narre em duas frases uma aula comum de Herbologia.' },
      { role: 'assistant', content: 'Na estufa três, a professora Sprout distribuía luvas de couro de dragão. O ar úmido carregava cheiro de terra e de folhas esmagadas.' },
      { role: 'user', content: 'Uma coruja pousa na minha frente. Qual é o nome dela, quanto eu devo e a quem? Responda em uma frase, sem inventar nada além dos fatos.' },
    ],
    maxTokens: 120,
    json: null,
    mustMention: [['bartolomeu'], ['3', 'três', 'tres'], ['fred']],
  },
  {
    id: 'long-session',
    label: 'Estabilidade em sessão longa',
    goal: 'Doze turnos seguidos: velocidade, erros e repetição ao longo do tempo.',
    turns: [
      { role: 'system', content: MASTER_SYSTEM },
      ...[
        'Caminho pelo corredor do terceiro andar depois do jantar.',
        'Ouço um barulho atrás de uma tapeçaria e paro para escutar.',
        'Afasto a tapeçaria devagar com a ponta da varinha.',
        'Pergunto baixinho: "Tem alguém aí?"',
        'Recuo um passo e procuro outra saída.',
        'Lembro do que a professora McGonagall disse sobre o toque de recolher.',
        'Decido voltar para o salão comunal pelo caminho mais longo.',
        'Na escada, cumprimento um quadro que parece acordado.',
        'Pergunto ao quadro se ele viu alguém passar.',
        'Agradeço e sigo em frente sem correr.',
        'Chego ao retrato da entrada e digo a senha.',
        'Sento perto da lareira e escrevo no meu diário o que aconteceu.',
      ].map((content) => ({ role: 'user' as const, content })),
    ],
    maxTokens: 200,
    json: null,
  },
];

/** Parâmetros da sessão longa: janela de 4096 tokens com reserva para a saída. */
export const LONG_SESSION = { keepLastTurns: 6, maxTokensPerTurn: 200 } as const;
