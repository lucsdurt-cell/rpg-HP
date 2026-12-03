/**
 * Contratos de domínio do jogo.
 *
 * ETAPA 1: estes tipos são deliberadamente mínimos e extensíveis. Cada domínio
 * será detalhado na etapa correspondente do roadmap (ver docs/ROADMAP.md).
 * Regras:
 *  - Todo registro persistente carrega `schemaVersion` para permitir migrações.
 *  - Campos novos devem ser opcionais ou acompanhados de migração (etapa 5).
 *  - Nenhum valor mecânico (atributos, recursos) pode ser escrito pela IA.
 */

export type EntityId = string;

/** Data do calendário do jogo. Simulação de tempo: etapa 4. */
export interface GameDate {
  year: number;
  /** 1–12 */
  month: number;
  /** 1–31 */
  day: number;
  /** 0–23 (opcional enquanto o calendário não existir) */
  hour?: number;
  /** 0–59 */
  minute?: number;
}

export type HouseId = 'gryffindor' | 'slytherin' | 'ravenclaw' | 'hufflepuff';

/** Personagem. Criação completa: etapa 2. Atributos: etapa 3. */
export interface Character {
  id: EntityId;
  schemaVersion: number;
  name: string;
  birthDate?: GameDate;
  house?: HouseId | null;
  portraitUrl?: string | null;
  /** Expansão futura: atributos, ranks, grimório, inventário… */
  extensions?: Record<string, unknown>;
}

/** Estado do mundo. Simulação: etapas 7–9 e 17. */
export interface WorldState {
  schemaVersion: number;
  currentDate: GameDate;
  locationId?: EntityId | null;
  extensions?: Record<string, unknown>;
}

/** Campanha persistente. Salvamento completo: etapa 5. */
export interface Campaign {
  id: EntityId;
  schemaVersion: number;
  name: string;
  createdAt: string;
  updatedAt: string;
  protagonistId: EntityId;
  settings?: Partial<CampaignRules>;
  extensions?: Record<string, unknown>;
}

/** Regras de campanha (dificuldade, cânone…). Definidas na etapa 2. */
export type CampaignRules = Record<string, unknown>;

/** Resumo leve para listagens (menu "Carregar campanha"). */
export interface CampaignSummary {
  id: EntityId;
  name: string;
  protagonistName: string;
  updatedAt: string;
}

// ---------------------------------------------------------------------------
// Narrativa
// ---------------------------------------------------------------------------

export type ChoiceRisk = 'unknown' | 'none' | 'low' | 'moderate' | 'high' | 'extreme';

export interface ChoiceRequirement {
  id: string;
  /** Texto exibido ao jogador. Nunca revelar consequências secretas. */
  label: string;
  met: boolean;
}

export interface NarrativeChoice {
  id: EntityId;
  title: string;
  description?: string;
  category?: string;
  requirements?: ChoiceRequirement[];
  available: boolean;
  unavailableReason?: string;
  knownRisk?: ChoiceRisk;
  /** Tempo estimado em minutos, quando conhecido. */
  estimatedMinutes?: number;
  irreversible?: boolean;
}

/** Ação do jogador (escolha ou ação personalizada). Resolução: etapa 6. */
export type PlayerAction =
  | { kind: 'choice'; choiceId: EntityId; chapterId: EntityId; issuedAt: string }
  | { kind: 'custom'; text: string; chapterId: EntityId; issuedAt: string };

export interface AttributeChangeView {
  attribute: string;
  /** Valor textual já formatado pelo motor (ex.: "+1", "Iniciante → Aprendiz"). */
  change: string;
  direction: 'up' | 'down' | 'neutral';
}

export interface PeriodReportEntry {
  label: string;
  value: string;
}

/** Blocos que compõem um capítulo. Lista aberta a novos tipos. */
export type NarrativeBlock =
  | { id: string; type: 'paragraph'; text: string; dropCap?: boolean }
  | { id: string; type: 'dialogue'; speaker: string; text: string; speakerRole?: string; tone?: string }
  | { id: string; type: 'divider'; title?: string }
  | { id: string; type: 'event'; title: string; text: string; importance?: 'minor' | 'major' }
  | { id: string; type: 'result'; title: string; text: string; outcome: 'success' | 'partial' | 'failure' | 'neutral' }
  | { id: string; type: 'attributeChange'; changes: AttributeChangeView[]; note?: string }
  | { id: string; type: 'discovery'; title: string; text: string }
  | { id: string; type: 'achievement'; title: string; text: string }
  | { id: string; type: 'periodReport'; title: string; period: string; entries: PeriodReportEntry[] };

export interface Chapter {
  id: EntityId;
  schemaVersion: number;
  number: number;
  saga?: string;
  title: string;
  date?: GameDate;
  /** Texto livre enquanto o calendário não existir (ex.: "Fim de tarde"). */
  timeLabel?: string;
  location?: string;
  image?: { src: string; alt: string } | null;
  blocks: NarrativeBlock[];
  choices: NarrativeChoice[];
  allowCustomAction: boolean;
}

/** Evento do mundo. Linha do tempo e efeito borboleta: etapa 8. */
export interface GameEvent {
  id: EntityId;
  schemaVersion: number;
  date: GameDate;
  title: string;
  description?: string;
  tags?: string[];
}

// ---------------------------------------------------------------------------
// Sistema
// ---------------------------------------------------------------------------

export type NotificationTone = 'info' | 'success' | 'warning' | 'danger' | 'arcane';

export interface GameNotification {
  id: EntityId;
  title: string;
  message?: string;
  tone: NotificationTone;
  createdAt: string;
  /** Milissegundos até sumir sozinha; ausente = persistente. */
  autoDismissMs?: number;
}

/** Configurações de campanha (dificuldade, IA, áudio…). Etapas futuras. */
export interface GameSettings {
  schemaVersion: number;
  difficulty?: string;
  extensions?: Record<string, unknown>;
}
