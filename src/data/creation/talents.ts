/**
 * Catálogo de talentos. Classificação obrigatória (ver docs/LORE.md):
 * - sourceClass `canon`: habilidade existente nas obras (ex.: metamorfomagia);
 * - `original`: predisposição criada para o jogo, sem efeito canônico.
 * Nenhum talento concede domínio inicial: efeitos mecânicos chegam nas etapas indicadas.
 */
import type { AffinityAreaId, RARITY_IDS, TALENT_CATEGORY_IDS, SOURCE_CLASS_IDS } from '@/types/creationEnums';

export type Rarity = (typeof RARITY_IDS)[number];
export type TalentCategory = (typeof TALENT_CATEGORY_IDS)[number];
export type SourceClass = (typeof SOURCE_CLASS_IDS)[number];

export interface TalentDefinition {
  id: string;
  name: string;
  category: TalentCategory;
  rarity: Rarity;
  sourceClass: SourceClass;
  description: string;
  /** Efeitos previstos (descritivos até a etapa indicada). */
  effects: string;
  limitations: string;
  prerequisites: string[];
  incompatibleWith: string[];
  affinityArea?: AffinityAreaId;
  /** Etapa em que os efeitos passam a ser aplicados mecanicamente. */
  effectsStage: number;
}

/** Custo em pontos de talento por raridade (modo de seleção equilibrado). */
export const RARITY_COST: Record<Rarity, number> = { common: 1, uncommon: 2, rare: 3, 'very-rare': 4, legendary: 5 };
/** Peso relativo no sorteio aleatório (raros aparecem menos). */
export const RARITY_WEIGHT: Record<Rarity, number> = { common: 40, uncommon: 25, rare: 12, 'very-rare': 5, legendary: 2 };

export const TALENTS: readonly TalentDefinition[] = [
  { id: 'metamorphmagus', name: 'Metamorfomagia', category: 'canon-innate', rarity: 'very-rare', sourceClass: 'canon',
    description: 'Capacidade inata de alterar a própria aparência por vontade.',
    effects: 'Mudanças de aparência temporárias registradas separadamente da aparência original.',
    limitations: 'Exige treino para controle fino; emoções fortes podem causar mudanças involuntárias.',
    prerequisites: [], incompatibleWith: [], effectsStage: 13 },
  { id: 'natural-legilimens', name: 'Legilimência natural', category: 'canon-innate', rarity: 'very-rare', sourceClass: 'canon',
    description: 'Sensibilidade inata a pensamentos e emoções alheios.',
    effects: 'Percepções involuntárias de emoções e intenções; base para a magia mental.',
    limitations: 'Sem treino, é instável e não permite leitura deliberada de memórias.',
    prerequisites: [], incompatibleWith: [], affinityArea: 'mind-magic', effectsStage: 13 },
  { id: 'parselmouth', name: 'Ofidioglossia', category: 'canon-innate', rarity: 'legendary', sourceClass: 'canon',
    description: 'Capacidade de compreender e falar a língua das serpentes.',
    effects: 'Comunicação com serpentes; reações sociais fortes quando revelada.',
    limitations: 'Extremamente rara e estigmatizada na Grã-Bretanha bruxa.',
    prerequisites: [], incompatibleWith: [], affinityArea: 'creatures', effectsStage: 13 },
  { id: 'seer', name: 'Vidência', category: 'canon-innate', rarity: 'very-rare', sourceClass: 'canon',
    description: 'Dom raro de vislumbrar acontecimentos futuros.',
    effects: 'Visões e profecias raras e involuntárias, controladas pelo mestre.',
    limitations: 'Nunca revela o futuro com precisão nem a pedido do jogador.',
    prerequisites: [], incompatibleWith: [], effectsStage: 15 },
  { id: 'exceptional-memory', name: 'Memória excepcional', category: 'predisposition', rarity: 'uncommon', sourceClass: 'original',
    description: 'Facilidade para reter o que estudou. (Memória fotográfica literal só como talento personalizado.)',
    effects: 'Bônus futuro em revisão de conteúdo teórico.',
    limitations: 'Não substitui a prática: conhecimento teórico ≠ domínio.',
    prerequisites: [], incompatibleWith: [], effectsStage: 3 },
  { id: 'exceptional-reserve', name: 'Reserva mágica excepcional', category: 'predisposition', rarity: 'rare', sourceClass: 'original',
    description: 'Capacidade de sustentar magia por mais tempo que o comum.',
    effects: 'Recuperação e capacidade de reserva maiores (etapa 3).',
    limitations: 'Não aumenta o poder de cada feitiço.',
    prerequisites: [], incompatibleWith: [], effectsStage: 3 },
  { id: 'natural-flyer', name: 'Afinidade com voo', category: 'predisposition', rarity: 'common', sourceClass: 'original',
    description: 'Equilíbrio e instinto natural sobre uma vassoura.',
    effects: 'Aprendizado de voo facilitado.', limitations: 'Ainda exige treino e vassoura.',
    prerequisites: [], incompatibleWith: [], affinityArea: 'flying', effectsStage: 14 },
  { id: 'creature-empathy', name: 'Afinidade com criaturas', category: 'predisposition', rarity: 'common', sourceClass: 'original',
    description: 'Criaturas mágicas tendem a reagir com menos hostilidade.',
    effects: 'Reações iniciais mais favoráveis de criaturas.', limitations: 'Não torna criaturas perigosas inofensivas.',
    prerequisites: [], incompatibleWith: [], affinityArea: 'creatures', effectsStage: 7 },
  { id: 'potion-instinct', name: 'Instinto para poções', category: 'predisposition', rarity: 'common', sourceClass: 'original',
    description: 'Percepção apurada de aromas, texturas e tempos de preparo.',
    effects: 'Aprendizado de poções facilitado.', limitations: 'Receitas ainda precisam ser estudadas.',
    prerequisites: [], incompatibleWith: [], affinityArea: 'potions', effectsStage: 10 },
  { id: 'green-thumb', name: 'Mão boa para plantas', category: 'predisposition', rarity: 'common', sourceClass: 'original',
    description: 'Plantas mágicas prosperam sob seus cuidados.',
    effects: 'Aprendizado de herbologia facilitado.', limitations: 'Plantas perigosas continuam perigosas.',
    prerequisites: [], incompatibleWith: [], affinityArea: 'herbology', effectsStage: 10 },
  { id: 'rune-sense', name: 'Afinidade com runas', category: 'predisposition', rarity: 'uncommon', sourceClass: 'original',
    description: 'Facilidade em reconhecer padrões em escritas antigas.',
    effects: 'Aprendizado de runas antigas facilitado.', limitations: 'Disciplina eletiva a partir do 3º ano.',
    prerequisites: [], incompatibleWith: [], affinityArea: 'runes', effectsStage: 10 },
  { id: 'duel-reflexes', name: 'Reflexos de duelista', category: 'predisposition', rarity: 'uncommon', sourceClass: 'original',
    description: 'Reação rápida sob pressão.', effects: 'Iniciativa melhor em duelos (etapa 12).',
    limitations: 'Não concede feitiços.', prerequisites: [], incompatibleWith: [], affinityArea: 'defense', effectsStage: 12 },
  { id: 'wandless-intuition', name: 'Intuição para magia sem varinha', category: 'rare-trait', rarity: 'rare', sourceClass: 'original',
    description: 'Magia acidental mais frequente e direcionável na infância.',
    effects: 'Base para aprender magia sem varinha muito mais tarde.',
    limitations: 'Não permite lançar feitiços sem varinha no início.', prerequisites: [], incompatibleWith: [],
    affinityArea: 'wandless', effectsStage: 11 },
  { id: 'mental-fortress', name: 'Mente resistente', category: 'rare-trait', rarity: 'rare', sourceClass: 'original',
    description: 'Resistência natural a influências mentais.', effects: 'Base para oclumência (etapa 13).',
    limitations: 'Não é oclumência treinada.', prerequisites: [], incompatibleWith: [], affinityArea: 'mind-magic', effectsStage: 13 },
];

export const findTalent = (id: string): TalentDefinition | undefined => TALENTS.find((t) => t.id === id);
