/**
 * Vida escolar (etapa 10, §9–§12, §136–§166): carta e preparação, clubes, eventos, carreiras e
 * outras formas de educação. Dados estáticos; textos originais (a carta dos livros NÃO é
 * reproduzida). O que acontece numa campanha fica em `state.school`.
 */
import type { GradeLetter } from './teaching';
import type { SubjectId } from './subjects';

/* ---------------- Carta e preparação ---------------- */

/** Carta de admissão (texto ORIGINAL do jogo). {n} = nome; {data} = data de partida. */
export const LETTER_TEXT = [
  'Prezado(a) {n},',
  'Temos a satisfação de comunicar que há uma vaga reservada para você na Escola de Magia e Bruxaria de Hogwarts.',
  'Seguem a lista de materiais e as instruções de viagem. O ano letivo começa em {data}; o trem parte de Londres pela manhã.',
  'Aguardamos sua resposta por coruja até o fim de julho. Famílias sem contato com o mundo bruxo receberão a visita de um membro da equipe para explicar o que for preciso.',
  'Atenciosamente, a vice-direção.',
];

export interface PrepItem {
  id: string;
  label: string;
  /** Obrigatório para o ano letivo, opcional ou só em certos anos. */
  kind: 'required' | 'optional';
  years: number[];
  where: string;
  note: string;
}

/**
 * Materiais (§11). Nada é concedido automaticamente: cada item só vira "adquirido" por ação do
 * jogador. Custos e loja completa: etapa 16 (economia). Sem o item, a aula acontece com limitação
 * (a escola empresta o básico, exceto a varinha).
 */
export const PREP_ITEMS: readonly PrepItem[] = [
  { id: 'wand', label: 'Varinha', kind: 'required', years: [1], where: 'Loja de varinhas no Beco Diagonal', note: 'A varinha escolhe o bruxo; sem ela, nenhuma prática mágica.' },
  { id: 'robes', label: 'Vestes de trabalho, chapéu e capa de inverno', kind: 'required', years: [1, 2, 3, 4, 5, 6, 7], where: 'Loja de vestes', note: 'Uniforme escolar.' },
  { id: 'books', label: 'Livros do ano', kind: 'required', years: [1, 2, 3, 4, 5, 6, 7], where: 'Livraria do Beco Diagonal (ou exemplares usados)', note: 'A biblioteca tem exemplares para consulta.' },
  { id: 'cauldron', label: 'Caldeirão de estanho', kind: 'required', years: [1], where: 'Loja de caldeirões', note: 'Para Poções.' },
  { id: 'phials', label: 'Frascos de vidro ou cristal', kind: 'required', years: [1], where: 'Boticário', note: 'Para Poções.' },
  { id: 'scales', label: 'Balança de latão', kind: 'required', years: [1], where: 'Boticário', note: 'Para Poções.' },
  { id: 'telescope', label: 'Telescópio', kind: 'required', years: [1], where: 'Loja de instrumentos', note: 'Para Astronomia.' },
  { id: 'ingredients', label: 'Kit de ingredientes básicos', kind: 'required', years: [1, 2, 3, 4, 5, 6, 7], where: 'Boticário', note: 'Repostos a cada ano.' },
  { id: 'writing', label: 'Penas, tinta e pergaminho', kind: 'required', years: [1, 2, 3, 4, 5, 6, 7], where: 'Papelaria', note: 'Deveres e anotações.' },
  { id: 'gloves', label: 'Luvas de proteção', kind: 'required', years: [1], where: 'Loja de vestes', note: 'Para Herbologia.' },
  { id: 'pet', label: 'Coruja, gato ou sapo', kind: 'optional', years: [1, 2, 3, 4, 5, 6, 7], where: 'Loja de animais', note: 'Opcional (companheiros: etapa 13).' },
  { id: 'broom', label: 'Vassoura própria', kind: 'optional', years: [2, 3, 4, 5, 6, 7], where: 'Loja de artigos de quadribol', note: 'Proibida no 1º ano; a escola empresta vassouras nas aulas.' },
];

/* ---------------- Clubes ---------------- */

export interface ClubDefinition {
  id: string;
  name: string;
  goal: string;
  /** Quem autoriza ou orienta (cargo na biblioteca ou id). */
  sponsor: string;
  /** Época de existência: anos de início do ano letivo (vazio = sempre). */
  years: number[];
  /** Entrada: aberta, por convite, secreta, por seleção (times). */
  entry: 'open' | 'invite' | 'secret' | 'tryout';
  weekday: number;
  startMinute: number;
  minutes: number;
  /** Atividade do motor treinada nas reuniões. */
  activityId: string;
  /** Grupo social da etapa 9 correspondente (quando houver). */
  socialGroupId: string | null;
  status: 'implemented' | 'contract';
  note: string;
  canon: boolean;
}

export const CLUBS: readonly ClubDefinition[] = [
  { id: 'club.dueling-1992', name: 'Clube de Duelos', goal: 'Aprender a duelar com segurança.', sponsor: 'Professor de Defesa', years: [1992], entry: 'open', weekday: 5, startMinute: 20 * 60, minutes: 90, activityId: 'duel-practice', socialGroupId: null, status: 'implemented', note: 'Existiu por pouco tempo num único ano letivo.', canon: true },
  { id: 'club.gobstones', name: 'Clube de Bexigas', goal: 'Jogar bexigas (bolinhas que esguicham quando se perde).', sponsor: 'Estudantes veteranos', years: [], entry: 'open', weekday: 3, startMinute: 19 * 60 + 30, minutes: 60, activityId: 'problem-solving', socialGroupId: null, status: 'implemented', note: 'Mencionado nas obras como clube existente.', canon: true },
  { id: 'club.slug', name: 'Clube do Slugue', goal: 'Jantares de um professor com estudantes talentosos ou bem relacionados.', sponsor: 'char.horace-slughorn', years: [1996, 1997], entry: 'invite', weekday: 6, startMinute: 19 * 60, minutes: 120, activityId: 'conversation', socialGroupId: null, status: 'implemented', note: 'Só por convite do professor; critérios dele.', canon: true },
  { id: 'club.da', name: 'Grupo secreto de defesa', goal: 'Estudantes ensinando defesa prática uns aos outros.', sponsor: 'Organizado por estudantes', years: [1995], entry: 'secret', weekday: 2, startMinute: 20 * 60, minutes: 90, activityId: 'duel-practice', socialGroupId: 'org.dumbledores-army', status: 'implemented', note: 'Existe só se a história da campanha o produzir; ninguém entra sem ser convidado por quem participa.', canon: true },
  { id: 'club.study-circle', name: 'Círculo de Estudos', goal: 'Estudar em grupo antes das provas.', sponsor: 'Bibliotecária (sala de leitura)', years: [], entry: 'open', weekday: 2, startMinute: 18 * 60 + 30, minutes: 90, activityId: 'guided-study', socialGroupId: null, status: 'implemented', note: 'Clube de design do jogo.', canon: false },
  { id: 'club.chess', name: 'Clube de Xadrez Bruxo', goal: 'Partidas e torneios internos.', sponsor: 'Estudantes veteranos', years: [], entry: 'open', weekday: 4, startMinute: 19 * 60 + 30, minutes: 90, activityId: 'problem-solving', socialGroupId: null, status: 'implemented', note: 'Clube de design do jogo.', canon: false },
  { id: 'club.stargazers', name: 'Observadores do Céu', goal: 'Observação extra na torre com autorização.', sponsor: 'Professor de Astronomia', years: [], entry: 'open', weekday: 5, startMinute: 21 * 60, minutes: 60, activityId: 'research', socialGroupId: null, status: 'implemented', note: 'Clube de design do jogo.', canon: false },
  { id: 'club.quidditch', name: 'Time de quadribol da casa', goal: 'Treinos e jogos entre as casas.', sponsor: 'Capitão do time e juíza', years: [], entry: 'tryout', weekday: 6, startMinute: 10 * 60, minutes: 120, activityId: 'flight-practice', socialGroupId: null, status: 'contract', note: 'Quadribol completo (seleção, posições, partidas): etapa 14.', canon: true },
];

export const CLUB_BY_ID: ReadonlyMap<string, ClubDefinition> = new Map(CLUBS.map((c) => [c.id, c]));

/* ---------------- Eventos do ano ---------------- */

export interface SchoolEventDef {
  id: string;
  name: string;
  month: number;
  day: number;
  minute: number;
  description: string;
  /** Só em anos em que algo histórico acontece (fato da linha temporal). */
  when?: { fact: [string, string | boolean] };
  canon: boolean;
}

export const SCHOOL_EVENTS: readonly SchoolEventDef[] = [
  { id: 'start-feast', name: 'Banquete de abertura e Seleção', month: 9, day: 1, minute: 19 * 60, description: 'Chegada do Expresso, Seleção dos novos alunos e o banquete.', canon: true },
  { id: 'halloween', name: 'Banquete de Halloween', month: 10, day: 31, minute: 19 * 60, description: 'Abóboras, morcegos encantados e um jantar especial.', canon: true },
  { id: 'christmas', name: 'Natal no castelo', month: 12, day: 25, minute: 13 * 60, description: 'Quem fica no castelo tem banquete e presentes; a maioria vai para casa.', canon: true },
  { id: 'yule-ball', name: 'Baile de Inverno', month: 12, day: 25, minute: 20 * 60, description: 'Baile do torneio entre escolas (só quando o torneio acontece).', when: { fact: ['triwizard.active', true] }, canon: true },
  { id: 'end-feast', name: 'Banquete de encerramento e Taça das Casas', month: 6, day: 29, minute: 19 * 60, description: 'A Taça das Casas é entregue conforme a pontuação real do ano.', canon: true },
];

/* ---------------- Carreiras (§162–§164) ---------------- */

export interface CareerDefinition {
  id: string;
  name: string;
  /** N.I.E.M.s exigidos (nota mínima) — exigências de design inspiradas nas obras. */
  newts: Array<{ subject: SubjectId; min: GradeLetter }>;
  note: string;
  kind: 'explicit' | 'inference' | 'design';
}

export const CAREERS: readonly CareerDefinition[] = [
  { id: 'auror', name: 'Auror', newts: [{ subject: 'dada', min: 'E' }, { subject: 'charms', min: 'E' }, { subject: 'transfiguration', min: 'E' }, { subject: 'potions', min: 'E' }], note: 'Exige notas altas em vários N.I.E.M.s e testes de aptidão do Ministério.', kind: 'inference' },
  { id: 'healer', name: 'Curandeiro', newts: [{ subject: 'potions', min: 'E' }, { subject: 'herbology', min: 'E' }, { subject: 'transfiguration', min: 'E' }, { subject: 'charms', min: 'E' }, { subject: 'dada', min: 'E' }], note: 'Formação adicional no hospital bruxo.', kind: 'inference' },
  { id: 'curse-breaker', name: 'Desfazedor de feitiços (banco)', newts: [{ subject: 'arithmancy', min: 'E' }, { subject: 'runes', min: 'E' }, { subject: 'dada', min: 'A' }], note: 'Trabalho em ruínas e cofres antigos.', kind: 'inference' },
  { id: 'magizoologist', name: 'Magizoologista', newts: [{ subject: 'creatures', min: 'E' }, { subject: 'herbology', min: 'A' }], note: 'Pesquisa e cuidado de criaturas.', kind: 'design' },
  { id: 'teacher', name: 'Professor(a)', newts: [], note: 'Depende da disciplina; costuma exigir N.I.E.M. Ótimo na área e experiência.', kind: 'design' },
  { id: 'ministry', name: 'Funcionário do Ministério', newts: [{ subject: 'history', min: 'A' }], note: 'Muitos departamentos, exigências variadas.', kind: 'design' },
  { id: 'herbologist', name: 'Herbologista', newts: [{ subject: 'herbology', min: 'E' }, { subject: 'potions', min: 'A' }], note: 'Cultivo e pesquisa de plantas.', kind: 'design' },
  { id: 'journalist', name: 'Jornalista', newts: [], note: 'Sem exigência formal de N.I.E.M.', kind: 'design' },
];

/* ---------------- Outras escolas e formas de educação (§166–§169) ---------------- */

export const OTHER_EDUCATION = {
  otherSchools: 'Outras escolas existem no mundo e seguem calendários e currículos próprios; nesta etapa elas aparecem como contrato (calendário genérico, sem currículo detalhado).',
  homeSchooling: 'Educação doméstica: estudo independente com os sistemas de estudo e biblioteca pessoal; sem aulas nem exames oficiais da escola. Exames do Ministério podem ser contratados no futuro.',
  transfers: 'Transferências entre escolas: contrato registrado (pedido, aceite e efeitos), sem execução completa nesta etapa.',
  afterHogwarts: 'Depois da formatura: carreira (etapa 17), pesquisa (etapa 15) e estudos avançados continuam pelos mesmos sistemas de estudo.',
} as const;
