/**
 * As quatro casas de Hogwarts (etapa 10, §15–§18). Dados estáticos; quem é diretor da casa em cada
 * época vem da biblioteca canônica (cargos datados), nunca daqui.
 *
 * Valores tradicionais orientam o Chapéu Seletor e a narração, mas NÃO são restrições: a casa não
 * determina moralidade, potencial nem destino (§16). Textos são resumos originais.
 */
import type { HouseId } from '@/data/narrative/storyBeats';
import type { TraitId } from '@/types/creationEnums';

export interface HouseDefinition {
  id: HouseId;
  name: string;
  founder: string;
  /** Valores tradicionalmente associados (orientação, nunca regra). */
  values: string[];
  emblem: string;
  /** Cores tradicionais (nomes; as cores da interface vêm dos temas). */
  colors: string;
  ghost: string;
  /** Local da sala comunal (id da biblioteca canônica) e forma de entrada. */
  commonRoomLoreId: string;
  commonRoom: string;
  entrance: string;
  dormitory: string;
  /** Regex do cargo de diretor(a) da casa na biblioteca canônica. */
  headPost: RegExp;
  traditions: string[];
  history: string;
  /** Relações institucionais tradicionais (tendências, nunca regra). */
  relations: string;
  /** Pesos do Chapéu por traço de personalidade da ficha (−1 a 1). */
  hatTraits: Partial<Record<TraitId, number>>;
  /** Pesos do Chapéu por valor declarado na ficha. */
  hatValues: Partial<Record<string, number>>;
  /** Pesos do Chapéu por motivação declarada na ficha. */
  hatMotivations: Partial<Record<string, number>>;
  /** Pesos do Chapéu por arquétipo escolhido. */
  hatArchetypes: Partial<Record<string, number>>;
}

export const HOUSES: readonly HouseDefinition[] = [
  {
    id: 'gryffindor', name: 'Grifinória', founder: 'Godric Gryffindor', emblem: 'leão', colors: 'escarlate e dourado', ghost: 'Nick Quase Sem Cabeça',
    values: ['coragem', 'ousadia', 'determinação', 'cavalheirismo'],
    commonRoomLoreId: 'loc.gryffindor-tower', commonRoom: 'Sala comunal circular no alto da torre, com poltronas gastas e uma lareira sempre acesa.',
    entrance: 'Retrato da Mulher Gorda, que pede senha.', dormitory: 'Dormitórios em espiral no alto da torre, camas de dossel com cortinas.',
    headPost: /Diretora? da Grifin/i,
    traditions: ['Comemorações barulhentas na sala comunal depois das vitórias', 'Senhas trocadas com frequência pelo retrato'],
    history: 'Fundada por Godric Gryffindor, que valorizava quem enfrenta o medo. A casa costuma reunir gente impulsiva e gente que aprendeu a ser corajosa — o que não é a mesma coisa.',
    relations: 'Rivalidade tradicional com a Sonserina, alimentada por gerações; convivência em geral cordial com Corvinal e Lufa-Lufa.',
    hatTraits: { courage: 1, independence: 0.3, loyalty: 0.3, honesty: 0.3, prudence: -0.5, competitiveness: 0.2 },
    hatValues: { justice: 1, protection: 0.8, freedom: 0.5, friendship: 0.3, equality: 0.4 },
    hatMotivations: { 'protect-people': 1, duelist: 0.7, 'explore-world': 0.5, 'become-famous': 0.2 },
    hatArchetypes: { protector: 1, rebel: 0.6, explorer: 0.6, competitor: 0.3, leader: 0.3 },
  },
  {
    id: 'hufflepuff', name: 'Lufa-Lufa', founder: 'Helga Hufflepuff', emblem: 'texugo', colors: 'amarelo e preto', ghost: 'Frei Gorducho',
    values: ['lealdade', 'trabalho árduo', 'paciência', 'justiça', 'acolhimento'],
    commonRoomLoreId: 'loc.hufflepuff-basement', commonRoom: 'Sala comunal no subsolo, perto das cozinhas: redonda, de teto baixo, aconchegante e cheia de plantas.',
    entrance: 'Uma pilha de barris num canto do corredor; é preciso bater no ritmo certo.', dormitory: 'Quartos redondos, com camas de colchas de retalhos.',
    headPost: /Diretora? da Lufa/i,
    traditions: ['Ninguém é deixado de fora: a casa aceita quem os outros fundadores recusariam', 'Orgulho discreto, sem muito alarde'],
    history: 'Helga Hufflepuff aceitava todos e ensinava todos igualmente. A casa costuma ser subestimada por quem confunde gentileza com fraqueza.',
    relations: 'Boas relações com todas as casas; raramente é o centro das rivalidades.',
    hatTraits: { loyalty: 1, patience: 0.8, persistence: 0.7, empathy: 0.6, humility: 0.6, discipline: 0.3, competitiveness: -0.3 },
    hatValues: { loyalty: 1, family: 0.6, friendship: 0.8, equality: 0.8, justice: 0.4 },
    hatMotivations: { 'build-family': 0.8, 'quiet-life': 1, 'protect-people': 0.4, 'overcome-poverty': 0.4 },
    hatArchetypes: { diplomat: 0.7, protector: 0.5, reserved: 0.4, dreamer: 0.3 },
  },
  {
    id: 'ravenclaw', name: 'Corvinal', founder: 'Rowena Ravenclaw', emblem: 'águia', colors: 'azul e bronze', ghost: 'Dama Cinzenta',
    values: ['inteligência', 'sabedoria', 'criatividade', 'curiosidade'],
    commonRoomLoreId: 'loc.ravenclaw-tower', commonRoom: 'Sala comunal arejada no alto da torre, com janelas em arco e um teto pintado de estrelas.',
    entrance: 'Uma aldrava de águia que faz uma pergunta; vale qualquer resposta bem pensada.', dormitory: 'Quartos da torre com vista para os terrenos e as montanhas.',
    headPost: /diretor da Corvinal/i,
    traditions: ['Discussões longas sobre a resposta da aldrava', 'Apreço por ideias excêntricas'],
    history: 'Rowena Ravenclaw valorizava a mente afiada. A casa reúne quem gosta de pensar — e às vezes quem pensa demais para agir.',
    relations: 'Competição acadêmica com todas as casas; pouca participação nas rivalidades antigas.',
    hatTraits: { curiosity: 1, creativity: 0.8, independence: 0.5, discipline: 0.3, sociability: -0.2 },
    hatValues: { knowledge: 1, discovery: 0.9, independence: 0.5, freedom: 0.3 },
    hatMotivations: { 'learn-magic': 1, 'create-inventions': 0.9, 'discover-origin': 0.5, 'forbidden-knowledge': 0.5, 'story-reveals': 0.3 },
    hatArchetypes: { scholar: 1, researcher: 1, inventor: 0.8, dreamer: 0.4 },
  },
  {
    id: 'slytherin', name: 'Sonserina', founder: 'Salazar Slytherin', emblem: 'serpente', colors: 'verde e prata', ghost: 'Barão Sangrento',
    values: ['ambição', 'astúcia', 'liderança', 'determinação', 'engenhosidade'],
    commonRoomLoreId: 'loc.slytherin-dungeon', commonRoom: 'Sala comunal nas masmorras, sob o lago: luz esverdeada, pedras frias e lareira entalhada.',
    entrance: 'Uma parede de pedra lisa nas masmorras, que se abre com senha.', dormitory: 'Dormitórios sob o lago, com janelas que dão para as águas escuras.',
    headPost: /Diretor da Sonserina|diretor da Sonserina/i,
    traditions: ['Orgulho de casa muito forte', 'Redes de contatos que duram a vida inteira'],
    history: 'Salazar Slytherin queria escolher quem aprendia. A casa carrega essa sombra, mas também a ambição de quem quer chegar longe — e chegar longe não é crime.',
    relations: 'Rivalidade tradicional com a Grifinória; desconfiança mútua com outras casas em épocas de guerra.',
    hatTraits: { ambition: 1, competitiveness: 0.8, selfControl: 0.5, discipline: 0.3, independence: 0.4, humility: -0.5 },
    hatValues: { power: 1, recognition: 0.9, wealth: 0.6, tradition: 0.5, independence: 0.3 },
    hatMotivations: { 'become-famous': 1, 'overcome-poverty': 0.6, 'forbidden-knowledge': 0.6, duelist: 0.3 },
    hatArchetypes: { strategist: 1, leader: 0.8, competitor: 0.7 },
  },
];

export const HOUSE_DEF: ReadonlyMap<HouseId, HouseDefinition> = new Map(HOUSES.map((h) => [h.id, h]));
export const houseDef = (id: HouseId): HouseDefinition => HOUSE_DEF.get(id) as HouseDefinition;
