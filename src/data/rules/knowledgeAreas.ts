/** Áreas de conhecimento e categorias de experiência (contratos da etapa 3; grimório: etapa 11). */
import { AFFINITY_AREA_IDS } from '@/types/creationEnums';

export const KNOWLEDGE_AREA_IDS = [
  ...AFFINITY_AREA_IDS,
  'magical-theory',
  'dueling',
  'research-methods',
  'muggle-studies',
  'history-of-magic',
  'astronomy',
  'leadership',
  'teaching',
  'physical-training',
  /** Etapa 10: disciplina optativa de Hogwarts (área própria; acréscimo compatível). */
  'divination',
] as const;
export type KnowledgeAreaId = (typeof KNOWLEDGE_AREA_IDS)[number];

export const KNOWLEDGE_AREA_LABEL: Record<KnowledgeAreaId, string> = {
  charms: 'Feitiços', transfiguration: 'Transfiguração', potions: 'Poções', herbology: 'Herbologia', defense: 'Defesa mágica',
  'mind-magic': 'Magia mental', 'ancient-magic': 'Magia antiga', alchemy: 'Alquimia', runes: 'Runas', arithmancy: 'Aritmancia',
  flying: 'Voo', creatures: 'Criaturas', healing: 'Cura', artificery: 'Artífice mágico', nonverbal: 'Magia não verbal',
  wandless: 'Magia sem varinha', 'magical-theory': 'Teoria mágica', dueling: 'Duelo', 'research-methods': 'Métodos de pesquisa',
  'muggle-studies': 'Estudos trouxas', 'history-of-magic': 'História da magia', astronomy: 'Astronomia', leadership: 'Liderança',
  teaching: 'Ensino', 'physical-training': 'Preparação física', divination: 'Adivinhação',
};

export const EXPERIENCE_CATEGORY_IDS = [
  'dueling',
  'flying',
  'academic',
  'research',
  'leadership',
  'teaching',
  'risk',
  'social',
  'physical',
  'magical-practice',
  'alchemy',
  'healing',
  'invention',
] as const;
export type ExperienceCategoryId = (typeof EXPERIENCE_CATEGORY_IDS)[number];

export const EXPERIENCE_CATEGORY_LABEL: Record<ExperienceCategoryId, string> = {
  dueling: 'Duelos', flying: 'Voo', academic: 'Acadêmica', research: 'Pesquisa', leadership: 'Liderança', teaching: 'Ensino',
  risk: 'Situações de risco', social: 'Social', physical: 'Física', 'magical-practice': 'Prática mágica', alchemy: 'Alquimia',
  healing: 'Cura', invention: 'Invenção',
};
