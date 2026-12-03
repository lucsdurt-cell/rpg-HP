/**
 * Épocas históricas. Regra de lore: datas marcadas como `canon` são confirmadas
 * pelas fontes oficiais; `estimate` são aproximações do jogo; `campaign` são
 * períodos livres. Nunca invente fatos: o conteúdo detalhado de cada época
 * chega na etapa 7 (lore) e na etapa 8 (linha do tempo).
 */
import type { ERA_IDS } from '@/types/creationEnums';

export type EraId = (typeof ERA_IDS)[number];
export type DateCertainty = 'canon' | 'estimate' | 'campaign';
/** Nível de conteúdo jogável disponível hoje para a época. */
export type EraContentLevel = 'base' | 'partial' | 'planned';

export interface EraDefinition {
  id: EraId;
  label: string;
  period: string;
  certainty: DateCertainty;
  defaultStartYear: number;
  minYear: number;
  maxYear: number;
  contentLevel: EraContentLevel;
  summary: string;
  /** Marcos com data; `certainty` individual. */
  landmarks: { year: number; label: string; certainty: DateCertainty }[];
}

export const ERAS: readonly EraDefinition[] = [
  {
    id: 'founding', label: 'Fundação de Hogwarts', period: 'c. século X', certainty: 'estimate',
    defaultStartYear: 993, minYear: 900, maxYear: 1099, contentLevel: 'planned',
    summary: 'Época dos quatro fundadores. As fontes oficiais dão apenas datas aproximadas.',
    landmarks: [{ year: 993, label: 'Fundação aproximada de Hogwarts', certainty: 'estimate' }],
  },
  {
    id: 'medieval', label: 'Era medieval', period: 'séculos XI–XVI', certainty: 'estimate',
    defaultStartYear: 1300, minYear: 1100, maxYear: 1599, contentLevel: 'planned',
    summary: 'Sociedade bruxa ainda sem o Estatuto Internacional de Sigilo.',
    landmarks: [],
  },
  {
    id: 'expansion', label: 'Sigilo e expansão', period: 'séculos XVII–XIX', certainty: 'estimate',
    defaultStartYear: 1692, minYear: 1600, maxYear: 1899, contentLevel: 'planned',
    summary: 'A comunidade bruxa passa a se esconder do mundo trouxa.',
    landmarks: [{ year: 1689, label: 'Assinatura do Estatuto Internacional de Sigilo', certainty: 'canon' }],
  },
  {
    id: 'grindelwald', label: 'Era de Grindelwald', period: '1920–1945', certainty: 'canon',
    defaultStartYear: 1926, minYear: 1900, maxYear: 1945, contentLevel: 'planned',
    summary: 'Ascensão de Gellert Grindelwald e tensão internacional.',
    landmarks: [{ year: 1945, label: 'Duelo e derrota de Grindelwald', certainty: 'canon' }],
  },
  {
    id: 'marauders', label: 'Época dos Marotos', period: '1971–1978', certainty: 'canon',
    defaultStartYear: 1971, minYear: 1946, maxYear: 1978, contentLevel: 'planned',
    summary: 'A geração de Tiago Potter, Sirius Black, Remo Lupin e Pedro Pettigrew em Hogwarts.',
    landmarks: [{ year: 1971, label: 'Ingresso dos Marotos em Hogwarts', certainty: 'canon' }],
  },
  {
    id: 'first-war', label: 'Primeira Guerra Bruxa', period: 'c. 1970–1981', certainty: 'canon',
    defaultStartYear: 1979, minYear: 1970, maxYear: 1981, contentLevel: 'planned',
    summary: 'Voldemort e os Comensais da Morte contra a Ordem da Fênix.',
    landmarks: [{ year: 1981, label: 'Queda de Voldemort em 31 de outubro', certainty: 'canon' }],
  },
  {
    id: 'harry-potter', label: 'Época de Harry Potter', period: '1991–1998', certainty: 'canon',
    defaultStartYear: 1991, minYear: 1982, maxYear: 1994, contentLevel: 'base',
    summary: 'Época principal do jogo. Primeira a receber conteúdo jogável completo (etapas 7 e 10).',
    landmarks: [{ year: 1991, label: 'Harry Potter ingressa em Hogwarts (1º de setembro)', certainty: 'canon' }],
  },
  {
    id: 'second-war', label: 'Segunda Guerra Bruxa', period: '1995–1998', certainty: 'canon',
    defaultStartYear: 1995, minYear: 1995, maxYear: 1998, contentLevel: 'planned',
    summary: 'Retorno de Voldemort até a Batalha de Hogwarts.',
    landmarks: [{ year: 1998, label: 'Batalha de Hogwarts (2 de maio)', certainty: 'canon' }],
  },
  {
    id: 'post-war', label: 'Pós-guerra', period: '1998–2016', certainty: 'canon',
    defaultStartYear: 2000, minYear: 1998, maxYear: 2016, contentLevel: 'planned',
    summary: 'Reconstrução da sociedade bruxa após a guerra.',
    landmarks: [],
  },
  {
    id: 'next-generation', label: 'Próxima geração', period: '2017 em diante', certainty: 'canon',
    defaultStartYear: 2017, minYear: 2017, maxYear: 2030, contentLevel: 'planned',
    summary: 'Os filhos da geração de Harry chegam a Hogwarts.',
    landmarks: [{ year: 2017, label: 'Alvo Severo Potter ingressa em Hogwarts', certainty: 'canon' }],
  },
  {
    id: 'distant-future', label: 'Futuro distante', period: 'após 2030', certainty: 'campaign',
    defaultStartYear: 2100, minYear: 2031, maxYear: 9999, contentLevel: 'planned',
    summary: 'Período sem cânone: tudo é definido pela campanha.',
    landmarks: [],
  },
  {
    id: 'custom', label: 'Período personalizado', period: 'definido por você', certainty: 'campaign',
    defaultStartYear: 1991, minYear: 1, maxYear: 9999, contentLevel: 'planned',
    summary: 'Ano inicial livre. Datas não canônicas são tratadas como da campanha.',
    landmarks: [],
  },
];

export const findEra = (id: string): EraDefinition | undefined => ERAS.find((e) => e.id === id);
export const ERA_CONTENT_LABEL: Record<EraContentLevel, string> = {
  base: 'Conteúdo base',
  partial: 'Conteúdo parcial',
  planned: 'Conteúdo futuro (estrutura apenas)',
};
export const DATE_CERTAINTY_LABEL: Record<DateCertainty, string> = {
  canon: 'Data canônica',
  estimate: 'Data estimada',
  campaign: 'Data da campanha',
};
