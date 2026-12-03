/**
 * Efeitos mecânicos ESTRUTURADOS dos talentos do catálogo. Descrições livres nunca viram efeito.
 * Talentos personalizados ficam com efeito pendente até existir regra suportada.
 * Todos os efeitos são limitados e entram em grupos com teto (ver mechanicsRules.ts):
 * nenhum talento concede domínio, conhecimento ou bônus genérico em todos os atributos.
 * Talento latente: sem efeito; emergente: metade da intensidade; manifestado: integral.
 */
import type { AffinityAreaId, AttributeId } from '@/types/creationEnums';
import type { ActivityCategory } from './activities';

export type TalentEffect =
  | { type: 'learning'; multiplier: number; categories?: ActivityCategory[]; areas?: AffinityAreaId[]; attributes?: AttributeId[]; note: string }
  | { type: 'consolidation'; efficiencyBonus: number; pendingDecayFactor: number; note: string }
  | { type: 'knowledge-theory'; multiplier: number; note: string }
  | { type: 'energy-capacity'; multiplier: number; note: string }
  | { type: 'energy-recovery'; multiplier: number; note: string }
  | { type: 'capability'; capabilityId: string; note: string };

export interface TalentMechanics {
  /** 'structured': efeitos aplicados agora; 'future-stage': apenas registrados até a etapa indicada. */
  status: 'structured' | 'future-stage';
  effects: TalentEffect[];
  futureStage?: number;
}

export const TALENT_MECHANICS: Record<string, TalentMechanics> = {
  metamorphmagus: {
    status: 'structured',
    effects: [{ type: 'capability', capabilityId: 'innate:metamorphmagus', note: 'Acesso à capacidade inata; controle exige treino (etapa 13). Nenhum bônus de atributo.' }],
    futureStage: 13,
  },
  'natural-legilimens': {
    status: 'structured',
    effects: [
      { type: 'capability', capabilityId: 'innate:legilimency-sense', note: 'Percepções involuntárias; não lê pensamentos com precisão nem concede Oclumência.' },
      { type: 'learning', multiplier: 1.1, areas: ['mind-magic'], note: 'Predisposição em atividades de magia mental.' },
    ],
    futureStage: 13,
  },
  'exceptional-memory': {
    status: 'structured',
    effects: [
      { type: 'consolidation', efficiencyBonus: 0.08, pendingDecayFactor: 0.5, note: 'Retém e consolida melhor o que estudou; não cria conhecimento.' },
      { type: 'knowledge-theory', multiplier: 1.1, note: 'Progresso teórico 10% mais eficiente.' },
    ],
  },
  'exceptional-reserve': {
    status: 'structured',
    effects: [
      { type: 'energy-capacity', multiplier: 1.15, note: 'Capacidade energética 15% maior (não altera o atributo nem o poder).' },
      { type: 'energy-recovery', multiplier: 1.2, note: 'Recuperação de energia 20% mais rápida.' },
      { type: 'learning', multiplier: 1.08, attributes: ['magicalReserve'], note: 'Desenvolvimento da reserva levemente facilitado.' },
    ],
  },
  'natural-flyer': {
    status: 'structured',
    effects: [{ type: 'learning', multiplier: 1.15, categories: ['flight'], note: 'Aprende voo com mais eficiência; não concede experiência competitiva.' }],
    futureStage: 14,
  },
  'potion-instinct': { status: 'structured', effects: [{ type: 'learning', multiplier: 1.1, areas: ['potions'], note: 'Aprendizado de poções facilitado.' }], futureStage: 10 },
  'green-thumb': { status: 'structured', effects: [{ type: 'learning', multiplier: 1.1, areas: ['herbology'], note: 'Aprendizado de herbologia facilitado.' }], futureStage: 10 },
  'rune-sense': { status: 'structured', effects: [{ type: 'learning', multiplier: 1.1, areas: ['runes'], note: 'Aprendizado de runas facilitado.' }], futureStage: 10 },
  'duel-reflexes': { status: 'structured', effects: [{ type: 'learning', multiplier: 1.08, categories: ['combat'], note: 'Treino de duelo levemente mais eficiente; não concede feitiços.' }], futureStage: 12 },
  'creature-empathy': { status: 'future-stage', effects: [], futureStage: 7 },
  parselmouth: { status: 'structured', effects: [{ type: 'capability', capabilityId: 'innate:parseltongue', note: 'Comunicação com serpentes (efeitos narrativos: etapa 13).' }], futureStage: 13 },
  seer: { status: 'future-stage', effects: [], futureStage: 15 },
  'wandless-intuition': { status: 'structured', effects: [{ type: 'learning', multiplier: 1.08, areas: ['wandless'], note: 'Predisposição para magia sem varinha.' }], futureStage: 11 },
  'mental-fortress': { status: 'future-stage', effects: [], futureStage: 13 },
};

export const talentMechanics = (definitionId: string): TalentMechanics | undefined => TALENT_MECHANICS[definitionId];
