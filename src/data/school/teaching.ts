/**
 * Perfis pedagógicos dos professores (etapa 10, §55–§65). Dados estáticos ligados aos ids da
 * biblioteca canônica; QUEM ensina cada disciplina em cada época vem dos cargos datados da biblioteca
 * e do estado da linha temporal da campanha (`engine/school/institution.ts`).
 *
 * O perfil muda a aula de verdade: métodos (o que acontece em sala), qualidade (parâmetro `quality`
 * do treino da etapa 3), ênfase prática, rigor nas notas, generosidade e severidade com pontos e
 * eventual favoritismo de casa. Falas são originais e curtas; nenhuma é citação dos livros.
 * Valores numéricos são ESTIMATIVAS DE DESIGN a partir do retrato dos livros.
 */
import type { HouseId } from '@/data/narrative/storyBeats';
import type { TeachingMethodId } from './subjects';

export type GradeLetter = 'O' | 'E' | 'A' | 'P' | 'D' | 'T';

export interface TeachingProfile {
  teacherId: string;
  methods: TeachingMethodId[];
  /** 0–100: clareza das explicações. */
  clarity: number;
  /** 0–100: rigor e exigência. */
  strictness: number;
  /** 0–100: acolhimento. */
  warmth: number;
  /** 0–100: justiça nas notas e nos pontos (100 = sem favoritismo). */
  fairness: number;
  /** Casa favorecida (pontos e tolerância), quando houver. */
  favors: HouseId | null;
  /** 0–1: chance relativa de conceder pontos numa aula. */
  awards: number;
  /** 0–1: chance relativa de tirar pontos numa aula. */
  deducts: number;
  /** 0–1: parcela de prática que o professor de fato permite em aula (1 = a da disciplina). */
  practiceAllowed: number;
  /** 0–100: qualidade geral do ensino (vira a `quality` do treino). */
  quality: number;
  /** Nota mínima no N.O.M. exigida para aceitar na turma de N.I.E.M. */
  newtRequirement: GradeLetter;
  /** Disponibilidade para orientação individual (0–1). */
  availability: number;
  /** Descrição do estilo (narração e ficha). */
  style: string;
  lines: { open: string[]; praise: string[]; correct: string[]; penalty: string[] };
  certainty: 'explicit' | 'inference' | 'design';
}

const P = (p: TeachingProfile) => p;

export const TEACHING_PROFILES: readonly TeachingProfile[] = [
  P({
    teacherId: 'char.minerva-mcgonagall', methods: ['lecture', 'demonstration', 'drills'], clarity: 85, strictness: 90, warmth: 45, fairness: 90, favors: null, awards: 0.25, deducts: 0.35, practiceAllowed: 1, quality: 88, newtRequirement: 'E', availability: 0.5,
    style: 'Aulas organizadas, anotações densas e prática corrigida de perto. Não tolera bagunça nem de alunos da própria casa.',
    lines: { open: ['Varinhas guardadas até eu mandar. Primeiro, a teoria — quem pula a teoria transforma a própria mesa por acidente.', 'Abram os cadernos. O que estudamos hoje vai cair no exame, e eu vou saber quem prestou atenção.'], praise: ['Correto. Exatamente como deveria ser.', 'Bom trabalho. Continue assim e não vai precisar de sorte no exame.'], correct: ['A forma está certa, a concentração não. Outra vez.', 'Você está pensando no resultado, não no processo. Recomece.'], penalty: ['Cinco pontos a menos. E não me faça repetir o motivo.'] },
    certainty: 'inference',
  }),
  P({
    teacherId: 'char.filius-flitwick', methods: ['demonstration', 'guided-practice', 'discussion'], clarity: 85, strictness: 45, warmth: 90, fairness: 90, favors: null, awards: 0.45, deducts: 0.08, practiceAllowed: 1, quality: 86, newtRequirement: 'E', availability: 0.7,
    style: 'Demonstrações animadas, muita prática em duplas e elogio sincero a cada pequeno acerto.',
    lines: { open: ['Muito bem, muito bem! Hoje o movimento é o segredo: girar e sacudir, sem pressa.', 'Em duplas, por favor! Um tenta, o outro observa e corrige com gentileza.'], praise: ['Esplêndido! Todos viram isso? Assim mesmo!', 'Excelente! Cinco pontos pela execução.'], correct: ['Quase! A pronúncia está escorregando no final — devagar.', 'O pulso, o pulso! A força não vem do braço.'], penalty: ['Ah, isso não foi muito gentil. Vou precisar tirar pontos, sinto muito.'] },
    certainty: 'inference',
  }),
  P({
    teacherId: 'char.severus-snape', methods: ['brewing', 'dictation', 'observation'], clarity: 55, strictness: 95, warmth: 10, fairness: 35, favors: 'slytherin', awards: 0.15, deducts: 0.6, practiceAllowed: 1, quality: 80, newtRequirement: 'O', availability: 0.15,
    style: 'Instruções no quadro, silêncio absoluto e inspeção de caldeirões com comentários cortantes. Domínio enorme, paciência mínima.',
    lines: { open: ['Instruções no quadro. Quem precisar que eu repita já começou errado.', 'Não haverá agitar de varinhas aqui. Apenas precisão — algo que poucos nesta sala conhecem.'], praise: ['Aceitável.', 'Hm. Não está completamente arruinado.'], correct: ['Leia a instrução de novo. Devagar. Talvez assim ela entre.', 'O fogo alto demais. Previsível.'], penalty: ['Dez pontos a menos. Pela insolência.'] },
    certainty: 'inference',
  }),
  P({
    teacherId: 'char.pomona-sprout', methods: ['field-work', 'demonstration', 'guided-practice'], clarity: 80, strictness: 50, warmth: 85, fairness: 88, favors: null, awards: 0.4, deducts: 0.1, practiceAllowed: 1, quality: 82, newtRequirement: 'E', availability: 0.65,
    style: 'Trabalho com as mãos na terra, explicação prática e cuidado com a segurança de cada aluno.',
    lines: { open: ['Luvas, todos. E nada de dedos perto das bocas, por favor.', 'Hoje é dia de transplante. Sujem as mãos — é assim que se aprende herbologia.'], praise: ['Muito bem! Dez pontos — essa planta vai crescer feliz.', 'Isso mesmo, com firmeza e carinho.'], correct: ['Mais firme na raiz! Ela sente quando você hesita.', 'Calma: devagar, sem arrancar.'], penalty: ['Pontos a menos — e vá à ala hospitalar se ela te morder de novo.'] },
    certainty: 'inference',
  }),
  P({
    teacherId: 'char.cuthbert-binns', methods: ['lecture', 'dictation'], clarity: 40, strictness: 40, warmth: 20, fairness: 85, favors: null, awards: 0.03, deducts: 0.03, practiceAllowed: 0.2, quality: 35, newtRequirement: 'E', availability: 0.2,
    style: 'Exposição monótona e ininterrupta. O conteúdo está lá; manter a atenção é responsabilidade de cada um.',
    lines: { open: ['…e assim, prosseguindo de onde paramos, a conferência de mil e setecentos e…', 'Abram os livros. Sim. Onde estávamos.'], praise: ['Hm? Ah. Correto, senhor… senhorita… correto.'], correct: ['A data está errada. Como eu ia dizendo…'], penalty: ['Silêncio, por favor.'] },
    certainty: 'inference',
  }),
  P({
    teacherId: 'char.quirinus-quirrell', methods: ['lecture', 'reading'], clarity: 30, strictness: 25, warmth: 40, fairness: 70, favors: null, awards: 0.1, deducts: 0.05, practiceAllowed: 0.4, quality: 30, newtRequirement: 'E', availability: 0.2,
    style: 'Aulas nervosas, interrompidas, com muito pouco de prática.',
    lines: { open: ['B-bom dia. Hoje, ah, falaremos de… de criaturas menores.'], praise: ['M-muito bem.'], correct: ['N-não, não exatamente…'], penalty: ['P-pontos a menos, receio.'] },
    certainty: 'inference',
  }),
  P({
    teacherId: 'char.gilderoy-lockhart', methods: ['reading', 'lecture'], clarity: 25, strictness: 20, warmth: 60, fairness: 55, favors: null, awards: 0.3, deducts: 0.05, practiceAllowed: 0.3, quality: 15, newtRequirement: 'A', availability: 0.6,
    style: 'Aulas sobre as próprias aventuras, encenações e questionários sobre si mesmo. Pouquíssima defesa real.',
    lines: { open: ['Bom dia! Hoje vamos reviver um dos meus pequenos triunfos — com a ajuda de vocês!', 'Um questionariozinho para começar: qual é a minha cor favorita?'], praise: ['Dez pontos! Você leu meus livros com atenção!'], correct: ['Ah, não exatamente como eu fiz, mas quase!'], penalty: ['Que pena, que pena.'] },
    certainty: 'inference',
  }),
  P({
    teacherId: 'char.remus-lupin', methods: ['demonstration', 'guided-practice', 'discussion'], clarity: 90, strictness: 45, warmth: 85, fairness: 92, favors: null, awards: 0.35, deducts: 0.08, practiceAllowed: 1, quality: 92, newtRequirement: 'E', availability: 0.7,
    style: 'Aulas práticas, com criaturas de verdade e explicação calma do que fazer quando o medo chega.',
    lines: { open: ['Hoje é aula prática. Guardem os livros — vão precisar só das varinhas.', 'Ninguém aqui precisa ser destemido. Precisa saber o que fazer com o medo.'], praise: ['Muito bom. Viu como funcionou?', 'Excelente — cinco pontos.'], correct: ['Respire primeiro. Depois o feitiço.', 'Pense em algo que faça a coisa parecer ridícula.'], penalty: ['Prefiro não tirar pontos, mas isso foi perigoso.'] },
    certainty: 'inference',
  }),
  P({
    teacherId: 'char.alastor-moody', methods: ['demonstration', 'guided-practice', 'lecture'], clarity: 75, strictness: 85, warmth: 25, fairness: 70, favors: null, awards: 0.15, deducts: 0.25, practiceAllowed: 1, quality: 75, newtRequirement: 'E', availability: 0.3,
    style: 'Realismo brutal, demonstrações do que o inimigo faz e vigilância constante. (Neste ano, quem dá aula pode não ser quem parece.)',
    lines: { open: ['Vigilância constante! Vocês precisam saber o que vão enfrentar lá fora.', 'Teoria é bonita. O que salva é reflexo.'], praise: ['Hm. Isso pode te manter vivo um dia.'], correct: ['Lento! Lá fora você já estaria no chão.'], penalty: ['Pontos a menos. Aprendam com isso.'] },
    certainty: 'inference',
  }),
  P({
    teacherId: 'char.dolores-umbridge', methods: ['reading'], clarity: 40, strictness: 95, warmth: 5, fairness: 20, favors: 'slytherin', awards: 0.15, deducts: 0.5, practiceAllowed: 0, quality: 10, newtRequirement: 'E', availability: 0.1,
    style: 'Leitura silenciosa de um livro aprovado pelo Ministério. Nenhuma magia em sala; perguntas são desencorajadas.',
    lines: { open: ['Varinhas guardadas, por favor. Leiam o capítulo dois. Não há necessidade de conversar.', 'Este curso foi aprovado pelo Ministério. Ele é seguro e sem riscos.'], praise: ['Muito bem, querido.'], correct: ['Levante a mão se quiser falar. Ainda assim, não precisará.'], penalty: ['Detenção, acho. Hum-hum.'] },
    certainty: 'inference',
  }),
  P({
    teacherId: 'char.horace-slughorn', methods: ['brewing', 'demonstration', 'discussion'], clarity: 75, strictness: 45, warmth: 75, fairness: 55, favors: null, awards: 0.4, deducts: 0.1, practiceAllowed: 1, quality: 82, newtRequirement: 'E', availability: 0.5,
    style: 'Aulas sociáveis, demonstrações bem-humoradas e atenção especial a quem tem talento — ou parentes importantes.',
    lines: { open: ['Muito bem, muito bem! Vamos ver quem tem jeito para a coisa hoje!', 'Uma pequena recompensa para a melhor poção da aula, que tal?'], praise: ['Excelente! Talento natural, sem dúvida!', 'Ah, isso me lembra uma aluna brilhante que tive…'], correct: ['Hm, um tantinho espesso demais. Mexa no sentido anti-horário.'], penalty: ['Ora, ora. Vamos com calma, sim?'] },
    certainty: 'inference',
  }),
  P({
    teacherId: 'char.rubeus-hagrid', methods: ['field-work', 'demonstration'], clarity: 50, strictness: 25, warmth: 95, fairness: 85, favors: null, awards: 0.35, deducts: 0.05, practiceAllowed: 1, quality: 55, newtRequirement: 'A', availability: 0.8,
    style: 'Entusiasmo enorme por criaturas — às vezes por criaturas perigosas demais para a turma.',
    lines: { open: ['Chegando, chegando! Hoje tenho uma surpresa — fiquem atrás da cerca até eu chamar.', 'Ninguém aqui precisa ter medo. Bom, quase ninguém.'], praise: ['Isso! Ele gostou de você!', 'Muito bem — cinco pontos!'], correct: ['Devagar, sem movimentos bruscos. Eles sentem.'], penalty: ['Ah, não faz assim com o bicho, não…'] },
    certainty: 'inference',
  }),
  P({
    teacherId: 'char.sybill-trelawney', methods: ['observation', 'discussion'], clarity: 35, strictness: 30, warmth: 50, fairness: 65, favors: null, awards: 0.2, deducts: 0.1, practiceAllowed: 1, quality: 35, newtRequirement: 'E', availability: 0.4,
    style: 'Atmosfera perfumada, previsões dramáticas e pouca preocupação com método.',
    lines: { open: ['Bem-vindos ao nobre estudo da adivinhação. Os livros só levam vocês até certo ponto.', 'Sinto que alguém aqui nos deixará antes do fim do ano…'], praise: ['Ah, o olho interior começa a se abrir!'], correct: ['Vocês não estão vendo — estão apenas olhando.'], penalty: ['Que aura perturbada, querida.'] },
    certainty: 'inference',
  }),
  P({
    teacherId: 'char.firenze', methods: ['observation', 'discussion'], clarity: 60, strictness: 40, warmth: 55, fairness: 85, favors: null, awards: 0.15, deducts: 0.05, practiceAllowed: 1, quality: 60, newtRequirement: 'E', availability: 0.3,
    style: 'Aulas deitado sob um céu encantado, falando de longos ciclos e da humildade de quem tenta ler os astros.',
    lines: { open: ['Deitem-se. Observem. Não procurem respostas para amanhã.'], praise: ['Você observa sem pressa. Isso é raro.'], correct: ['Os astros não falam de assuntos pequenos.'], penalty: ['Silêncio. O céu pede atenção.'] },
    certainty: 'inference',
  }),
  P({
    teacherId: 'char.septima-vector', methods: ['lecture', 'drills', 'reading'], clarity: 75, strictness: 80, warmth: 40, fairness: 85, favors: null, awards: 0.2, deducts: 0.15, practiceAllowed: 1, quality: 78, newtRequirement: 'E', availability: 0.4,
    style: 'Exercícios longos, tabelas e correção rigorosa (retrato estimado: poucos detalhes nas obras).',
    lines: { open: ['Tabelas abertas. Começamos pelos exercícios da semana passada.'], praise: ['Correto e bem demonstrado.'], correct: ['O raciocínio estava certo até a terceira linha.'], penalty: ['Pontos a menos. Concentração.'] },
    certainty: 'design',
  }),
  P({
    teacherId: 'char.bathsheda-babbling', methods: ['reading', 'drills', 'lecture'], clarity: 70, strictness: 65, warmth: 55, fairness: 85, favors: null, awards: 0.2, deducts: 0.1, practiceAllowed: 1, quality: 72, newtRequirement: 'E', availability: 0.4,
    style: 'Tradução em sala, discussão de significados e muito dicionário (retrato estimado).',
    lines: { open: ['Silabários abertos. Hoje traduzimos uma inscrição de verdade.'], praise: ['Uma tradução elegante.'], correct: ['Cuidado: essa runa muda de sentido conforme a vizinha.'], penalty: ['Pontos a menos.'] },
    certainty: 'design',
  }),
  P({
    teacherId: 'char.charity-burbage', methods: ['lecture', 'discussion', 'reading'], clarity: 75, strictness: 35, warmth: 85, fairness: 90, favors: null, awards: 0.3, deducts: 0.05, practiceAllowed: 1, quality: 72, newtRequirement: 'E', availability: 0.6,
    style: 'Curiosidade genuína pelo mundo trouxa e defesa aberta da convivência (retrato estimado).',
    lines: { open: ['Hoje trouxe um objeto trouxa. Alguém arrisca para que serve?'], praise: ['Exatamente! E os trouxas fizeram isso sem uma gota de magia.'], correct: ['Quase — não é mágico, é elétrico.'], penalty: ['Respeito, por favor.'] },
    certainty: 'design',
  }),
  P({
    teacherId: 'char.rolanda-hooch', methods: ['demonstration', 'guided-practice'], clarity: 80, strictness: 85, warmth: 40, fairness: 85, favors: null, awards: 0.2, deducts: 0.2, practiceAllowed: 1, quality: 75, newtRequirement: 'E', availability: 0.3,
    style: 'Regras de segurança primeiro, comandos curtos e ninguém sobe antes do apito.',
    lines: { open: ['Mão direita sobre a vassoura e digam “sobe”! Ninguém sai do chão antes do meu apito.'], praise: ['Boa postura. Assim.'], correct: ['Joelhos firmes! Não se debruce.'], penalty: ['Quem voar sem permissão sai daqui antes de dizer quadribol.'] },
    certainty: 'inference',
  }),
];

/** Perfil genérico para professores sem registro (época sem dados ou cargo vago). */
export const GENERIC_PROFILE: Omit<TeachingProfile, 'teacherId'> = {
  methods: ['lecture', 'demonstration', 'guided-practice'], clarity: 60, strictness: 60, warmth: 55, fairness: 80, favors: null, awards: 0.2, deducts: 0.15, practiceAllowed: 1, quality: 60, newtRequirement: 'E', availability: 0.4,
  style: 'Professor sem registro nas obras para esta época (perfil genérico do jogo).',
  lines: { open: ['Vamos começar. Abram os livros na página marcada.'], praise: ['Muito bem.'], correct: ['Tente outra vez, com mais atenção.'], penalty: ['Pontos a menos.'] },
  certainty: 'design',
};

export const PROFILE_BY_TEACHER: ReadonlyMap<string, TeachingProfile> = new Map(TEACHING_PROFILES.map((p) => [p.teacherId, p]));
