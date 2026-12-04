/**
 * Registro central dos módulos do jogo (navegação lateral).
 * Cada módulo informa sua disponibilidade real e a etapa prevista.
 * Módulos "planned" abrem uma página informativa — nunca uma simulação.
 */
import type { LucideIcon } from 'lucide-react';
import {
  Award,
  Backpack,
  BarChart3,
  BookMarked,
  BookOpen,
  Brain,
  Briefcase,
  Building2,
  CalendarDays,
  Castle,
  Coins,
  Dumbbell,
  FlaskRound,
  FolderKanban,
  Gauge,
  GraduationCap,
  HeartHandshake,
  History,
  Home,
  Hourglass,
  Landmark,
  Library,
  Lightbulb,
  Map,
  Medal,
  Microscope,
  NotebookPen,
  PawPrint,
  Repeat,
  Save,
  ScrollText,
  Settings,
  Shield,
  Star,
  Trophy,
  Users,
} from 'lucide-react';

export type ModuleStatus = 'available' | 'partial' | 'planned';

export interface GameModule {
  id: string;
  label: string;
  icon: LucideIcon;
  status: ModuleStatus;
  /** Etapa em que o módulo será (ou foi) implementado por completo. */
  stage: number;
  description: string;
  /**
   * Rota relativa à base da sessão (/demo ou /campanha). Módulos planejados
   * usam `modulo/<id>`. `absolute` indica rota fora do painel (menu principal).
   */
  path: string;
  absolute?: boolean;
}

export interface ModuleCategory {
  id: string;
  label: string;
  modules: GameModule[];
}

const planned = (id: string, label: string, icon: LucideIcon, stage: number, description: string): GameModule => ({
  id,
  label,
  icon,
  status: 'planned',
  stage,
  description,
  path: `modulo/${id}`,
});

export const MODULE_CATEGORIES: readonly ModuleCategory[] = [
  {
    id: 'personagem',
    label: 'Personagem',
    modules: [
      {
        id: 'ficha',
        label: 'Ficha de personagem',
        icon: ScrollText,
        status: 'available',
        stage: 2,
        description: 'Identidade, origem, aparência, talentos, atributos, rank e condições do protagonista.',
        path: 'ficha',
      },
      {
        id: 'atributos',
        label: 'Atributos',
        icon: Gauge,
        status: 'available',
        stage: 3,
        description: 'Atributos, rank, condições, avaliações e histórico calculados pelo motor de progressão.',
        path: 'atributos',
      },
      planned('especializacoes', 'Especializações', GraduationCap, 11, 'Áreas de domínio mágico aprofundado.'),
      planned('talentos', 'Talentos', Star, 11, 'Aptidões naturais e talentos conquistados.'),
      planned('grimorio', 'Grimório', BookOpen, 11, 'Feitiços conhecidos, teoria estudada e domínio prático.'),
      planned('equipamentos', 'Equipamentos', Shield, 12, 'Varinha, vestes e itens equipados.'),
      planned('inventario', 'Inventário', Backpack, 12, 'Objetos, ingredientes e pertences.'),
      planned('treinamento', 'Treinamento', Dumbbell, 11, 'Programas de treino, técnicas e mestres (rotinas de estudo e treino já disponíveis em Tempo e rotina → Rotinas).'),
    ],
  },
  {
    id: 'tempo',
    label: 'Tempo e rotina',
    modules: [
      {
        id: 'tempo',
        label: 'Passagem do tempo',
        icon: Hourglass,
        status: 'available',
        stage: 4,
        description: 'Relógio do mundo, avanços rápidos e inteligentes, interrupções, decisões, relatórios e automação.',
        path: 'tempo',
      },
      {
        id: 'calendario',
        label: 'Calendário e agenda',
        icon: CalendarDays,
        status: 'available',
        stage: 4,
        description: 'Mês, plano do dia, compromissos, lembretes e calendário escolar com a natureza de cada data.',
        path: 'calendario',
      },
      {
        id: 'rotinas',
        label: 'Rotinas',
        icon: Repeat,
        status: 'available',
        stage: 4,
        description: 'Rotinas permanentes executadas automaticamente, necessidades básicas e modelos prontos.',
        path: 'rotinas',
      },
      {
        id: 'projetos',
        label: 'Projetos',
        icon: FolderKanban,
        status: 'available',
        stage: 4,
        description: 'Objetivos de longo prazo com etapas, dependências e tempo investido pelas rotinas.',
        path: 'projetos',
      },
    ],
  },
  {
    id: 'mundo',
    label: 'Mundo',
    modules: [
      {
        id: 'historia',
        label: 'História',
        icon: BookMarked,
        status: 'available',
        stage: 6,
        description: 'Mestre narrativo: cenas, capítulos, escolhas variadas e ação livre resolvidas pelo motor.',
        path: '',
      },
      planned('mapa', 'Mapa', Map, 17, 'Locais conhecidos do mundo bruxo e exploração.'),
      {
        id: 'hogwarts',
        label: 'Hogwarts',
        icon: Castle,
        status: 'available',
        stage: 10,
        description: 'A escola como instituição viva: matrícula, disciplinas, horários, professores, avaliações, boletim, biblioteca, casas e clubes.',
        path: 'hogwarts',
      },
      planned('quadribol', 'Quadribol', Trophy, 14, 'Times, partidas, vassouras e competições.'),
      planned('criaturas', 'Criaturas', PawPrint, 7, 'Bestiário e criaturas encontradas.'),
      {
        id: 'enciclopedia',
        label: 'Enciclopédia',
        icon: Library,
        status: 'partial',
        stage: 7,
        description: 'Estrutura inicial disponível; verbetes a partir da etapa 7.',
        path: 'enciclopedia',
      },
      {
        id: 'linha-do-tempo',
        label: 'Linha do tempo',
        icon: History,
        status: 'available',
        stage: 8,
        description: 'A história do mundo como o protagonista a conhece: acontecimentos, mudanças, causas e (opcional) comparação com os livros.',
        path: 'linha-do-tempo',
      },
    ],
  },
  {
    id: 'vida-social',
    label: 'Vida social',
    modules: [
      {
        id: 'relacionamentos',
        label: 'Relacionamentos',
        icon: HeartHandshake,
        status: 'available',
        stage: 9,
        description: 'Pessoas que vivem por conta própria: amizades, rivalidades, grupos, promessas e afetos que mudam com o tempo.',
        path: 'relacionamentos',
      },
      planned('familia', 'Família', Users, 18, 'Família, casamento, filhos e genealogia.'),
      planned('reputacao', 'Reputação', Medal, 17, 'Como instituições e grupos veem o personagem.'),
      planned('profissoes', 'Profissões', Briefcase, 17, 'Carreiras e ocupações no mundo bruxo.'),
    ],
  },
  {
    id: 'desenvolvimento',
    label: 'Desenvolvimento',
    modules: [
      planned('pesquisas', 'Pesquisas', Microscope, 15, 'Pesquisa mágica e criação de feitiços.'),
      planned('alquimia', 'Alquimia', FlaskRound, 15, 'Poções avançadas e alquimia.'),
      planned('invencoes', 'Invenções', Lightbulb, 15, 'Objetos encantados e inovações.'),
      planned('empresas', 'Empresas', Building2, 16, 'Fundação e gestão de negócios.'),
      planned('financas', 'Finanças', Coins, 16, 'Gringotes, patrimônio e comércio.'),
      planned('instituicoes', 'Instituições', Landmark, 17, 'Ministério, escolas e organizações.'),
    ],
  },
  {
    id: 'registros',
    label: 'Registros',
    modules: [
      {
        id: 'diario',
        label: 'Diário',
        icon: NotebookPen,
        status: 'available',
        stage: 5,
        description: 'Linha do tempo, anotações, resumos e pesquisa no histórico da campanha.',
        path: 'diario',
      },
      {
        id: 'memorias',
        label: 'Memórias',
        icon: Brain,
        status: 'available',
        stage: 5,
        description: 'Pessoas, promessas, compromissos, objetivos, projetos e descobertas.',
        path: 'memorias',
      },
      planned('conquistas', 'Conquistas', Award, 6, 'Marcos alcançados ao longo da vida.'),
      planned('legado', 'Legado', Hourglass, 19, 'O que permanece após a morte do personagem.'),
      planned('estatisticas', 'Estatísticas históricas', BarChart3, 8, 'Gráficos e números da campanha.'),
    ],
  },
  {
    id: 'sistema',
    label: 'Sistema',
    modules: [
      {
        id: 'salvamentos',
        label: 'Salvamentos',
        icon: Save,
        status: 'available',
        stage: 5,
        description: 'Salvamento automático, pontos de retorno, backups, exportação e armazenamento.',
        path: 'salvamentos',
      },
      {
        id: 'configuracoes',
        label: 'Configurações',
        icon: Settings,
        status: 'available',
        stage: 1,
        description: 'Preferências visuais e de acessibilidade.',
        path: 'configuracoes',
      },
      {
        id: 'menu-principal',
        label: 'Menu principal',
        icon: Home,
        status: 'available',
        stage: 1,
        description: 'Voltar à tela inicial.',
        path: '/',
        absolute: true,
      },
    ],
  },
];

export const ALL_MODULES: readonly GameModule[] = MODULE_CATEGORIES.flatMap((c) => c.modules);

export const findModule = (id: string | undefined): GameModule | undefined =>
  id ? ALL_MODULES.find((m) => m.id === id) : undefined;

export const MODULE_STATUS_LABEL: Record<ModuleStatus, string> = {
  available: 'Disponível',
  partial: 'Parcial',
  planned: 'Planejado',
};
