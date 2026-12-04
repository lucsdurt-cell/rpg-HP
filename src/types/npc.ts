/**
 * Definições ESTÁTICAS dos NPCs (etapa 9): perfis de referência, modelos de objetivos, atividades,
 * agendas, grupos e ações históricas autônomas. Imutáveis; cada campanha guarda só a instância
 * (`state.social`, esquema em services/validation/socialSchemas.ts).
 *
 * Números de personalidade são ESTIMATIVAS DO SISTEMA, nunca valores oficiais.
 */
import type { DimensionId, NeedId, TraitId, ValueId, BondTagId } from '@/data/npc/vocabulary';
import type { Belief, Effect } from '@/types/history';

/** Perfil de voz (§130): características gerais de comunicação, escalas 0–100. */
export interface DialogueVoiceProfile {
  formality: number;
  verbosity: number;
  humor: number;
  directness: number;
  questions: number;
  warmth: number;
  /** Assuntos preferidos (chaves de `TOPICS`). */
  topics: string[];
  /** Hábitos verbais curtos e ORIGINAIS (nunca falas dos livros). */
  quirks: string[];
}

export type NpcRole = 'student' | 'teacher' | 'headmaster' | 'staff' | 'parent' | 'worker' | 'shopkeeper' | 'official' | 'researcher' | 'retired';

export type ScheduleTemplateId = 'student' | 'teacher' | 'headmaster' | 'school-staff' | 'worker' | 'shopkeeper' | 'home-parent' | 'child-home' | 'retired';

/** Área em que o NPC tende a estudar/treinar (especialização gradual, §105). */
export interface NpcSpecialty {
  /** Atividade do catálogo de atividades de NPC. */
  activity: string;
  /** Assunto de conhecimento (registro da etapa 3). */
  subject: string;
  weight: number;
}

/** Perfil de referência de um NPC canônico (sobre a biblioteca de lore da etapa 7). */
export interface NpcProfile {
  /** Id estável da biblioteca (`char.<slug>`). */
  id: string;
  /** Nível de detalhamento REAL do perfil (não declarar todos iguais, §20). */
  detail: 'rich' | 'standard' | 'basic';
  role: NpcRole;
  schedule: ScheduleTemplateId;
  traits: Partial<Record<TraitId, number>>;
  values: Partial<Record<ValueId, number>>;
  interests: string[];
  fears: string[];
  /** Modelos de objetivo que o personagem tende a formar (`GOAL_TEMPLATES`). */
  ambitions: string[];
  specialties: NpcSpecialty[];
  voice: DialogueVoiceProfile;
  /** Segredos pessoais (`SOCIAL_SECRETS`) que o personagem guarda. */
  secrets?: string[];
  /** Disponibilidade romântica de referência; nunca garante nada (§64). */
  romance: 'open' | 'reserved' | 'not-applicable';
  /** Cuidados de projeto (ex.: "não é onisciente"). */
  notes: string;
}

export interface GoalTemplate {
  id: string;
  category: 'study' | 'grades' | 'spell' | 'competition' | 'friendship' | 'family' | 'mystery' | 'invention' | 'career' | 'protect' | 'recognition' | 'rest' | 'opportunity' | 'teaching' | 'research';
  label: string;
  /** Valor ou necessidade que motiva o objetivo. */
  motivation: ValueId | NeedId;
  priority: number;
  conditions: {
    roles?: NpcRole[];
    minAge?: number;
    maxAge?: number;
    atSchool?: boolean;
    /** Traço mínimo (qualquer um basta). */
    traitsAny?: Partial<Record<TraitId, number>>;
    /** Exige interesse declarado no perfil. */
    interest?: string;
  };
  /** Atividades que fazem o objetivo avançar. */
  strategies: string[];
  /** Horas de atividade para concluir (null = contínuo, nunca "concluído"). */
  targetHours: number | null;
  visibility: 'public' | 'private';
  /** Prazo opcional. */
  deadline: 'end-of-term' | 'end-of-year' | null;
  /** Objetivo cooperativo (projeto compartilhado). */
  shared?: boolean;
}

export type NpcPlace = 'library' | 'common-room' | 'grounds' | 'great-hall' | 'classroom' | 'pitch' | 'home' | 'workshop' | 'office' | 'village' | 'dormitory' | 'staff-room' | 'shop' | 'ministry';

export interface NpcActivityDef {
  id: string;
  label: string;
  /** Atividade do catálogo temporal (etapa 4) usada pelo motor de progressão. */
  timeActivity: string;
  /** Assunto de conhecimento padrão quando a atividade é estudo/treino. */
  subject?: string;
  guidance?: 'none' | 'peer' | 'teacher' | 'master';
  place: NpcPlace;
  /** Necessidades atendidas (valores negativos satisfazem). */
  needs: Partial<Record<NeedId, number>>;
  /** Afinidade com traços (positivo atrai, negativo afasta). */
  traits: Partial<Record<TraitId, number>>;
  values?: Partial<Record<ValueId, number>>;
  social: 'solo' | 'group' | 'either';
  /** Interação típica quando há outras pessoas. */
  interaction: string | null;
  requires?: { atSchool?: boolean; roles?: NpcRole[]; minAge?: number; interest?: string };
  /** Risco conhecido (0–1) — pesa contra a utilidade. */
  risk: number;
}

export interface CanonRelationSeed {
  from: string;
  to: string;
  dims: Partial<Record<DimensionId, number>>;
  tags: BondTagId[];
  /** A relação só existe a partir desta data (ex.: professores a partir da contratação). null = desde sempre. */
  since: { year: number; month?: number } | null;
  note: string;
}

export interface CanonGroupDef {
  id: string;
  name: string;
  purpose: string;
  kind: 'friends' | 'study' | 'club' | 'team' | 'research' | 'organization' | 'family' | 'alliance' | 'project';
  members: Array<{ id: string; role: string; from?: { year: number; month?: number }; to?: { year: number; month?: number } }>;
  /** Visibilidade pública ou secreta (organizações secretas não aparecem sem conhecimento, §146). */
  visibility: 'public' | 'secret';
  /** Chave de conhecimento que revela um grupo secreto. */
  revealKey?: string;
  /** Objetivo compartilhado (`GOAL_TEMPLATES`). */
  goal?: string;
  conditions: string;
}

/** Segredo pessoal (§84): conteúdo, conhecedores, condições de revelação, sensibilidade. */
export interface SocialSecretDef {
  id: string;
  owner: string;
  title: string;
  text: string;
  /** Sensibilidade 1–3 (3 = nunca contado sem confiança altíssima). */
  sensitivity: 1 | 2 | 3;
  knownBy: string[];
  /** Confiança mínima do dono em quem pergunta para contar. */
  revealTrust: number;
}

/**
 * Ação histórica autônoma de um NPC (§109–§111). Só dispara quando o NPC realmente SABE algo
 * (conhecimento individual da linha temporal), quando a personalidade e os valores pesam a favor e
 * nunca com sucesso garantido: o teste usa os atributos do próprio NPC.
 */
export interface NpcHistoryActionDef {
  id: string;
  actor: string;
  label: string;
  /** Conhecimento exigido do ator (chave da linha temporal) e crença mínima. */
  knows: { key: string; min: Belief };
  /** Pessoas que precisam estar vivas. */
  alive: string[];
  /** Janela de datas (inclusive). */
  window: { from: [number, number, number]; to: [number, number, number] };
  /** O ator precisa estar em Hogwarts no período letivo. */
  atSchool: boolean;
  /** Traços/valores que motivam a ação (pontuação mínima ponderada 0–100). */
  motive: { traits: Partial<Record<TraitId, number>>; values: Partial<Record<ValueId, number>>; min: number };
  /** Confiança mínima do ator em alguém de quem depende a ação (ex.: a professora a quem conta). */
  trusts?: { who: string; min: number };
  check: { profile: string; difficulty: number };
  success: { effects: Effect[]; text: string };
  failure: { effects: Effect[]; text: string };
}
