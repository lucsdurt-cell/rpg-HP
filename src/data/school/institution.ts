/**
 * Definição canônica de Hogwarts (etapa 10, §5–§7, §142–§152). Imutável e compartilhada por todas as
 * campanhas: o estado de cada campanha (diretor efetivo, fechamentos, medidas de segurança,
 * lugares descobertos…) fica em `state.school` e é derivado da linha temporal (etapa 8).
 *
 * Textos são resumos originais. Lugares apontam para a biblioteca canônica (etapa 7) quando há.
 */

export const HOGWARTS_IDENTITY = {
  name: 'Escola de Magia e Bruxaria de Hogwarts',
  shortName: 'Hogwarts',
  location: 'Castelo nas Terras Altas, escondido dos trouxas por encantamentos; quem não é bruxo enxerga ruínas e avisos de perigo.',
  founded: 'Há mais de mil anos, pelos quatro fundadores: Godric Gryffindor, Helga Hufflepuff, Rowena Ravenclaw e Salazar Slytherin.',
  history: [
    'Os fundadores ensinaram juntos até que divergências sobre quem deveria ser admitido afastaram Slytherin da escola.',
    'Desde então a escola é dirigida por um diretor ou diretora, com um conselho de governadores e, em certas épocas, interferência do Ministério.',
    'Admite crianças com magia da Grã-Bretanha e da Irlanda aos onze anos; a carta chega antes do início do ano letivo.',
  ],
  motto: 'Lema em latim sobre não fazer cócegas num dragão adormecido.',
  governance: ['Diretor(a)', 'Vice-diretor(a)', 'Diretores das casas', 'Conselho de governadores', 'Ministério da Magia (supervisão variável conforme a época)'],
  resources: ['Biblioteca com seção reservada', 'Estufas', 'Corujal e corujas da escola', 'Vassouras da escola', 'Ala hospitalar', 'Cozinhas com elfos domésticos'],
  security: ['Encantamentos que escondem o castelo', 'Proibição de aparatar dentro dos terrenos', 'Zelador e rondas noturnas'],
  sourceNote: 'Resumo próprio a partir dos sete livros; detalhes administrativos são inferências marcadas como tal na interface.',
} as const;

export type PlaceAccess = 'open' | 'house' | 'curfew' | 'restricted' | 'forbidden' | 'secret' | 'prefects' | 'staff';

export interface SchoolPlace {
  id: string;
  name: string;
  loreId: string | null;
  kind: 'hall' | 'common-room' | 'dormitory' | 'classroom' | 'service' | 'grounds' | 'secret' | 'village';
  access: PlaceAccess;
  /** O que permite entrar (texto); nunca concedido automaticamente. */
  requirement: string;
  /** Precisa ser descoberto antes de aparecer (salas secretas). */
  hidden: boolean;
  /** Ano mínimo (Hogsmeade: 3º ano com autorização). */
  minYear: number;
  risk: 'none' | 'low' | 'moderate' | 'high';
  description: string;
  /** Regra cuja violação a visita implica (quando aplicável). */
  ruleId: string | null;
}

export const SCHOOL_PLACES: readonly SchoolPlace[] = [
  { id: 'great-hall', name: 'Salão Principal', loreId: 'loc.great-hall', kind: 'hall', access: 'open', requirement: '', hidden: false, minYear: 1, risk: 'none', description: 'Refeições, banquetes, a Seleção e os avisos do diretor. As quatro mesas das casas e a mesa dos professores.', ruleId: null },
  { id: 'entrance-hall', name: 'Saguão de Entrada', loreId: 'loc.entrance-hall', kind: 'hall', access: 'open', requirement: '', hidden: false, minYear: 1, risk: 'none', description: 'As ampulhetas dos pontos das casas ficam aqui, à vista de todos.', ruleId: null },
  { id: 'common-room', name: 'Sala comunal da sua casa', loreId: null, kind: 'common-room', access: 'house', requirement: 'Ser da casa (senha ou enigma).', hidden: false, minYear: 1, risk: 'none', description: 'Descanso, conversas, estudo, reuniões da casa.', ruleId: null },
  { id: 'other-common-room', name: 'Sala comunal de outra casa', loreId: null, kind: 'common-room', access: 'house', requirement: 'Ser convidado por alguém da casa e saber a entrada.', hidden: false, minYear: 1, risk: 'low', description: 'Entrar sem convite é invasão.', ruleId: 'other-common-room' },
  { id: 'dormitory', name: 'Dormitório', loreId: null, kind: 'dormitory', access: 'house', requirement: 'Ser da casa.', hidden: false, minYear: 1, risk: 'none', description: 'Cama, baú, pertences e um pouco de privacidade.', ruleId: null },
  { id: 'library', name: 'Biblioteca', loreId: 'loc.hogwarts-library', kind: 'service', access: 'open', requirement: '', hidden: false, minYear: 1, risk: 'none', description: 'Silêncio, prazos de devolução e uma bibliotecária atenta.', ruleId: null },
  { id: 'restricted-section', name: 'Seção Reservada', loreId: 'loc.restricted-section', kind: 'service', access: 'restricted', requirement: 'Bilhete assinado por um professor para o livro pedido.', hidden: false, minYear: 1, risk: 'moderate', description: 'Livros de magia avançada ou perigosa.', ruleId: 'restricted-section' },
  { id: 'hospital-wing', name: 'Ala Hospitalar', loreId: 'loc.hospital-wing', kind: 'service', access: 'open', requirement: '', hidden: false, minYear: 1, risk: 'none', description: 'Ferimentos, doenças e repouso sob os cuidados da enfermeira.', ruleId: null },
  { id: 'classrooms', name: 'Salas de aula', loreId: null, kind: 'classroom', access: 'open', requirement: '', hidden: false, minYear: 1, risk: 'none', description: 'Salas de cada disciplina, estufas e a torre de astronomia.', ruleId: null },
  { id: 'greenhouses', name: 'Estufas', loreId: null, kind: 'classroom', access: 'open', requirement: 'Estufas avançadas só com o professor.', hidden: false, minYear: 1, risk: 'low', description: 'Plantas que mordem, gritam ou só precisam de cuidado.', ruleId: null },
  { id: 'astronomy-tower', name: 'Torre de Astronomia', loreId: 'loc.astronomy-tower', kind: 'classroom', access: 'curfew', requirement: 'Fora das aulas, só durante o dia.', hidden: false, minYear: 1, risk: 'low', description: 'Aulas noturnas; à noite, fora da aula, é passeio proibido.', ruleId: 'curfew' },
  { id: 'owlery', name: 'Corujal', loreId: 'loc.owlery', kind: 'service', access: 'open', requirement: '', hidden: false, minYear: 1, risk: 'none', description: 'Cartas para casa e para qualquer lugar.', ruleId: null },
  { id: 'kitchens', name: 'Cozinhas', loreId: 'loc.hogwarts-kitchens', kind: 'secret', access: 'secret', requirement: 'Descobrir a entrada (o quadro da fruteira).', hidden: true, minYear: 1, risk: 'none', description: 'Onde os elfos domésticos preparam tudo; costumam receber bem visitantes.', ruleId: null },
  { id: 'grounds', name: 'Terrenos', loreId: 'loc.hogwarts-grounds', kind: 'grounds', access: 'open', requirement: 'Até o anoitecer.', hidden: false, minYear: 1, risk: 'low', description: 'Gramados, lago, campo de quadribol, cabana do guarda-caça.', ruleId: null },
  { id: 'lake', name: 'Lago', loreId: 'loc.black-lake', kind: 'grounds', access: 'open', requirement: '', hidden: false, minYear: 1, risk: 'low', description: 'Margens para estudar ao sol; nadar não é recomendado.', ruleId: null },
  { id: 'quidditch-pitch', name: 'Campo de quadribol', loreId: 'loc.quidditch-pitch', kind: 'grounds', access: 'open', requirement: 'Treinos com horário reservado.', hidden: false, minYear: 1, risk: 'low', description: 'Jogos e treinos (quadribol completo: etapa 14).', ruleId: null },
  { id: 'forbidden-forest', name: 'Floresta Proibida', loreId: 'loc.forbidden-forest', kind: 'grounds', access: 'forbidden', requirement: 'Só com professor ou funcionário, em detenção ou aula.', hidden: false, minYear: 1, risk: 'high', description: 'Proibida a estudantes. Criaturas perigosas e centauros que não gostam de intrusos.', ruleId: 'forbidden-forest' },
  { id: 'room-of-requirement', name: 'Sala Precisa', loreId: 'loc.room-of-requirement', kind: 'secret', access: 'secret', requirement: 'Saber como chamá-la (sétimo andar).', hidden: true, minYear: 1, risk: 'none', description: 'Aparece para quem precisa e vira o que é preciso.', ruleId: null },
  { id: 'secret-passages', name: 'Passagens secretas', loreId: null, kind: 'secret', access: 'secret', requirement: 'Descobrir cada passagem.', hidden: true, minYear: 1, risk: 'moderate', description: 'Atalhos atrás de tapeçarias e estátuas; alguns saem do castelo.', ruleId: 'out-of-bounds' },
  { id: 'prefects-bathroom', name: 'Banheiro dos monitores', loreId: null, kind: 'secret', access: 'prefects', requirement: 'Ser monitor(a) ou capitão de time e saber a senha.', hidden: true, minYear: 5, risk: 'none', description: 'Uma banheira do tamanho de uma piscina.', ruleId: 'out-of-bounds' },
  { id: 'staff-room', name: 'Sala dos professores', loreId: null, kind: 'service', access: 'staff', requirement: 'Ser convidado por um professor.', hidden: false, minYear: 1, risk: 'none', description: 'Reuniões da equipe.', ruleId: 'out-of-bounds' },
  { id: 'headmaster-office', name: 'Sala do diretor', loreId: 'loc.headmasters-office', kind: 'service', access: 'staff', requirement: 'Ser chamado (senha da gárgula).', hidden: false, minYear: 1, risk: 'none', description: 'Retratos dos antigos diretores, que conversam e às vezes ajudam.', ruleId: null },
  { id: 'chamber-of-secrets', name: 'Câmara Secreta', loreId: 'loc.chamber-of-secrets', kind: 'secret', access: 'secret', requirement: 'Saber onde fica e falar a língua das cobras.', hidden: true, minYear: 1, risk: 'high', description: 'Uma lenda — até que deixa de ser.', ruleId: 'out-of-bounds' },
  { id: 'hogsmeade', name: 'Hogsmeade', loreId: 'loc.hogsmeade', kind: 'village', access: 'restricted', requirement: '3º ano ou mais, autorização assinada pelo responsável, e só nos fins de semana marcados.', hidden: false, minYear: 3, risk: 'low', description: 'O povoado bruxo: doces, logros e cerveja amanteigada.', ruleId: 'hogsmeade-without-permission' },
];

export const PLACE_BY_ID: ReadonlyMap<string, SchoolPlace> = new Map(SCHOOL_PLACES.map((p) => [p.id, p]));

/** Funcionários, fantasmas, retratos e elfos (§150–§152): resumo; quem existe em cada época vem da biblioteca. */
export const SCHOOL_PEOPLE_NOTES = {
  staff: ['Zelador, que faz rondas e conhece cada passagem', 'Bibliotecária, que protege os livros como se fossem dela', 'Enfermeira-chefe da ala hospitalar', 'Guarda-caça e guardião das chaves'],
  ghosts: ['Cada casa tem seu fantasma (Nick Quase Sem Cabeça, Frei Gorducho, Dama Cinzenta, Barão Sangrento)', 'Um poltergeist que nenhum fantasma controla de verdade', 'Fantasmas lembram de séculos — mas nem sempre contam'],
  portraits: ['Retratos conversam, visitam uns aos outros e guardam entradas', 'Os retratos dos antigos diretores aconselham quem ocupa a sala do diretor'],
  elves: ['Elfos domésticos cozinham, limpam e acendem lareiras sem serem vistos', 'Muitos estudantes passam anos sem saber que eles existem'],
} as const;
