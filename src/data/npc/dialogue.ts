/**
 * Material de composição de diálogos (etapa 9, §127–§136). Frases CURTAS e ORIGINAIS, combinadas
 * pelo compositor (`engine/dialogue/compose.ts`) conforme intenção, voz, humor do momento, relação
 * e conhecimento do NPC. Nunca falas dos livros. `{t}` = assunto, `{n}` = nome de quem ouve.
 */
import type { DialogueIntent } from '@/data/npc/vocabulary';

export const TOPICS: Record<string, string> = {
  studies: 'os deveres de casa', books: 'um livro da biblioteca', rules: 'as regras da escola', fairness: 'o que é justo', creatures: 'criaturas mágicas',
  quidditch: 'o próximo jogo de quadribol', flying: 'voar de vassoura', defense: 'defesa contra feitiços', mysteries: 'um mistério do castelo',
  chess: 'uma partida de xadrez', food: 'o jantar', jokes: 'uma piada nova', family: 'a família', oddities: 'coisas que ninguém mais vê',
  pranks: 'uma travessura', inventions: 'uma invenção', potions: 'poções', plants: 'as estufas', teaching: 'as aulas', gossip: 'as novidades do castelo',
  divination: 'o futuro', status: 'quem é quem', news: 'o que saiu no jornal', drawing: 'um desenho', duty: 'as responsabilidades', weather: 'o tempo lá fora',
};

/** Frases por intenção, em três registros: informal, neutro, formal. */
export const INTENT_LINES: Record<DialogueIntent, { informal: string[]; neutral: string[]; formal: string[] }> = {
  greet: { informal: ['E aí, {n}!', 'Opa, {n}.'], neutral: ['Oi, {n}.', 'Olá.'], formal: ['Bom dia.', 'Boa tarde, {n}.'] },
  ask: { informal: ['Você viu {t}?', 'O que você acha de {t}?'], neutral: ['Posso perguntar uma coisa sobre {t}?', 'Você entende de {t}?'], formal: ['Gostaria de saber sua opinião sobre {t}.'] },
  explain: { informal: ['Olha, é assim com {t}…', 'Sabe {t}? Então.'], neutral: ['Deixa eu explicar {t}.', 'O ponto principal de {t} é simples.'], formal: ['Permita-me esclarecer {t}.'] },
  disagree: { informal: ['Nada disso.', 'Discordo total.'], neutral: ['Não concordo.', 'Acho que não é bem assim.'], formal: ['Receio discordar.'] },
  joke: { informal: ['Sabe qual é a pior coisa sobre {t}? Tudo.', 'Se {t} fosse uma pessoa, já teria sido expulsa.'], neutral: ['Tem algo engraçado sobre {t}.'], formal: ['Há certa ironia em {t}.'] },
  tease: { informal: ['Olha quem apareceu.', 'Perdeu alguma coisa, {n}?'], neutral: ['Que surpresa ver você por aqui.'], formal: ['Interessante escolha, {n}.'] },
  advise: { informal: ['Se eu fosse você, ia com calma.', 'Vai por mim.'], neutral: ['Talvez valha a pena pensar melhor.', 'Uma sugestão: devagar.'], formal: ['Recomendo cautela.'] },
  invite: { informal: ['Bora fazer algo com {t}?', 'Vem junto?'], neutral: ['Quer participar?', 'Quer vir junto?'], formal: ['Seria um prazer contar com você.'] },
  console: { informal: ['Ei, vai passar.', 'Tô aqui, tá?'], neutral: ['Sinto muito.', 'Se precisar conversar, estou por perto.'], formal: ['Lamento sinceramente.'] },
  thank: { informal: ['Valeu mesmo.', 'Te devo essa.'], neutral: ['Obrigado.', 'Agradeço.'], formal: ['Fico muito grato.'] },
  refuse: { informal: ['Nem pensar.', 'Hoje não.'], neutral: ['Prefiro não.', 'Não vai dar.'], formal: ['Infelizmente não posso.'] },
  negotiate: { informal: ['Faço se você fizer também.', 'Que tal meio a meio?'], neutral: ['Podemos chegar a um acordo.'], formal: ['Proponho um entendimento.'] },
  warn: { informal: ['Cuidado com isso.', 'Não faz isso, sério.'], neutral: ['Tome cuidado.', 'Isso pode dar problema.'], formal: ['Aconselho prudência.'] },
  share: { informal: ['Você não vai acreditar.', 'Escuta só.'], neutral: ['Tenho uma novidade.', 'Fiquei sabendo de uma coisa.'], formal: ['Há algo que convém você saber.'] },
  worry: { informal: ['Tô meio preocupado com {t}.', 'Isso de {t} não me desce.'], neutral: ['Estou preocupado com {t}.'], formal: ['Confesso certa apreensão quanto a {t}.'] },
};

/** Modulações por humor (prefixos curtos). */
export const MOOD_PREFIX = { bad: ['Hm.', 'Agora não é um bom momento, mas…'], good: ['Ah!', 'Que bom!'], neutral: [] as string[] };

/** Sinais de relação (sufixos curtos, nunca revelam números). */
export const RELATION_TONE = {
  close: ['Você sabe que pode contar comigo.', 'Entre nós, claro.'],
  cold: ['Se é só isso…', 'Não temos muito o que conversar.'],
  hostile: ['Não espere favores.', 'Vê se não atrapalha.'],
} as const;

/** Quando o NPC não sabe do assunto, admite (§131: nunca onisciente). */
export const UNKNOWN_LINES = ['Não sei nada sobre isso.', 'Isso eu nunca estudei.', 'Não faço ideia, para ser honesto.'];
