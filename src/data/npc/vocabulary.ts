/**
 * Vocabulário estável dos NPCs (etapa 9). Ids nunca são renomeados sem migração; rótulos em pt-BR.
 * Escalas normalizadas 0–100 (50 = típico). Valores atribuídos a personagens canônicos são
 * ESTIMATIVAS DO SISTEMA (os livros não dão números), sempre marcadas como tal na interface.
 */

/** Traços de personalidade graduais (§7). */
export const TRAIT_IDS = [
  'curiosity', 'ambition', 'courage', 'prudence', 'empathy', 'discipline', 'creativity', 'sociability',
  'competitiveness', 'patience', 'loyalty', 'independence', 'honesty', 'self-control', 'persistence', 'humility',
  'generosity', 'sensitivity', 'distrust', 'impulsivity', 'flexibility', 'humor', 'frustration-tolerance', 'recognition-need',
] as const;
export type TraitId = (typeof TRAIT_IDS)[number];

export const TRAIT_LABEL: Record<TraitId, string> = {
  curiosity: 'Curiosidade', ambition: 'Ambição', courage: 'Coragem', prudence: 'Prudência', empathy: 'Empatia', discipline: 'Disciplina',
  creativity: 'Criatividade', sociability: 'Sociabilidade', competitiveness: 'Competitividade', patience: 'Paciência', loyalty: 'Lealdade',
  independence: 'Independência', honesty: 'Honestidade', 'self-control': 'Autocontrole', persistence: 'Persistência', humility: 'Humildade',
  generosity: 'Generosidade', sensitivity: 'Sensibilidade', distrust: 'Desconfiança', impulsivity: 'Impulsividade', flexibility: 'Flexibilidade',
  humor: 'Humor', 'frustration-tolerance': 'Tolerância à frustração', 'recognition-need': 'Necessidade de reconhecimento',
};

/** Valores pessoais (§8). Peso 0–100; valores podem conflitar. */
export const VALUE_IDS = [
  'family', 'friendship', 'knowledge', 'freedom', 'justice', 'security', 'power', 'tradition', 'equality', 'prestige',
  'independence', 'loyalty', 'discovery', 'responsibility', 'compassion',
] as const;
export type ValueId = (typeof VALUE_IDS)[number];

export const VALUE_LABEL: Record<ValueId, string> = {
  family: 'Família', friendship: 'Amizade', knowledge: 'Conhecimento', freedom: 'Liberdade', justice: 'Justiça', security: 'Segurança',
  power: 'Poder', tradition: 'Tradição', equality: 'Igualdade', prestige: 'Prestígio', independence: 'Independência', loyalty: 'Lealdade',
  discovery: 'Descoberta', responsibility: 'Responsabilidade', compassion: 'Compaixão',
};

/** Emoções contextuais (§23). Podem coexistir; cada uma tem intensidade, origem e duração. */
export const EMOTION_IDS = [
  'joy', 'sadness', 'irritation', 'fear', 'anxiety', 'enthusiasm', 'shame', 'pride', 'frustration', 'relief',
  'curiosity', 'longing', 'gratitude', 'disappointment', 'hope', 'loneliness',
] as const;
export type EmotionId = (typeof EMOTION_IDS)[number];

export const EMOTION_LABEL: Record<EmotionId, string> = {
  joy: 'alegria', sadness: 'tristeza', irritation: 'irritação', fear: 'medo', anxiety: 'ansiedade', enthusiasm: 'entusiasmo', shame: 'vergonha',
  pride: 'orgulho', frustration: 'frustração', relief: 'alívio', curiosity: 'curiosidade', longing: 'saudade', gratitude: 'gratidão',
  disappointment: 'decepção', hope: 'esperança', loneliness: 'solidão',
};

/** Sinal de cada emoção para o humor geral (positivo, negativo ou neutro). */
export const EMOTION_VALENCE: Record<EmotionId, -1 | 0 | 1> = {
  joy: 1, sadness: -1, irritation: -1, fear: -1, anxiety: -1, enthusiasm: 1, shame: -1, pride: 1, frustration: -1, relief: 1,
  curiosity: 0, longing: -1, gratitude: 1, disappointment: -1, hope: 1, loneliness: -1,
};

/** Necessidades abstratas (§26). 0 = satisfeita, 100 = urgente. Sem microgerenciamento. */
export const NEED_IDS = ['rest', 'food', 'safety', 'company', 'knowledge', 'achievement', 'privacy', 'recognition', 'fun', 'autonomy'] as const;
export type NeedId = (typeof NEED_IDS)[number];

export const NEED_LABEL: Record<NeedId, string> = {
  rest: 'Descanso', food: 'Alimentação', safety: 'Segurança', company: 'Convivência', knowledge: 'Conhecimento', achievement: 'Realização',
  privacy: 'Privacidade', recognition: 'Reconhecimento', fun: 'Diversão', autonomy: 'Autonomia',
};

/** Dimensões das relações (§45). Direcionais: A→B ≠ B→A. 0–100; ausente = irrelevante/nunca avaliada. */
export const DIMENSION_IDS = [
  'familiarity', 'trust', 'respect', 'affinity', 'affection', 'admiration', 'gratitude', 'loyalty', 'distrust',
  'resentment', 'rivalry', 'comfort', 'intimacy', 'romance',
] as const;
export type DimensionId = (typeof DIMENSION_IDS)[number];

export const DIMENSION_LABEL: Record<DimensionId, string> = {
  familiarity: 'Familiaridade', trust: 'Confiança', respect: 'Respeito', affinity: 'Afinidade', affection: 'Afeto', admiration: 'Admiração',
  gratitude: 'Gratidão', loyalty: 'Lealdade', distrust: 'Desconfiança', resentment: 'Ressentimento', rivalry: 'Rivalidade', comfort: 'Conforto',
  intimacy: 'Intimidade emocional', romance: 'Interesse romântico',
};

/** Categorias derivadas (§53). Nunca armazenadas como verdade: calculadas das dimensões e dos vínculos. */
export const SOCIAL_CATEGORY_IDS = [
  'stranger', 'acquaintance', 'colleague', 'friend', 'close-friend', 'best-friend', 'mentor', 'apprentice', 'ally', 'rival',
  'adversary', 'enemy', 'family', 'romantic-interest', 'partner',
] as const;
export type SocialCategoryId = (typeof SOCIAL_CATEGORY_IDS)[number];

export const SOCIAL_CATEGORY_LABEL: Record<SocialCategoryId, string> = {
  stranger: 'Desconhecido', acquaintance: 'Conhecido', colleague: 'Colega', friend: 'Amigo', 'close-friend': 'Amigo próximo',
  'best-friend': 'Melhor amigo', mentor: 'Mentor', apprentice: 'Aprendiz', ally: 'Aliado', rival: 'Rival', adversary: 'Adversário',
  enemy: 'Inimigo', family: 'Familiar', 'romantic-interest': 'Interesse romântico', partner: 'Parceiro',
};

/** Vínculos estruturais (não derivados de números): parentesco, autoridade, compromisso. */
export const BOND_TAG_IDS = [
  'family', 'parent', 'child', 'sibling', 'twin', 'mentor', 'apprentice', 'teacher', 'student', 'headmaster', 'employer', 'employee',
  'housemate', 'classmate', 'teammate', 'partner', 'engaged', 'married', 'ex-partner',
] as const;
export type BondTagId = (typeof BOND_TAG_IDS)[number];

/** Intenções comunicativas (§129). */
export const DIALOGUE_INTENT_IDS = [
  'greet', 'ask', 'explain', 'disagree', 'joke', 'tease', 'advise', 'invite', 'console', 'thank', 'refuse', 'negotiate', 'warn',
  'share', 'worry',
] as const;
export type DialogueIntent = (typeof DIALOGUE_INTENT_IDS)[number];

/** Fases da vida (§22). Limites em anos completos. */
export const LIFE_STAGE_IDS = ['childhood', 'adolescence', 'youth', 'adulthood', 'maturity', 'old-age'] as const;
export type NpcLifeStage = (typeof LIFE_STAGE_IDS)[number];
export const LIFE_STAGE_LABEL: Record<NpcLifeStage, string> = {
  childhood: 'Infância', adolescence: 'Adolescência', youth: 'Juventude', adulthood: 'Vida adulta', maturity: 'Maturidade', 'old-age': 'Velhice',
};

/** Níveis de simulação (§114). */
export const SIM_LEVEL_IDS = ['detailed', 'intermediate', 'aggregate', 'inactive'] as const;
export type NpcSimulationLevel = (typeof SIM_LEVEL_IDS)[number];
export const SIM_LEVEL_LABEL: Record<NpcSimulationLevel, string> = {
  detailed: 'Detalhada', intermediate: 'Intermediária', aggregate: 'Agregada', inactive: 'Inativa ou histórica',
};

/** Estados de objetivos (§29). */
export const GOAL_STATUS_IDS = ['potential', 'planned', 'active', 'in-progress', 'blocked', 'paused', 'completed', 'failed', 'abandoned', 'replaced'] as const;
export type NpcGoalStatus = (typeof GOAL_STATUS_IDS)[number];
export const GOAL_STATUS_LABEL: Record<NpcGoalStatus, string> = {
  potential: 'Potencial', planned: 'Planejado', active: 'Ativo', 'in-progress': 'Em progresso', blocked: 'Bloqueado', paused: 'Pausado',
  completed: 'Concluído', failed: 'Fracassado', abandoned: 'Abandonado', replaced: 'Substituído',
};

/** Crença individual (§86). "Desconhecido" = ausência de registro. */
export const BELIEF_IDS = ['confirmed', 'belief', 'suspicion', 'rumor', 'hypothesis', 'false', 'outdated'] as const;
export type NpcBeliefLevel = (typeof BELIEF_IDS)[number];
export const BELIEF_LABEL: Record<NpcBeliefLevel, string> = {
  confirmed: 'Confirmado', belief: 'Crença', suspicion: 'Suspeita', rumor: 'Boato', hypothesis: 'Hipótese', false: 'Informação falsa', outdated: 'Desatualizado',
};

/** Contextos de reputação (§79). */
export const REPUTATION_CONTEXT_IDS = ['academic', 'sport', 'professional', 'social', 'moral', 'institutional'] as const;
export type ReputationContext = (typeof REPUTATION_CONTEXT_IDS)[number];
export const REPUTATION_LABEL: Record<ReputationContext, string> = {
  academic: 'Acadêmica', sport: 'Esportiva', professional: 'Profissional', social: 'Social', moral: 'Moral', institutional: 'Institucional',
};

/** Estados de promessas (§93). */
export const PROMISE_STATE_IDS = ['pending', 'kept', 'broken', 'renegotiated', 'unfeasible'] as const;
export type SocialPromiseState = (typeof PROMISE_STATE_IDS)[number];
export const PROMISE_STATE_LABEL: Record<SocialPromiseState, string> = {
  pending: 'Pendente', kept: 'Cumprida', broken: 'Quebrada', renegotiated: 'Renegociada', unfeasible: 'Inviável',
};
