/**
 * Disciplinas de Hogwarts (etapa 10, §28–§44). Dados estáticos e versionados com o currículo.
 *
 * Cada disciplina descreve O QUE é ensinado (conteúdos, objetivos, competências, riscos e
 * avaliações); quem ensina vem da biblioteca canônica por época (`engine/school/institution.ts`) e o
 * que o protagonista sabe vem do motor (etapa 3) e do estado acadêmico da campanha — nunca daqui.
 *
 * Textos são resumos ORIGINAIS. Referências apontam livro e capítulo onde a disciplina aparece; o
 * campo `kind` diferencia o que é explícito nas obras do que é inferência ou regra de design.
 */
import type { KnowledgeAreaId } from '@/data/rules/knowledgeAreas';
import type { AttributeId } from '@/types/creationEnums';

export const SUBJECT_IDS = [
  'transfiguration', 'charms', 'potions', 'dada', 'herbology', 'history', 'astronomy', 'flying',
  'arithmancy', 'runes', 'divination', 'creatures', 'muggle-studies',
] as const;
export type SubjectId = (typeof SUBJECT_IDS)[number];

export const CORE_SUBJECTS: readonly SubjectId[] = ['transfiguration', 'charms', 'potions', 'dada', 'herbology', 'history', 'astronomy'];
export const ELECTIVE_SUBJECTS: readonly SubjectId[] = ['arithmancy', 'runes', 'divination', 'creatures', 'muggle-studies'];

export type SubjectCategory = 'core' | 'elective' | 'introductory';
export type TeachingMethodId = 'demonstration' | 'lecture' | 'dictation' | 'guided-practice' | 'drills' | 'discussion' | 'field-work' | 'brewing' | 'observation' | 'reading';
export type AssessmentKind = 'theory' | 'practical' | 'oral' | 'essay' | 'project';

export const TEACHING_METHOD_LABEL: Record<TeachingMethodId, string> = {
  demonstration: 'Demonstração', lecture: 'Exposição', dictation: 'Ditado de anotações', 'guided-practice': 'Prática orientada', drills: 'Exercícios repetidos',
  discussion: 'Discussão', 'field-work': 'Trabalho de campo', brewing: 'Preparo em bancada', observation: 'Observação', reading: 'Leitura dirigida',
};

export const ASSESSMENT_KIND_LABEL: Record<AssessmentKind, string> = {
  theory: 'Prova teórica', practical: 'Prova prática', oral: 'Arguição oral', essay: 'Redação', project: 'Trabalho acadêmico',
};

export interface SubjectReference {
  book: 1 | 2 | 3 | 4 | 5 | 6 | 7;
  chapter: number | null;
  note: string;
  kind: 'explicit' | 'inference' | 'design';
}

export interface SubjectDefinition {
  id: SubjectId;
  name: string;
  description: string;
  category: SubjectCategory;
  /** Área de conhecimento do motor (etapa 3) que a disciplina desenvolve. */
  area: KnowledgeAreaId;
  /** Anos em que é oferecida (1–7). */
  years: number[];
  /** Objetivos educacionais (resumo). */
  goals: string[];
  methods: TeachingMethodId[];
  materials: string[];
  /** Competências práticas (o que se faz, não o que se sabe). */
  skills: string[];
  assessments: AssessmentKind[];
  risks: string[];
  /** Parcela teórica típica das aulas (0–1); o resto é prática. */
  classTheory: number;
  /** Atributos que mais pesam na execução prática (usados com limite nas avaliações). */
  practiceAttrs: AttributeId[];
  /** Regex do cargo na biblioteca canônica (atribuição de professor por época). */
  teacherPost: RegExp;
  /** Nome do professor genérico quando não há registro canônico para a época. */
  fallbackTeacher: string;
  /** Pré-requisito de entrada (texto) — os de conteúdo estão no grafo do currículo. */
  entryRequirement: string;
  /** O que está implementado nesta etapa e o que fica para depois. */
  status: { implemented: string; future: string };
  references: SubjectReference[];
  /** Sala habitual (só apresentação). */
  room: string;
}

const s = (d: SubjectDefinition) => d;

export const SUBJECTS: readonly SubjectDefinition[] = [
  s({
    id: 'transfiguration', name: 'Transfiguração', category: 'core', area: 'transfiguration', years: [1, 2, 3, 4, 5, 6, 7], room: 'Sala de Transfiguração',
    description: 'A arte de mudar a forma e a natureza de objetos e seres. Exige precisão, concentração e entendimento das propriedades do que se transforma.',
    goals: ['Fundamentos e segurança da transformação', 'Propriedades dos materiais', 'Transformações simples e reversão', 'Transformações de seres vivos', 'Conjuração e desaparecimento', 'Limites da transfiguração'],
    methods: ['lecture', 'demonstration', 'guided-practice', 'drills'], materials: ['Varinha', 'Livro do ano', 'Objetos de prática fornecidos pela sala'],
    skills: ['Visualizar o resultado', 'Controlar a intensidade', 'Reverter uma transformação', 'Avaliar a estabilidade'], assessments: ['theory', 'practical', 'essay'],
    risks: ['Transformações parciais', 'Objetos instáveis', 'Reversão incompleta'], classTheory: 0.45, practiceAttrs: ['magicalControl', 'magicalPower', 'intelligence'],
    teacherPost: /Transfigura/i, fallbackTeacher: 'Professor de Transfiguração', entryRequirement: 'Nenhum no 1º ano.',
    status: { implemented: 'Currículo, aulas, aprendizado teórico e prático, avaliações.', future: 'Feitiços individuais e transfiguração humana avançada: etapa 11.' },
    references: [{ book: 1, chapter: 8, note: 'Primeira aula: anotações difíceis e um fósforo que deveria virar agulha.', kind: 'explicit' }, { book: 5, chapter: 31, note: 'Exames práticos e teóricos dos N.O.M.s.', kind: 'explicit' }],
  }),
  s({
    id: 'charms', name: 'Feitiços', category: 'core', area: 'charms', years: [1, 2, 3, 4, 5, 6, 7], room: 'Sala de Feitiços',
    description: 'Estudo dos encantamentos que acrescentam propriedades a algo sem mudar o que ele é. Movimento de varinha, pronúncia e intenção pesam tanto quanto a força.',
    goals: ['Princípios de encantamento', 'Movimento e pronúncia', 'Controle e estabilidade', 'Encantamentos de uso prático', 'Feitiços não verbais (anos finais)'],
    methods: ['demonstration', 'guided-practice', 'drills', 'discussion'], materials: ['Varinha', 'Livro padrão de feitiços do ano', 'Penas para levitação'],
    skills: ['Movimento de varinha correto', 'Pronúncia', 'Manter o efeito', 'Precisão de alvo'], assessments: ['theory', 'practical', 'oral'],
    risks: ['Efeito descontrolado', 'Pronúncia errada com resultado inesperado'], classTheory: 0.4, practiceAttrs: ['magicalControl', 'magicalAffinity', 'perception'],
    teacherPost: /Feiti/i, fallbackTeacher: 'Professor de Feitiços', entryRequirement: 'Nenhum no 1º ano.',
    status: { implemented: 'Currículo, aulas, aprendizado teórico e prático, avaliações.', future: 'Grimório e feitiços individuais: etapa 11.' },
    references: [{ book: 1, chapter: 10, note: 'Aula de levitação de penas.', kind: 'explicit' }, { book: 5, chapter: 31, note: 'N.O.M. prático de Feitiços.', kind: 'explicit' }],
  }),
  s({
    id: 'potions', name: 'Poções', category: 'core', area: 'potions', years: [1, 2, 3, 4, 5, 6, 7], room: 'Masmorras',
    description: 'Preparo de misturas mágicas: ingredientes, ordem, tempo, temperatura e atenção. Pouco de agitar a varinha, muito de método.',
    goals: ['Segurança de bancada', 'Ingredientes e propriedades', 'Procedimentos e tempos', 'Antídotos', 'Poções complexas e de efeito prolongado'],
    methods: ['brewing', 'dictation', 'observation'], materials: ['Caldeirão de estanho', 'Balança', 'Frascos', 'Kit de ingredientes básicos', 'Livro de poções do ano'],
    skills: ['Medir e cortar com precisão', 'Controlar fogo e tempo', 'Reconhecer erros a tempo', 'Corrigir uma poção'], assessments: ['theory', 'practical', 'essay'],
    risks: ['Explosões e vapores', 'Ingredientes tóxicos', 'Queimaduras'], classTheory: 0.35, practiceAttrs: ['perception', 'magicalControl', 'wisdom'],
    teacherPost: /Po[cç][õo]es/i, fallbackTeacher: 'Professor de Poções', entryRequirement: 'Nenhum no 1º ano.',
    status: { implemented: 'Currículo, aulas, aprendizado teórico e prático, avaliações.', future: 'Alquimia e receitas individuais: etapas 11 e 15; ingredientes com custo: etapa 16.' },
    references: [{ book: 1, chapter: 8, note: 'Primeira aula nas masmorras, com perguntas difíceis logo de início.', kind: 'explicit' }, { book: 6, chapter: 9, note: 'Poções avançadas no 6º ano com outro professor.', kind: 'explicit' }],
  }),
  s({
    id: 'dada', name: 'Defesa Contra as Artes das Trevas', category: 'core', area: 'defense', years: [1, 2, 3, 4, 5, 6, 7], room: 'Sala de Defesa',
    description: 'Como reconhecer, evitar e enfrentar magia das trevas e criaturas perigosas. A qualidade varia muito conforme quem ocupa o cargo naquele ano.',
    goals: ['Reconhecer perigos', 'Criaturas das trevas', 'Contrafeitiços e escudos', 'Maldições e como resistir', 'Defesa prática sob pressão'],
    methods: ['lecture', 'demonstration', 'guided-practice', 'reading'], materials: ['Varinha', 'Livro de defesa do ano (varia conforme o professor)'],
    skills: ['Reação rápida', 'Escudos', 'Identificar criaturas', 'Manter a calma'], assessments: ['theory', 'practical'],
    risks: ['Criaturas em sala', 'Feitiços de ataque mal direcionados'], classTheory: 0.45, practiceAttrs: ['magicalPower', 'agility', 'willpower'],
    teacherPost: /Defesa/i, fallbackTeacher: 'Professor de Defesa', entryRequirement: 'Nenhum no 1º ano.',
    status: { implemented: 'Currículo, aulas, rotatividade de professores por época, avaliações.', future: 'Combate completo: etapa 12.' },
    references: [{ book: 2, chapter: 6, note: 'Aula caótica com diabretes soltos.', kind: 'explicit' }, { book: 3, chapter: 7, note: 'Aula prática com um bicho-papão.', kind: 'explicit' }, { book: 5, chapter: 12, note: 'Ano apenas teórico, sem uso de varinha.', kind: 'explicit' }],
  }),
  s({
    id: 'herbology', name: 'Herbologia', category: 'core', area: 'herbology', years: [1, 2, 3, 4, 5, 6, 7], room: 'Estufas',
    description: 'Cultivo e uso de plantas e fungos mágicos. Muito trabalho de estufa, luvas grossas e respeito por plantas que mordem.',
    goals: ['Segurança nas estufas', 'Plantas básicas e seus usos', 'Plantas perigosas', 'Cultivo e colheita', 'Ingredientes para poções'],
    methods: ['field-work', 'demonstration', 'guided-practice'], materials: ['Luvas de couro de dragão', 'Abafadores de ouvido', 'Avental', 'Livro de herbologia do ano'],
    skills: ['Manejo seguro', 'Identificação', 'Transplante e poda', 'Colheita no tempo certo'], assessments: ['theory', 'practical'],
    risks: ['Plantas venenosas ou agressivas', 'Gritos de mandrágora'], classTheory: 0.35, practiceAttrs: ['perception', 'constitution', 'wisdom'],
    teacherPost: /Herbolog/i, fallbackTeacher: 'Professor de Herbologia', entryRequirement: 'Nenhum no 1º ano.',
    status: { implemented: 'Currículo, aulas, aprendizado teórico e prático, avaliações.', future: 'Coleta e cultivo próprios: etapas 15 e 16.' },
    references: [{ book: 2, chapter: 6, note: 'Transplante de mandrágoras na estufa três.', kind: 'explicit' }],
  }),
  s({
    id: 'history', name: 'História da Magia', category: 'core', area: 'history-of-magic', years: [1, 2, 3, 4, 5, 6, 7], room: 'Sala de História da Magia',
    description: 'Revoltas, tratados, conferências e figuras do mundo bruxo. Quase só teoria — e, em certas épocas, quase só ditado.',
    goals: ['Fundação das instituições', 'Conflitos com outras criaturas', 'Leis e o Estatuto de Sigilo', 'Bruxaria moderna'],
    methods: ['lecture', 'dictation', 'reading'], materials: ['Livro de história do ano', 'Pergaminho e penas em quantidade'],
    skills: ['Pesquisa em fontes', 'Redação argumentativa', 'Memorização de datas'], assessments: ['theory', 'essay'],
    risks: ['Sono em aula'], classTheory: 0.95, practiceAttrs: ['intelligence', 'wisdom', 'willpower'],
    teacherPost: /Hist[óo]ria da Magia/i, fallbackTeacher: 'Professor de História da Magia', entryRequirement: 'Nenhum no 1º ano.',
    status: { implemented: 'Currículo e avaliações teóricas.', future: 'Pesquisa histórica aprofundada: etapa 15.' },
    references: [{ book: 2, chapter: 9, note: 'Aula em que a lenda da Câmara Secreta é contada a pedido da turma.', kind: 'explicit' }],
  }),
  s({
    id: 'astronomy', name: 'Astronomia', category: 'core', area: 'astronomy', years: [1, 2, 3, 4, 5, 6, 7], room: 'Torre de Astronomia',
    description: 'Estrelas, planetas e seus movimentos, observados à noite do alto da torre. Mapas, cálculos e paciência.',
    goals: ['Céu noturno', 'Movimento dos planetas', 'Cartas celestes', 'Luas e ciclos'],
    methods: ['observation', 'lecture'], materials: ['Telescópio', 'Cartas celestes', 'Livro de astronomia'],
    skills: ['Leitura do céu', 'Uso do telescópio', 'Desenho de mapas'], assessments: ['theory', 'practical'],
    risks: ['Frio e sono atrasado'], classTheory: 0.6, practiceAttrs: ['perception', 'intelligence', 'willpower'],
    teacherPost: /Astronom/i, fallbackTeacher: 'Professor de Astronomia', entryRequirement: 'Nenhum no 1º ano.',
    status: { implemented: 'Currículo, aulas noturnas e avaliações.', future: 'Aplicações em adivinhação e rituais: etapas 11 e 15.' },
    references: [{ book: 1, chapter: 8, note: 'Aulas à meia-noite, às quartas-feiras, com telescópios.', kind: 'explicit' }, { book: 5, chapter: 31, note: 'N.O.M. prático noturno na torre.', kind: 'explicit' }],
  }),
  s({
    id: 'flying', name: 'Aulas de voo', category: 'introductory', area: 'flying', years: [1], room: 'Gramado do campo',
    description: 'Introdução à vassoura para quem está no primeiro ano: equilíbrio, coordenação, controle, segurança e confiança.',
    goals: ['Chamar e montar a vassoura', 'Decolar e pousar', 'Equilíbrio e controle', 'Regras de segurança'],
    methods: ['demonstration', 'guided-practice'], materials: ['Vassoura da escola (emprestada)'],
    skills: ['Equilíbrio', 'Coordenação', 'Controle de altitude', 'Confiança'], assessments: ['practical'],
    risks: ['Quedas', 'Perda de controle'], classTheory: 0.15, practiceAttrs: ['agility', 'perception', 'constitution'],
    teacherPost: /voo/i, fallbackTeacher: 'Instrutor de voo', entryRequirement: 'Só no 1º ano.',
    status: { implemented: 'Aulas introdutórias com vassouras da escola.', future: 'Quadribol e voo esportivo: etapa 14.' },
    references: [{ book: 1, chapter: 9, note: 'Primeira aula de voo e um acidente com um colega.', kind: 'explicit' }],
  }),
  s({
    id: 'arithmancy', name: 'Aritmancia', category: 'elective', area: 'arithmancy', years: [3, 4, 5, 6, 7], room: 'Sala de Aritmancia',
    description: 'Propriedades mágicas dos números, tabelas e cálculos. Uma das optativas mais exigentes em leitura e exercícios.',
    goals: ['Tabelas numéricas', 'Propriedades dos números', 'Cálculos aplicados', 'Previsões fundamentadas'],
    methods: ['lecture', 'drills', 'reading'], materials: ['Tabelas numéricas', 'Livro de aritmancia'],
    skills: ['Cálculo', 'Uso de tabelas', 'Interpretação'], assessments: ['theory', 'essay'],
    risks: ['Sobrecarga de leitura'], classTheory: 0.8, practiceAttrs: ['intelligence', 'perception', 'willpower'],
    teacherPost: /Aritmancia/i, fallbackTeacher: 'Professor de Aritmancia', entryRequirement: 'Escolha de optativas ao fim do 2º ano.',
    status: { implemented: 'Currículo, aulas e avaliações.', future: 'Aplicações em pesquisa: etapa 15.' },
    references: [{ book: 3, chapter: 12, note: 'Optativa escolhida por uma colega muito estudiosa.', kind: 'inference' }],
  }),
  s({
    id: 'runes', name: 'Estudo das Runas Antigas', category: 'elective', area: 'runes', years: [3, 4, 5, 6, 7], room: 'Sala de Runas',
    description: 'Leitura e tradução de escritas rúnicas, seus significados e usos em textos e objetos antigos.',
    goals: ['Alfabetos rúnicos', 'Tradução', 'Inscrições em objetos', 'Textos antigos'],
    methods: ['reading', 'drills', 'lecture'], materials: ['Dicionário de runas', 'Silabário', 'Livro do ano'],
    skills: ['Tradução', 'Identificação de inscrições', 'Contexto histórico'], assessments: ['theory', 'essay'],
    risks: ['Interpretações erradas de inscrições'], classTheory: 0.75, practiceAttrs: ['intelligence', 'perception', 'wisdom'],
    teacherPost: /Runas/i, fallbackTeacher: 'Professor de Runas Antigas', entryRequirement: 'Escolha de optativas ao fim do 2º ano.',
    status: { implemented: 'Currículo, aulas e avaliações.', future: 'Runas aplicadas e magia antiga: etapas 11 e 15.' },
    references: [{ book: 5, chapter: 31, note: 'Um erro de tradução no N.O.M. de Runas.', kind: 'explicit' }],
  }),
  s({
    id: 'divination', name: 'Adivinhação', category: 'elective', area: 'divination', years: [3, 4, 5, 6, 7], room: 'Torre Norte',
    description: 'Folhas de chá, bolas de cristal, sonhos, mãos e estrelas. Disciplina controversa: a teoria se aprende; o dom verdadeiro é raro.',
    goals: ['Métodos tradicionais', 'Interpretação de símbolos', 'Astrologia aplicada', 'Limites da previsão'],
    methods: ['observation', 'discussion', 'reading'], materials: ['Xícaras de chá', 'Bola de cristal', 'Livro de adivinhação'],
    skills: ['Interpretação de símbolos', 'Registro de sonhos'], assessments: ['theory', 'practical', 'oral'],
    risks: ['Ansiedade com previsões'], classTheory: 0.6, practiceAttrs: ['wisdom', 'perception', 'magicalAffinity'],
    teacherPost: /Adivinha/i, fallbackTeacher: 'Professor de Adivinhação', entryRequirement: 'Escolha de optativas ao fim do 2º ano.',
    status: { implemented: 'Currículo, aulas e avaliações (sem profecias: o dom é outra coisa).', future: 'Visões e profecias: habilidades especiais (etapa 13).' },
    references: [{ book: 3, chapter: 6, note: 'Primeira aula na torre, com folhas de chá.', kind: 'explicit' }],
  }),
  s({
    id: 'creatures', name: 'Trato das Criaturas Mágicas', category: 'elective', area: 'creatures', years: [3, 4, 5, 6, 7], room: 'Orla da floresta',
    description: 'Cuidado, alimentação, comportamento e manejo seguro de criaturas mágicas, quase sempre ao ar livre.',
    goals: ['Segurança com criaturas', 'Cuidado e alimentação', 'Comportamento', 'Criaturas perigosas'],
    methods: ['field-work', 'demonstration', 'observation'], materials: ['Livro de criaturas do ano', 'Luvas', 'Roupas resistentes'],
    skills: ['Aproximação segura', 'Leitura de comportamento', 'Cuidados básicos'], assessments: ['theory', 'practical'],
    risks: ['Mordidas e arranhões', 'Criaturas imprevisíveis'], classTheory: 0.35, practiceAttrs: ['wisdom', 'perception', 'agility'],
    teacherPost: /Criaturas/i, fallbackTeacher: 'Professor de Trato das Criaturas Mágicas', entryRequirement: 'Escolha de optativas ao fim do 2º ano.',
    status: { implemented: 'Currículo, aulas e avaliações.', future: 'Bestiário completo e companheiros: etapas 7 e 13.' },
    references: [{ book: 3, chapter: 6, note: 'Primeira aula com hipogrifos.', kind: 'explicit' }],
  }),
  s({
    id: 'muggle-studies', name: 'Estudo dos Trouxas', category: 'elective', area: 'muggle-studies', years: [3, 4, 5, 6, 7], room: 'Sala de Estudo dos Trouxas',
    description: 'Como vivem, pensam e resolvem problemas as pessoas sem magia. Para quem cresceu entre trouxas, é outro ângulo do que já conhece.',
    goals: ['Vida cotidiana trouxa', 'Tecnologia e eletricidade', 'Convivência e sigilo', 'História compartilhada'],
    methods: ['lecture', 'discussion', 'reading'], materials: ['Livro do ano', 'Objetos trouxas de exemplo'],
    skills: ['Compreensão cultural', 'Uso de objetos trouxas'], assessments: ['theory', 'essay'],
    risks: [], classTheory: 0.8, practiceAttrs: ['wisdom', 'charisma', 'intelligence'],
    teacherPost: /Trouxas/i, fallbackTeacher: 'Professor de Estudo dos Trouxas', entryRequirement: 'Escolha de optativas ao fim do 2º ano.',
    status: { implemented: 'Currículo, aulas e avaliações.', future: 'Vida no mundo trouxa: etapas 16 e 17.' },
    references: [{ book: 7, chapter: 1, note: 'A professora da disciplina e o que se pensava dela em certos círculos.', kind: 'explicit' }],
  }),
];

export const SUBJECT_BY_ID: ReadonlyMap<SubjectId, SubjectDefinition> = new Map(SUBJECTS.map((x) => [x.id, x]));
export const subjectDef = (id: SubjectId): SubjectDefinition => SUBJECT_BY_ID.get(id) as SubjectDefinition;
export const isSubjectId = (x: string): x is SubjectId => (SUBJECT_IDS as readonly string[]).includes(x);

/** Atividades geradas por disciplina (motor da etapa 3 e catálogo temporal da etapa 4). */
export const lessonActivityId = (id: SubjectId) => `lesson-${id}`;
export const classActivityId = (id: SubjectId) => `class-${id}`;
export const studyActivityId = (id: SubjectId) => `study-${id}`;
export const practiceActivityId = (id: SubjectId) => `practice-${id}`;
/** Assunto do registro de conhecimento do motor (o mesmo para aula, estudo e prática). */
export const knowledgeSubjectOf = (id: SubjectId) => `hogwarts-${id}`;
/** Assuntos de conhecimento que a vida social (etapa 9) já usava para as aulas dos NPCs (mantidos pelos saves). */
export const NPC_KNOWLEDGE_SLUG: Partial<Record<SubjectId, string>> = {
  charms: 'feiticos', transfiguration: 'transfiguracao', potions: 'pocoes', herbology: 'herbologia', dada: 'defesa-contra-as-artes-das-trevas', history: 'historia-da-magia', astronomy: 'astronomia',
};
