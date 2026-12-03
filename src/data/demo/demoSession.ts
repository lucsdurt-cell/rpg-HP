/**
 * DADOS DEMONSTRATIVOS — NÃO SÃO UMA CAMPANHA.
 *
 * Usados exclusivamente pela rota /demo ("Explorar interface") para mostrar
 * os componentes visuais. Nada aqui é gravado, calculado pelo motor ou
 * considerado em campanhas reais. O personagem é fictício e genérico.
 * Todos os valores numéricos são ilustrativos.
 */
import type { Chapter } from '@/types/domain';
import type { ContextPanelView, TopBarView } from '@/types/view';

export const DEMO_FLAG = 'demo' as const;

export const DEMO_TOP_BAR: TopBarView = {
  name: 'Tomás Wrenfield',
  age: 13,
  house: 'ravenclaw',
  rank: 'Aprendiz',
  portraitUrl: null,
  date: { year: 1987, month: 10, day: 14, hour: 17, minute: 40 },
  timeLabel: '17h40',
  location: 'Biblioteca de Hogwarts',
  resources: [
    { id: 'health', label: 'Saúde', current: 92, max: 100 },
    { id: 'magic', label: 'Reserva mágica', current: 61, max: 100 },
    { id: 'fatigue', label: 'Fadiga', current: 34, max: 100, invert: true },
  ],
  money: { galleons: 12, sickles: 4, knuts: 20 },
  saveState: 'demo',
};

export const DEMO_CHAPTER: Chapter = {
  id: 'demo-chapter-1',
  schemaVersion: 1,
  number: 1,
  saga: 'Saga Demonstrativa — O Ano das Perguntas',
  title: 'As Margens do Livro Errado',
  date: { year: 1987, month: 10, day: 14 },
  timeLabel: 'Fim de tarde',
  location: 'Biblioteca de Hogwarts',
  image: null,
  allowCustomAction: true,
  blocks: [
    {
      id: 'p1',
      type: 'paragraph',
      dropCap: true,
      text:
        'A chuva de outubro escorria pelos vitrais altos da biblioteca, transformando a luz do fim de tarde em manchas de âmbar sobre as mesas. Tomás havia escolhido o canto mais afastado, entre as estantes de Teoria Mágica e uma janela que nunca fechava direito, porque ali o cheiro de pergaminho velho se misturava ao da pedra molhada — e porque ali ninguém fazia perguntas.',
    },
    {
      id: 'p2',
      type: 'paragraph',
      text:
        'O livro diante dele não era o que procurava. Era uma edição gasta de exercícios de Feitiços, com a lombada costurada à mão. Mas, nas margens da página cento e doze, alguém havia escrito em tinta verde-escura uma sequência de anotações cuidadosas: movimentos de varinha corrigidos, palavras riscadas e uma frase sublinhada duas vezes — "a intenção precede o gesto".',
    },
    {
      id: 'd1',
      type: 'dialogue',
      speaker: 'Madame Pince',
      speakerRole: 'Bibliotecária',
      tone: 'em voz baixa e cortante',
      text: 'Esse exemplar não deve ser rabiscado, senhor Wrenfield. Nem por você, nem por quem quer que o tenha feito antes.',
    },
    {
      id: 'd2',
      type: 'dialogue',
      speaker: 'Tomás Wrenfield',
      speakerRole: 'Personagem demonstrativo',
      text: 'As anotações já estavam aqui, senhora. Eu só estava lendo.',
    },
    {
      id: 'p3',
      type: 'paragraph',
      text:
        'Ela o observou por um momento longo demais antes de seguir adiante, as vestes roçando o chão sem som. Do outro lado da mesa, Oriel Hastings ergueu os olhos do próprio dever de Herbologia e sorriu de canto, como quem acaba de testemunhar uma pequena vitória.',
    },
    { id: 'div1', type: 'divider', title: 'Uma descoberta inesperada' },
    {
      id: 'e1',
      type: 'event',
      title: 'As anotações misteriosas',
      importance: 'major',
      text: 'As notas da margem seguem um padrão: cada correção parece testada na prática. Há iniciais no rodapé, parcialmente apagadas.',
    },
    {
      id: 'disc1',
      type: 'discovery',
      title: 'Descoberta registrada (ilustrativa)',
      text: 'Anotações antigas sobre a relação entre intenção e gesto na execução de feitiços.',
    },
    {
      id: 'r1',
      type: 'result',
      title: 'Leitura atenta',
      outcome: 'partial',
      text: 'Você compreende parte das anotações, mas os movimentos descritos exigiriam prática supervisionada.',
    },
    {
      id: 'ac1',
      type: 'attributeChange',
      note: 'Exemplo visual. Nenhum atributo real foi alterado — o sistema de atributos chega na etapa 3.',
      changes: [
        { attribute: 'Teoria de Feitiços', change: '+ conhecimento teórico', direction: 'up' },
        { attribute: 'Fadiga', change: 'leve aumento', direction: 'down' },
      ],
    },
    {
      id: 'ach1',
      type: 'achievement',
      title: 'Leitor de Margens (ilustrativa)',
      text: 'Exemplo de conquista. O sistema de conquistas será implementado em etapa futura.',
    },
    {
      id: 'pr1',
      type: 'periodReport',
      title: 'Relatório de período (ilustrativo)',
      period: 'Semana de 12 a 18 de outubro',
      entries: [
        { label: 'Aulas frequentadas', value: '9 de 10' },
        { label: 'Horas de estudo', value: '≈ 14 h' },
        { label: 'Acontecimento notável', value: 'Anotações na biblioteca' },
      ],
    },
    {
      id: 'p4',
      type: 'paragraph',
      text:
        'O sino distante anunciou a última hora antes do jantar. A chuva não dava sinais de cessar, e as velas flutuantes começaram a se acender uma a uma, sem pressa. Tomás tinha a sensação incômoda de que o livro errado talvez fosse exatamente o livro certo.',
    },
  ],
  choices: [
    {
      id: 'c-library',
      title: 'Explorar a biblioteca',
      description: 'Procurar outros livros com a mesma caligrafia verde.',
      category: 'Exploração',
      available: true,
      knownRisk: 'none',
      estimatedMinutes: 60,
    },
    {
      id: 'c-professor',
      title: 'Conversar com um professor',
      description: 'Levar as anotações ao diretor da Corvinal antes do jantar.',
      category: 'Social',
      available: true,
      knownRisk: 'low',
      estimatedMinutes: 30,
    },
    {
      id: 'c-train',
      title: 'Treinar feitiços',
      description: 'Testar as correções em uma sala de aula vazia.',
      category: 'Treinamento',
      available: true,
      knownRisk: 'moderate',
      estimatedMinutes: 120,
    },
    {
      id: 'c-rest',
      title: 'Descansar',
      description: 'Voltar à torre da Corvinal e recuperar as energias.',
      category: 'Recuperação',
      available: true,
      knownRisk: 'none',
      estimatedMinutes: 90,
    },
    {
      id: 'c-advance',
      title: 'Avançar o tempo',
      description: 'Deixar o assunto de lado e seguir com a rotina por alguns dias.',
      category: 'Tempo',
      available: true,
      knownRisk: 'unknown',
      irreversible: true,
    },
    {
      id: 'c-restricted',
      title: 'Entrar na Seção Reservada',
      description: 'Procurar a origem das anotações entre os livros proibidos.',
      category: 'Exploração',
      available: false,
      unavailableReason: 'Requer autorização assinada por um professor.',
      requirements: [{ id: 'req-permission', label: 'Autorização de um professor', met: false }],
      knownRisk: 'high',
    },
  ],
};

export const DEMO_CONTEXT: ContextPanelView = {
  npcs: [
    { id: 'npc-pince', name: 'Irma Pince', role: 'Bibliotecária de Hogwarts', disposition: 'Desconfiada', canon: true },
    { id: 'npc-oriel', name: 'Oriel Hastings', role: 'Colega da Lufa-Lufa (original)', disposition: 'Amigável', canon: false },
  ],
  objectives: [
    { id: 'obj-1', title: 'Descobrir o autor das anotações', status: 'Em andamento' },
    { id: 'obj-2', title: 'Entregar o ensaio de Poções', detail: 'Prazo: sexta-feira', status: 'Pendente' },
  ],
  projects: [
    {
      id: 'proj-1',
      title: 'Estudo de Feitiços de Levitação',
      progress: { value: 35, max: 100, label: '35% (ilustrativo)' },
    },
  ],
  upcoming: [
    { id: 'up-1', title: 'Jantar no Salão Principal', detail: 'Hoje, 19h' },
    { id: 'up-2', title: 'Aula de Feitiços', detail: 'Amanhã, 9h' },
  ],
  relationships: [{ id: 'rel-1', title: 'Oriel Hastings', detail: 'Cumplicidade crescente', status: 'Amizade' }],
  tasks: [{ id: 'task-1', title: 'Devolver o livro à estante', status: 'Pendente' }],
  routine: [
    { id: 'rt-1', title: 'Estudo noturno', detail: 'Seg a qui, 20h–21h' },
    { id: 'rt-2', title: 'Café da manhã', detail: 'Diariamente, 7h30' },
  ],
  notifications: [{ id: 'n-1', title: 'Você está no modo demonstração', detail: 'Nenhum dado é salvo.' }],
  world: [
    { id: 'w-1', title: 'Clima', detail: 'Chuva persistente sobre as Terras Altas' },
    { id: 'w-2', title: 'Período letivo', detail: 'Primeiro trimestre' },
  ],
};
