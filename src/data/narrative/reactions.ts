/**
 * Reações de NPCs do narrador local (etapa 6, §58–§64). Cada temperamento reage de um jeito: a mesma
 * piada pode divertir uma pessoa e ofender outra. NPCs podem recusar, discordar, ignorar e não
 * concordar com o protagonista. Nada aqui altera relacionamentos mecânicos (etapa 9).
 *
 * Marcadores: {p} = nome da pessoa que reage; ⟨…|…|…⟩ perspectiva; ⟪…|…|…⟫ gênero do protagonista.
 */
import type { StepOutcome, Temperament } from '@/services/validation/narrativeSchemas';

export type ReactionKind = StepOutcome['reactions'][number]['reaction'];
export type ReactionGroup = 'humor' | 'provoke' | 'deceive' | 'social' | 'ask' | 'say' | 'absurd' | 'challenge' | 'help' | 'apology' | 'refusal' | 'passive';

/** Disposição de cada temperamento (0–1): tolerância ao humor, paciência e abertura. */
export const TEMPERAMENT_TRAITS: Record<Temperament, { humor: number; patience: number; openness: number }> = {
  warm: { humor: 0.7, patience: 0.8, openness: 0.8 },
  serious: { humor: 0.25, patience: 0.6, openness: 0.5 },
  strict: { humor: 0.15, patience: 0.35, openness: 0.35 },
  playful: { humor: 0.9, patience: 0.6, openness: 0.7 },
  shy: { humor: 0.5, patience: 0.7, openness: 0.3 },
  irritable: { humor: 0.3, patience: 0.15, openness: 0.35 },
  sarcastic: { humor: 0.75, patience: 0.45, openness: 0.5 },
  aloof: { humor: 0.35, patience: 0.5, openness: 0.2 },
  curious: { humor: 0.6, patience: 0.6, openness: 0.8 },
  anxious: { humor: 0.45, patience: 0.5, openness: 0.5 },
};

/** Lista ponderada [reação, peso] por grupo, conforme sucesso (true), falha (false) ou sem teste (null). */
export function reactionWeights(group: ReactionGroup, t: Temperament, success: boolean | null): [ReactionKind, number][] {
  const d = TEMPERAMENT_TRAITS[t];
  switch (group) {
    case 'humor':
      return success === false
        ? [['confused', 0.3], ['ignores', 0.3], ['annoyed', 1 - d.patience], ['amused', d.humor * 0.3]]
        : [['laughs', d.humor], ['amused', d.humor * 0.6], ['ignores', 0.25], ['annoyed', (1 - d.humor) * (1 - d.patience)], ['offended', (1 - d.humor) * 0.15]];
    case 'provoke':
      return [['annoyed', 1 - d.patience], ['offended', (1 - d.humor) * 0.5], ['ignores', d.patience * 0.6], ['amused', d.humor * 0.4], ['warns', t === 'strict' ? 0.8 : 0.1]];
    case 'deceive':
      return success ? [['agrees', 0.8], ['hesitant', 0.3]] : [['confused', 0.3], ['annoyed', 1 - d.patience], ['warns', t === 'strict' ? 0.7 : 0.15], ['amused', d.humor * 0.3]];
    case 'social':
      return success ? [['agrees', 0.6 + d.openness * 0.4], ['hesitant', 0.2]] : [['refuses', 0.6], ['hesitant', d.openness * 0.5], ['annoyed', (1 - d.patience) * 0.3]];
    case 'ask':
      return [['curious', d.openness], ['agrees', d.openness * 0.8], ['hesitant', 0.3], ['refuses', (1 - d.openness) * 0.4], ['ignores', t === 'aloof' ? 0.4 : 0.05]];
    case 'say':
      return [['pleased', d.openness * 0.6], ['curious', d.openness * 0.5], ['ignores', (1 - d.openness) * 0.5], ['amused', d.humor * 0.2]];
    case 'absurd':
      return success === false
        ? [['confused', 0.5], ['annoyed', 1 - d.patience], ['laughs', d.humor * 0.4]]
        : [['laughs', d.humor * 0.9], ['confused', 0.45], ['worried', t === 'anxious' || t === 'warm' ? 0.4 : 0.1], ['annoyed', (1 - d.patience) * 0.5], ['ignores', 0.15]];
    case 'challenge':
      return [['refuses', 0.6], ['laughs', d.humor * 0.5], ['annoyed', 1 - d.patience], ['curious', d.openness * 0.3]];
    case 'help':
      return [['pleased', d.openness], ['refuses', (1 - d.openness) * 0.5], ['agrees', 0.3]];
    case 'apology':
      return [['pleased', d.patience], ['agrees', 0.4], ['ignores', (1 - d.patience) * 0.5]];
    case 'refusal':
      return [['hesitant', 0.4], ['annoyed', (1 - d.patience) * 0.4], ['agrees', d.patience * 0.5]];
    case 'passive':
      return [['ignores', 0.5], ['curious', d.openness * 0.3], ['worried', t === 'anxious' ? 0.3 : 0.05]];
  }
}

/** Falas e gestos por reação. Duas ou mais variações cada (evita repetir a mesma frase). */
export const REACTION_LINES: Record<ReactionKind, string[]> = {
  laughs: ['{p} ri, sem conseguir se segurar.', '{p} solta uma gargalhada curta e tenta disfarçar.', '{p} ri alto o bastante para outras pessoas olharem.'],
  amused: ['{p} esboça um meio sorriso.', '{p} balança a cabeça, achando alguma graça.', '“Essa foi boa”, admite {p}, a contragosto.'],
  ignores: ['{p} não dá atenção.', '{p} finge que não ouviu e continua o que estava fazendo.', '{p} olha por um instante e volta ao que fazia.'],
  confused: ['{p} franze a testa, sem entender.', '“O quê?”, pergunta {p}, sem acompanhar o assunto.', '{p} olha em volta, como se procurasse uma explicação.'],
  annoyed: ['{p} suspira, impaciente.', '“Agora não”, corta {p}, seco.', '{p} cruza os braços, visivelmente sem paciência.'],
  offended: ['{p} perde o sorriso de repente. Aquilo não caiu bem.', '“Isso não teve graça”, diz {p}, frio.'],
  pleased: ['{p} sorri, parecendo gostar.', '“Que bom”, responde {p}, com sinceridade.'],
  refuses: ['“Não”, responde {p}, simplesmente.', '{p} recusa com educação, mas sem deixar espaço para insistência.', '“Acho que não”, diz {p}.'],
  agrees: ['{p} concorda com um aceno.', '“Está bem”, responde {p}.', '{p} parece aceitar a ideia — ao menos por enquanto.'],
  hesitant: ['{p} hesita, pesando o que ouviu.', '“Talvez”, diz {p}, sem se comprometer.'],
  warns: ['“Cuidado com o tom”, adverte {p}.', '{p} faz uma advertência curta e firme.'],
  curious: ['{p} inclina a cabeça, com curiosidade.', '“Por que a pergunta?”, quer saber {p}.', '{p} responde com outra pergunta.'],
  worried: ['{p} se aproxima, com preocupação.', '“Está tudo bem?”, pergunta {p}, de verdade.'],
};

/** Grupo de reação por ação do catálogo. */
export const ACTION_REACTION_GROUP: Record<string, ReactionGroup> = {
  joke: 'humor', provoke: 'provoke', deceive: 'deceive', persuade: 'social', negotiate: 'social', ask: 'ask', say: 'say',
  perform: 'absurd', feign: 'absurd', challenge: 'challenge', duel: 'challenge', quidditch: 'challenge', help: 'help', apologize: 'apology',
  refuse: 'refusal', accept: 'social', leave: 'passive', 'stay-silent': 'passive', ignore: 'passive', wait: 'passive', 'change-subject': 'say',
  improvise: 'absurd', 'interact-object': 'passive', promise: 'say', trade: 'say', 'cast-spell': 'absurd',
};
