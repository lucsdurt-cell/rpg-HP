/**
 * Currículo versionado de Hogwarts (etapa 10, §20–§27, §45–§47). Dados estáticos.
 *
 * Cada disciplina tem, por ano, unidades modulares em ordem. Uma unidade é um conteúdo concreto
 * (ex.: "Levitação de objetos leves") com natureza (teórica, mista ou prática), peso em aulas e
 * pré-requisitos — o grafo de conhecimentos. Os nomes são resumos originais do que as obras mostram
 * ou deixam inferir; a lista é uma regra de design inspirada no cânone, não uma ementa oficial.
 *
 * Mudar o currículo exige incrementar `CURRICULUM_VERSION` (o progresso já registrado é preservado:
 * unidades que deixarem de existir continuam no histórico, sem contar para novas avaliações).
 */
import { SUBJECT_IDS, type SubjectId } from './subjects';

export const CURRICULUM_VERSION = '0.10.0-1';

export type UnitKind = 'theory' | 'mixed' | 'practice';

export interface CurriculumUnit {
  /** `<disciplina>.y<ano>.<slug>` — estável (nunca renomear sem migração). */
  id: string;
  subjectId: SubjectId;
  year: number;
  order: number;
  name: string;
  kind: UnitKind;
  /** Aulas típicas dedicadas à unidade (o professor avança no ritmo da turma). */
  sessions: number;
  /** Pré-requisitos (ids de unidades) — além da unidade anterior na sequência. */
  requires: string[];
  /** Conteúdo de nível N.I.E.M. (6º e 7º anos). */
  advanced: boolean;
}

type Row = [slug: string, name: string, kind: UnitKind, extra?: string[]];
const Y = (subjectId: SubjectId, year: number, rows: Row[]) => ({ subjectId, year, rows });

const TABLE = [
  // Transfiguração
  Y('transfiguration', 1, [['fundamentos', 'Fundamentos e segurança da transformação', 'theory'], ['fosforo-agulha', 'Pequenas mudanças de forma (fósforo em agulha)', 'mixed'], ['reversao-simples', 'Reversão de transformações simples', 'practice']]),
  Y('transfiguration', 2, [['materiais', 'Propriedades dos materiais', 'theory'], ['animal-objeto', 'Animais pequenos em objetos', 'practice'], ['estabilidade', 'Estabilidade e acabamento', 'mixed']]),
  Y('transfiguration', 3, [['seres-vivos', 'Regras da transfiguração de seres vivos', 'theory'], ['objeto-animal', 'Objetos em animais pequenos', 'practice'], ['animagia-teoria', 'O que é a animagia (teoria)', 'theory']]),
  Y('transfiguration', 4, [['troca-especies', 'Troca entre espécies', 'mixed'], ['complexidade', 'Complexidade e massa', 'theory'], ['precisao-avancada', 'Precisão em transformações detalhadas', 'practice']]),
  Y('transfiguration', 5, [['desaparecimento', 'Feitiços de desaparecimento', 'practice'], ['revisao-nom', 'Revisão para os N.O.M.s', 'theory'], ['lei-gamp', 'Exceções e limites fundamentais', 'theory']]),
  Y('transfiguration', 6, [['humana-teoria', 'Transfiguração humana (teoria e riscos)', 'theory'], ['conjuracao', 'Conjuração de objetos simples', 'practice'], ['nao-verbal', 'Transfiguração não verbal', 'practice']]),
  Y('transfiguration', 7, [['conjuracao-viva', 'Conjuração avançada', 'practice'], ['transformacao-propria', 'Mudanças na própria aparência', 'mixed'], ['revisao-niem', 'Revisão para os N.I.E.M.s', 'theory']]),
  // Feitiços
  Y('charms', 1, [['principios', 'Princípios do encantamento', 'theory'], ['levitacao', 'Levitação de objetos leves', 'mixed'], ['luz-e-faisca', 'Luz, faíscas e pequenos efeitos', 'practice']]),
  Y('charms', 2, [['desarme-teoria', 'Feitiços de desarmamento (teoria)', 'theory'], ['reparo', 'Consertos e ajustes', 'practice'], ['congelamento', 'Feitiços de congelamento e contenção', 'mixed']]),
  Y('charms', 3, [['animacao', 'Animação de objetos', 'mixed'], ['encantamentos-alegria', 'Encantamentos de efeito emocional', 'mixed'], ['convocacao-teoria', 'Teoria da convocação', 'theory']]),
  Y('charms', 4, [['convocacao', 'Convocação e banimento', 'practice'], ['protecao-basica', 'Proteções simples', 'mixed'], ['silencio', 'Silenciar e abafar', 'practice']]),
  Y('charms', 5, [['revisao-nom', 'Revisão para os N.O.M.s', 'theory'], ['aguamenti', 'Conjuração de água e elementos simples', 'practice'], ['nao-verbal-intro', 'Introdução aos feitiços não verbais', 'theory']]),
  Y('charms', 6, [['nao-verbal', 'Feitiços não verbais', 'practice'], ['encantos-duradouros', 'Encantamentos duradouros', 'mixed'], ['contrafeiticos', 'Contrafeitiços gerais', 'mixed']]),
  Y('charms', 7, [['protecoes-complexas', 'Proteções complexas', 'mixed'], ['encantamentos-compostos', 'Encantamentos compostos', 'practice'], ['revisao-niem', 'Revisão para os N.I.E.M.s', 'theory']]),
  // Poções
  Y('potions', 1, [['bancada', 'Segurança de bancada e medidas', 'theory'], ['furunculos', 'Poção simples para furúnculos', 'practice'], ['ingredientes-basicos', 'Ingredientes básicos e suas propriedades', 'theory']]),
  Y('potions', 2, [['inchaco', 'Soluções de inchaço e encolhimento', 'practice'], ['polissuco-teoria', 'Poções complexas (leitura, sem preparo)', 'theory'], ['tempos', 'Tempos de cozimento e mexidas', 'mixed']]),
  Y('potions', 3, [['encolhimento', 'Poção encolhedora', 'practice'], ['antidotos-teoria', 'Lógica dos antídotos', 'theory'], ['ingredientes-raros', 'Ingredientes raros e substitutos', 'theory']]),
  Y('potions', 4, [['antidotos', 'Antídotos para venenos comuns', 'mixed'], ['poções-de-cura', 'Poções de cura leves', 'practice'], ['venenos', 'Venenos e sinais de alerta', 'theory']]),
  Y('potions', 5, [['paz', 'Poções calmantes de preparo exigente', 'practice'], ['revisao-nom', 'Revisão para os N.O.M.s', 'theory'], ['forca', 'Poções revigorantes', 'practice']]),
  Y('potions', 6, [['morto-vivo', 'Poções de sono profundo', 'practice'], ['amortentia-teoria', 'Poções de afeto e por que não criam amor', 'theory'], ['golpe-de-sorte-teoria', 'Poções de efeito raro (teoria)', 'theory']]),
  Y('potions', 7, [['poções-complexas', 'Preparos de vários dias', 'practice'], ['analise', 'Análise de poções desconhecidas', 'mixed'], ['revisao-niem', 'Revisão para os N.I.E.M.s', 'theory']]),
  // Defesa
  Y('dada', 1, [['perigos', 'Reconhecer perigos e pedir ajuda', 'theory'], ['criaturas-menores', 'Criaturas das trevas menores', 'theory'], ['feiticos-defensivos', 'Feitiços defensivos simples', 'practice']]),
  Y('dada', 2, [['diabretes', 'Pragas mágicas e como contê-las', 'mixed'], ['desarmamento', 'Desarmamento', 'practice'], ['duelo-regras', 'Regras de um duelo seguro', 'theory']]),
  Y('dada', 3, [['bicho-papao', 'Criaturas que exploram o medo', 'mixed'], ['criaturas-agua', 'Criaturas aquáticas perigosas', 'theory'], ['contra-ataques', 'Contra-ataques simples', 'practice']]),
  Y('dada', 4, [['maldicoes-teoria', 'As maldições proibidas e o porquê da proibição', 'theory'], ['resistencia', 'Resistir à imposição da vontade', 'practice'], ['azarações', 'Azarações e contra-azarações', 'mixed']]),
  Y('dada', 5, [['escudos', 'Escudos', 'practice'], ['revisao-nom', 'Revisão para os N.O.M.s', 'theory'], ['atordoamento', 'Atordoar e reanimar', 'practice']]),
  Y('dada', 6, [['nao-verbal-defesa', 'Defesa não verbal', 'practice'], ['inferi-teoria', 'Mortos animados e como se proteger', 'theory'], ['dementadores', 'Defesa contra criaturas que drenam esperança (teoria)', 'theory']]),
  Y('dada', 7, [['duelo-avancado', 'Duelo defensivo avançado', 'practice'], ['protecoes', 'Proteções de lugares', 'mixed'], ['revisao-niem', 'Revisão para os N.I.E.M.s', 'theory']]),
  // Herbologia
  Y('herbology', 1, [['estufa', 'Segurança na estufa e ferramentas', 'theory'], ['plantas-basicas', 'Plantas básicas e cuidados', 'practice'], ['fungos', 'Fungos e sementes mágicas', 'theory']]),
  Y('herbology', 2, [['mandragoras', 'Transplante de mandrágoras', 'practice'], ['plantas-agressivas', 'Plantas agressivas e como contê-las', 'mixed'], ['adubos', 'Solos e adubos', 'theory']]),
  Y('herbology', 3, [['plantas-que-se-movem', 'Plantas que se movem', 'practice'], ['ingredientes-de-pocao', 'Plantas como ingredientes de poção', 'theory'], ['colheita', 'Colheita no momento certo', 'mixed']]),
  Y('herbology', 4, [['pus', 'Extração de secreções úteis', 'practice'], ['plantas-aquaticas', 'Plantas aquáticas', 'theory'], ['enxertos', 'Enxertos e cruzamentos simples', 'mixed']]),
  Y('herbology', 5, [['fertilizantes', 'Fertilizantes de origem animal', 'practice'], ['revisao-nom', 'Revisão para os N.O.M.s', 'theory'], ['plantas-venenosas', 'Plantas venenosas e antídotos naturais', 'mixed']]),
  Y('herbology', 6, [['plantas-raras', 'Plantas raras e de cultivo difícil', 'practice'], ['herbologia-medicinal', 'Herbologia medicinal', 'theory'], ['experimentos', 'Experimentos de cultivo', 'mixed']]),
  Y('herbology', 7, [['cultivo-avancado', 'Cultivo avançado', 'practice'], ['ecologia-magica', 'Ecologia mágica', 'theory'], ['revisao-niem', 'Revisão para os N.I.E.M.s', 'theory']]),
  // História da Magia
  Y('history', 1, [['fundacao', 'A fundação das escolas e das instituições', 'theory'], ['caca-as-bruxas', 'Perseguições medievais', 'theory'], ['ensaio-1', 'Redação histórica básica', 'mixed']]),
  Y('history', 2, [['revoltas-duendes', 'Revoltas dos duendes', 'theory'], ['conselho', 'O antigo conselho bruxo', 'theory'], ['ensaio-2', 'Comparar fontes', 'mixed']]),
  Y('history', 3, [['estatuto', 'O Estatuto Internacional de Sigilo', 'theory'], ['gigantes', 'Guerras com gigantes', 'theory'], ['ensaio-3', 'Argumentação escrita', 'mixed']]),
  Y('history', 4, [['confederacao', 'A Confederação Internacional', 'theory'], ['direitos-criaturas', 'Criaturas e seus direitos', 'theory'], ['linha-do-tempo', 'Construção de linhas do tempo', 'mixed']]),
  Y('history', 5, [['seculo-xx', 'Conflitos do século XX', 'theory'], ['revisao-nom', 'Revisão para os N.O.M.s', 'theory'], ['ensaio-nom', 'Redação de exame', 'mixed']]),
  Y('history', 6, [['historiografia', 'Como a história bruxa é escrita', 'theory'], ['ministerios', 'Ministérios ao redor do mundo', 'theory'], ['pesquisa', 'Pesquisa em arquivo', 'mixed']]),
  Y('history', 7, [['magia-e-poder', 'Magia, poder e lei', 'theory'], ['tese', 'Trabalho de pesquisa', 'mixed'], ['revisao-niem', 'Revisão para os N.I.E.M.s', 'theory']]),
  // Astronomia
  Y('astronomy', 1, [['ceu-noturno', 'Reconhecer o céu noturno', 'mixed'], ['telescopio', 'Uso do telescópio', 'practice'], ['nomes-estrelas', 'Nomes de estrelas e constelações', 'theory']]),
  Y('astronomy', 2, [['planetas', 'Planetas e suas órbitas', 'theory'], ['mapas', 'Mapas celestes', 'practice'], ['luas', 'Luas e fases', 'theory']]),
  Y('astronomy', 3, [['jupiter', 'As luas dos planetas gigantes', 'theory'], ['calculos', 'Cálculos de posição', 'mixed'], ['observacao-longa', 'Observação prolongada', 'practice']]),
  Y('astronomy', 4, [['eclipses', 'Eclipses e alinhamentos', 'theory'], ['cartas-precisas', 'Cartas de precisão', 'practice'], ['estacoes', 'Céu nas diferentes estações', 'mixed']]),
  Y('astronomy', 5, [['revisao-nom', 'Revisão para os N.O.M.s', 'theory'], ['carta-completa', 'Carta celeste completa', 'practice'], ['cometas', 'Cometas e eventos raros', 'theory']]),
  Y('astronomy', 6, [['astronomia-teorica', 'Astronomia teórica', 'theory'], ['instrumentos', 'Instrumentos avançados', 'practice'], ['previsao-celeste', 'Previsão de eventos celestes', 'mixed']]),
  Y('astronomy', 7, [['projeto-observacao', 'Projeto de observação', 'practice'], ['cosmologia', 'Cosmologia bruxa', 'theory'], ['revisao-niem', 'Revisão para os N.I.E.M.s', 'theory']]),
  // Voo (1º ano)
  Y('flying', 1, [['chamar-montar', 'Chamar e montar a vassoura', 'practice'], ['decolar-pousar', 'Decolar e pousar com segurança', 'practice'], ['equilibrio', 'Equilíbrio e controle em voo baixo', 'practice']]),
  // Aritmancia
  Y('arithmancy', 3, [['tabelas', 'Tabelas numéricas', 'theory'], ['propriedades', 'Propriedades mágicas dos números', 'theory'], ['calculos-simples', 'Cálculos simples', 'mixed']]),
  Y('arithmancy', 4, [['graficos', 'Gráficos aritmânticos', 'mixed'], ['nomes-numeros', 'Números dos nomes', 'theory'], ['previsoes', 'Previsões fundamentadas', 'mixed']]),
  Y('arithmancy', 5, [['revisao-nom', 'Revisão para os N.O.M.s', 'theory'], ['problemas-compostos', 'Problemas compostos', 'mixed'], ['provas', 'Demonstrações', 'theory']]),
  Y('arithmancy', 6, [['modelos', 'Modelos aritmânticos', 'theory'], ['aplicacoes', 'Aplicações em feitiços', 'mixed'], ['pesquisa', 'Pesquisa dirigida', 'mixed']]),
  Y('arithmancy', 7, [['teoria-avancada', 'Teoria avançada', 'theory'], ['projeto', 'Projeto aplicado', 'mixed'], ['revisao-niem', 'Revisão para os N.I.E.M.s', 'theory']]),
  // Runas
  Y('runes', 3, [['alfabetos', 'Alfabetos rúnicos', 'theory'], ['silabario', 'Uso do silabário', 'mixed'], ['traducao-simples', 'Traduções simples', 'mixed']]),
  Y('runes', 4, [['inscricoes', 'Inscrições em objetos', 'mixed'], ['numerologia-runica', 'Runas e números', 'theory'], ['textos-curtos', 'Textos curtos', 'mixed']]),
  Y('runes', 5, [['revisao-nom', 'Revisão para os N.O.M.s', 'theory'], ['traducao-exame', 'Tradução sob tempo', 'practice'], ['falsos-cognatos', 'Armadilhas de tradução', 'theory']]),
  Y('runes', 6, [['textos-antigos', 'Textos antigos', 'mixed'], ['runas-protecao', 'Runas de proteção (teoria)', 'theory'], ['epigrafia', 'Leitura de pedras e ruínas', 'practice']]),
  Y('runes', 7, [['traducao-avancada', 'Tradução avançada', 'practice'], ['magia-runica', 'Magia rúnica (teoria)', 'theory'], ['revisao-niem', 'Revisão para os N.I.E.M.s', 'theory']]),
  // Adivinhação
  Y('divination', 3, [['folhas-de-cha', 'Folhas de chá', 'mixed'], ['quiromancia', 'Leitura de mãos', 'mixed'], ['bola-de-cristal', 'Bola de cristal (primeiros passos)', 'practice']]),
  Y('divination', 4, [['astrologia', 'Astrologia e mapas pessoais', 'theory'], ['sonhos', 'Interpretação de sonhos', 'mixed'], ['simbolos', 'Dicionário de símbolos', 'theory']]),
  Y('divination', 5, [['revisao-nom', 'Revisão para os N.O.M.s', 'theory'], ['previsao-pratica', 'Previsão diante de examinador', 'practice'], ['limites', 'Limites e honestidade da previsão', 'theory']]),
  Y('divination', 6, [['metodos-raros', 'Métodos raros', 'mixed'], ['astromancia', 'Leitura dos astros', 'mixed'], ['registro', 'Registro sistemático', 'theory']]),
  Y('divination', 7, [['sintese', 'Síntese de métodos', 'mixed'], ['etica', 'Ética da previsão', 'theory'], ['revisao-niem', 'Revisão para os N.I.E.M.s', 'theory']]),
  // Trato das Criaturas Mágicas
  Y('creatures', 3, [['seguranca', 'Segurança e aproximação', 'theory'], ['criaturas-sensiveis', 'Criaturas orgulhosas e sensíveis', 'practice'], ['alimentacao', 'Alimentação e cuidados', 'mixed']]),
  Y('creatures', 4, [['criaturas-ocultas', 'Criaturas pequenas e ocultas', 'mixed'], ['ovos-e-filhotes', 'Ovos e filhotes', 'practice'], ['classificacao', 'Classificação de periculosidade', 'theory']]),
  Y('creatures', 5, [['revisao-nom', 'Revisão para os N.O.M.s', 'theory'], ['manejo', 'Manejo diante de examinador', 'practice'], ['criaturas-invisiveis', 'Criaturas que poucos veem', 'theory']]),
  Y('creatures', 6, [['criaturas-perigosas', 'Criaturas perigosas', 'mixed'], ['reproducao', 'Reprodução e habitat', 'theory'], ['tratamento', 'Tratamento de ferimentos em criaturas', 'practice']]),
  Y('creatures', 7, [['conservacao', 'Conservação', 'theory'], ['projeto-campo', 'Projeto de campo', 'practice'], ['revisao-niem', 'Revisão para os N.I.E.M.s', 'theory']]),
  // Estudo dos Trouxas
  Y('muggle-studies', 3, [['cotidiano', 'Cotidiano trouxa', 'theory'], ['eletricidade', 'Eletricidade e aparelhos', 'theory'], ['objetos', 'Uso de objetos trouxas', 'practice']]),
  Y('muggle-studies', 4, [['transporte', 'Transporte e comunicação', 'theory'], ['escola-trouxa', 'Escolas e trabalho trouxa', 'theory'], ['convivencia', 'Convivência sem quebrar o sigilo', 'mixed']]),
  Y('muggle-studies', 5, [['revisao-nom', 'Revisão para os N.O.M.s', 'theory'], ['historia-compartilhada', 'História compartilhada', 'theory'], ['dinheiro', 'Dinheiro e comércio', 'mixed']]),
  Y('muggle-studies', 6, [['ciencia', 'Ciência trouxa', 'theory'], ['cultura', 'Cultura e arte', 'theory'], ['pesquisa', 'Pesquisa de campo', 'mixed']]),
  Y('muggle-studies', 7, [['sociedade', 'Sociedade e política', 'theory'], ['ensaio-final', 'Ensaio final', 'mixed'], ['revisao-niem', 'Revisão para os N.I.E.M.s', 'theory']]),
];

/** Pré-requisitos entre disciplinas (o grafo além da sequência de cada disciplina). */
const CROSS: Record<string, string[]> = {
  'potions.y2.inchaco': ['herbology.y1.plantas-basicas'],
  'potions.y3.ingredientes-raros': ['herbology.y2.adubos'],
  'potions.y4.antidotos': ['herbology.y3.ingredientes-de-pocao'],
  'transfiguration.y3.objeto-animal': ['charms.y2.congelamento'],
  'charms.y4.convocacao': ['charms.y3.convocacao-teoria'],
  'dada.y2.desarmamento': ['charms.y1.levitacao'],
  'dada.y5.escudos': ['charms.y4.protecao-basica'],
  'divination.y4.astrologia': ['astronomy.y2.planetas'],
  'creatures.y3.seguranca': ['dada.y1.perigos'],
  'arithmancy.y4.nomes-numeros': ['arithmancy.y3.propriedades'],
  'runes.y4.numerologia-runica': ['runes.y3.alfabetos'],
  'herbology.y5.plantas-venenosas': ['potions.y4.venenos'],
  'charms.y6.nao-verbal': ['charms.y5.nao-verbal-intro'],
  'transfiguration.y6.nao-verbal': ['charms.y5.nao-verbal-intro'],
  'dada.y6.nao-verbal-defesa': ['charms.y5.nao-verbal-intro'],
};

const SESSIONS: Record<UnitKind, number> = { theory: 1, mixed: 1, practice: 1 };

function build(): CurriculumUnit[] {
  const out: CurriculumUnit[] = [];
  const lastBySubject = new Map<SubjectId, string>();
  for (const block of TABLE) {
    block.rows.forEach(([slug, name, kind, extra], i) => {
      const id = `${block.subjectId}.y${block.year}.${slug}`;
      const prev = lastBySubject.get(block.subjectId);
      out.push({
        id, subjectId: block.subjectId, year: block.year, order: i, name, kind, sessions: SESSIONS[kind],
        requires: [...(prev ? [prev] : []), ...(CROSS[id] ?? []), ...(extra ?? [])], advanced: block.year >= 6,
      });
      lastBySubject.set(block.subjectId, id);
    });
  }
  return out;
}

export const CURRICULUM: readonly CurriculumUnit[] = build();
export const UNIT_BY_ID: ReadonlyMap<string, CurriculumUnit> = new Map(CURRICULUM.map((u) => [u.id, u]));
export const unitsOf = (subjectId: SubjectId, year: number): CurriculumUnit[] => CURRICULUM.filter((u) => u.subjectId === subjectId && u.year === year);
export const unitsUpTo = (subjectId: SubjectId, year: number): CurriculumUnit[] => CURRICULUM.filter((u) => u.subjectId === subjectId && u.year <= year);

/** Disciplinas oferecidas num ano (todas as que têm unidades naquele ano). */
export const subjectsOfYear = (year: number): SubjectId[] => SUBJECT_IDS.filter((s) => CURRICULUM.some((u) => u.subjectId === s && u.year === year));

/** Expectativas acadêmicas por ano (texto; o que se cobra está nas unidades). */
export const YEAR_PROFILE: Record<number, { focus: string; expectations: string[] }> = {
  1: { focus: 'Adaptação e fundamentos', expectations: ['Conhecer o castelo e as regras', 'Fundamentos de cada disciplina', 'Controle inicial da varinha', 'Segurança em sala e nas estufas'] },
  2: { focus: 'Consolidação e autonomia', expectations: ['Ampliar o repertório', 'Práticas mais complexas', 'Estudar sem depender da aula', 'Escolher as optativas do 3º ano'] },
  3: { focus: 'Optativas e novos interesses', expectations: ['Começar as optativas escolhidas', 'Equilibrar a carga horária', 'Primeiras visitas a Hogsmeade (com autorização)'] },
  4: { focus: 'Conhecimento intermediário', expectations: ['Aplicação prática', 'Projetos acadêmicos', 'Preparação progressiva para os exames'] },
  5: { focus: 'Ano dos N.O.M.s', expectations: ['Revisão acumulada', 'Exames teóricos e práticos do Ministério', 'Orientação profissional com o diretor da casa'] },
  6: { focus: 'Formação avançada', expectations: ['Cursos de N.I.E.M. conforme os resultados dos N.O.M.s e as exigências de cada professor', 'Magia não verbal', 'Aulas de aparatação (contrato: etapa 17)'] },
  7: { focus: 'Ano dos N.I.E.M.s e da transição', expectations: ['Exames N.I.E.M.', 'Projetos finais', 'Escolha de carreira', 'Formatura sem encerrar a campanha'] },
};
