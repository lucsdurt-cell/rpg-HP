/**
 * Catálogo de atividades de desenvolvimento. Cada atividade distribui esforço por pesos (soma 1),
 * declara cargas de fadiga por hora (física/mental/mágica), custo de energia, risco e a parcela
 * que fica pendente de consolidação. Sorte nunca recebe peso (não é treinável).
 */
import type { AffinityAreaId, AttributeId } from '@/types/creationEnums';
import type { ExperienceCategoryId, KnowledgeAreaId } from './knowledgeAreas';
import { SCHOOL_ACTIVITIES } from './schoolActivities';

export type ActivityCategory = 'theory' | 'magical-practice' | 'physical' | 'mental' | 'social' | 'research' | 'combat' | 'flight';

export interface ActivityDefinition {
  id: string;
  name: string;
  category: ActivityCategory;
  description: string;
  /** Pesos por atributo; soma = 1; nunca negativos; nunca `luck`. */
  distribution: Partial<Record<AttributeId, number>>;
  /** Horas por sessão com rendimento integral. */
  productiveHours: number;
  /** Cargas de fadiga por hora em intensidade moderada (0–1,5). */
  loads: { physical: number; mental: number; magical: number };
  /** Atividade mágica: consome energia proporcional ao desafio. 0 = não consome. */
  energyFactor: number;
  /** Risco base de ferimento leve em caso de falha (0–1). */
  risk: number;
  /** Parcela do esforço que fica pendente até um evento de consolidação. */
  consolidationShare: number;
  /** Área de afinidade específica usada pelo grupo de predisposição. */
  affinityArea?: AffinityAreaId;
  /** Conhecimento desenvolvido (exige assunto na solicitação, ou usa o padrão). */
  knowledge?: { area: KnowledgeAreaId; theory: number; practice: number; defaultSubject: string };
  experience?: ExperienceCategoryId;
  /** Orientação mínima exigida (rigor de pré-requisitos "strict"). */
  requiresGuidance?: boolean;
  /** Recursos necessários (ex.: vassoura). Verificação material: etapas 10 e 16. */
  resources?: string[];
  magical: boolean;
}

export const ACTIVITIES: readonly ActivityDefinition[] = [
  {
    id: 'theory-reading', name: 'Leitura teórica', category: 'theory', magical: false,
    description: 'Estudo individual de textos e fundamentos.',
    distribution: { intelligence: 0.55, magicalAffinity: 0.2, wisdom: 0.15, willpower: 0.1 },
    productiveHours: 3, loads: { physical: 0.05, mental: 1, magical: 0 }, energyFactor: 0, risk: 0, consolidationShare: 0.5,
    knowledge: { area: 'magical-theory', theory: 1, practice: 0, defaultSubject: 'fundamentos' },
    experience: 'academic',
  },
  {
    id: 'guided-study', name: 'Estudo orientado', category: 'theory', magical: false,
    description: 'Aula ou estudo com orientação de alguém mais experiente.',
    distribution: { intelligence: 0.45, wisdom: 0.2, magicalAffinity: 0.15, charisma: 0.05, willpower: 0.15 },
    productiveHours: 4, loads: { physical: 0.1, mental: 0.9, magical: 0 }, energyFactor: 0, risk: 0, consolidationShare: 0.45,
    knowledge: { area: 'magical-theory', theory: 0.8, practice: 0.2, defaultSubject: 'aula' },
    experience: 'academic',
  },
  {
    id: 'spell-practice', name: 'Prática de feitiços', category: 'magical-practice', magical: true,
    description: 'Execução repetida e corrigida de feitiços.',
    distribution: { magicalControl: 0.35, magicalPower: 0.25, magicalReserve: 0.15, magicalAffinity: 0.1, willpower: 0.08, perception: 0.07 },
    productiveHours: 2.5, loads: { physical: 0.2, mental: 0.6, magical: 1 }, energyFactor: 1, risk: 0.05, consolidationShare: 0.3,
    affinityArea: 'charms', knowledge: { area: 'charms', theory: 0.2, practice: 1, defaultSubject: 'feiticos-basicos' },
    experience: 'magical-practice',
  },
  {
    id: 'precision-drills', name: 'Exercícios de precisão', category: 'magical-practice', magical: true,
    description: 'Exercícios de controle fino de intensidade e direção.',
    distribution: { magicalControl: 0.6, perception: 0.25, willpower: 0.15 },
    productiveHours: 2, loads: { physical: 0.1, mental: 0.8, magical: 0.7 }, energyFactor: 0.6, risk: 0.02, consolidationShare: 0.3,
    experience: 'magical-practice',
  },
  {
    id: 'channeling', name: 'Canalização mágica', category: 'magical-practice', magical: true,
    description: 'Fluxo controlado de energia para ampliar a reserva gradualmente.',
    distribution: { magicalReserve: 0.6, magicalPower: 0.2, magicalControl: 0.1, willpower: 0.1 },
    productiveHours: 2, loads: { physical: 0.2, mental: 0.4, magical: 1.3 }, energyFactor: 1.2, risk: 0.04, consolidationShare: 0.25,
    experience: 'magical-practice',
  },
  {
    id: 'meditation', name: 'Meditação', category: 'mental', magical: false,
    description: 'Prática de foco, autoconsciência e regulação.',
    distribution: { willpower: 0.4, wisdom: 0.35, magicalReserve: 0.15, perception: 0.1 },
    productiveHours: 1.5, loads: { physical: 0, mental: 0.4, magical: 0.1 }, energyFactor: 0, risk: 0, consolidationShare: 0.3,
  },
  {
    id: 'concentration', name: 'Prática de concentração', category: 'mental', magical: false,
    description: 'Exercícios de atenção sustentada e resistência a distrações.',
    distribution: { willpower: 0.55, intelligence: 0.15, magicalControl: 0.15, perception: 0.15 },
    productiveHours: 2, loads: { physical: 0, mental: 1.1, magical: 0.1 }, energyFactor: 0, risk: 0, consolidationShare: 0.3,
  },
  {
    id: 'physical-training', name: 'Exercícios físicos', category: 'physical', magical: false,
    description: 'Condicionamento, força e resistência.',
    distribution: { constitution: 0.55, agility: 0.35, willpower: 0.1 },
    productiveHours: 2, loads: { physical: 1.2, mental: 0.2, magical: 0 }, energyFactor: 0, risk: 0.03, consolidationShare: 0.2,
    knowledge: { area: 'physical-training', theory: 0.1, practice: 1, defaultSubject: 'condicionamento' },
    experience: 'physical',
  },
  {
    id: 'flight-practice', name: 'Prática de voo', category: 'flight', magical: true,
    description: 'Voo em vassoura: equilíbrio, leitura do ambiente e reação.',
    distribution: { agility: 0.4, perception: 0.35, constitution: 0.15, magicalControl: 0.1 },
    productiveHours: 2, loads: { physical: 0.9, mental: 0.5, magical: 0.2 }, energyFactor: 0.1, risk: 0.08, consolidationShare: 0.2,
    affinityArea: 'flying', knowledge: { area: 'flying', theory: 0.1, practice: 1, defaultSubject: 'voo-basico' },
    experience: 'flying', resources: ['vassoura'],
  },
  {
    id: 'duel-practice', name: 'Treino de duelo', category: 'combat', magical: true,
    description: 'Exercícios de reação e técnica com parceiro, sem intenção de ferir.',
    distribution: { magicalPower: 0.2, magicalControl: 0.18, magicalReserve: 0.07, agility: 0.18, perception: 0.14, willpower: 0.13, intelligence: 0.1 },
    productiveHours: 2, loads: { physical: 0.8, mental: 0.8, magical: 0.9 }, energyFactor: 0.9, risk: 0.1, consolidationShare: 0.25,
    affinityArea: 'defense', knowledge: { area: 'dueling', theory: 0.2, practice: 1, defaultSubject: 'tecnica-de-duelo' },
    experience: 'dueling', requiresGuidance: true,
  },
  {
    id: 'research', name: 'Pesquisa', category: 'research', magical: false,
    description: 'Investigação sistemática de um tema.',
    distribution: { intelligence: 0.45, wisdom: 0.2, perception: 0.2, magicalControl: 0.05, willpower: 0.1 },
    productiveHours: 4, loads: { physical: 0.05, mental: 1, magical: 0.1 }, energyFactor: 0, risk: 0, consolidationShare: 0.4,
    knowledge: { area: 'research-methods', theory: 0.7, practice: 0.3, defaultSubject: 'metodo' },
    experience: 'research',
  },
  {
    id: 'problem-solving', name: 'Resolução de problemas', category: 'theory', magical: false,
    description: 'Exercícios e desafios analíticos.',
    distribution: { intelligence: 0.6, wisdom: 0.2, perception: 0.2 },
    productiveHours: 2.5, loads: { physical: 0, mental: 1.15, magical: 0 }, energyFactor: 0, risk: 0, consolidationShare: 0.35,
    knowledge: { area: 'arithmancy', theory: 0.8, practice: 0.2, defaultSubject: 'exercicios' },
    experience: 'academic',
  },
  {
    id: 'reflection', name: 'Reflexão sobre experiências', category: 'mental', magical: false,
    description: 'Análise deliberada de decisões e acontecimentos vividos.',
    distribution: { wisdom: 0.65, willpower: 0.15, charisma: 0.1, intelligence: 0.1 },
    productiveHours: 1.5, loads: { physical: 0, mental: 0.5, magical: 0 }, energyFactor: 0, risk: 0, consolidationShare: 0.4,
  },
  {
    id: 'social-practice', name: 'Prática social', category: 'social', magical: false,
    description: 'Conversas, negociação e trabalho em grupo deliberados.',
    distribution: { charisma: 0.6, wisdom: 0.2, perception: 0.2 },
    productiveHours: 3, loads: { physical: 0.1, mental: 0.5, magical: 0 }, energyFactor: 0, risk: 0, consolidationShare: 0.2,
    knowledge: { area: 'leadership', theory: 0.2, practice: 0.8, defaultSubject: 'comunicacao' },
    experience: 'social',
  },
  {
    id: 'teaching-practice', name: 'Ensinar outras pessoas', category: 'social', magical: false,
    description: 'Explicar, demonstrar e corrigir aprendizes.',
    distribution: { charisma: 0.4, wisdom: 0.3, intelligence: 0.2, willpower: 0.1 },
    productiveHours: 3, loads: { physical: 0.1, mental: 0.8, magical: 0 }, energyFactor: 0, risk: 0, consolidationShare: 0.3,
    knowledge: { area: 'teaching', theory: 0.3, practice: 0.7, defaultSubject: 'didatica' },
    experience: 'teaching',
  },
  // Etapa 10: aula, estudo e prática de cada disciplina de Hogwarts (geradas a partir dos dados).
  ...SCHOOL_ACTIVITIES,
];

export const ACTIVITY_BY_ID: ReadonlyMap<string, ActivityDefinition> = new Map(ACTIVITIES.map((a) => [a.id, a]));
export const findActivity = (id: string) => ACTIVITY_BY_ID.get(id);

export const INTENSITY_LABEL = { light: 'Leve', moderate: 'Moderada', intense: 'Intensa', extreme: 'Extrema' } as const;
export const QUALITY_LABEL = { poor: 'Ruim', adequate: 'Adequada', good: 'Boa', excellent: 'Excelente' } as const;
export const GUIDANCE_LABEL = { none: 'Sem orientação', peer: 'Colega', teacher: 'Professor', master: 'Mestre' } as const;
export const RESOURCES_LABEL = { none: 'Nenhum', basic: 'Básicos', good: 'Bons', excellent: 'Excelentes' } as const;
export const ENVIRONMENT_LABEL = { adverse: 'Adverso', normal: 'Normal', favorable: 'Favorável' } as const;
