/**
 * Contratos ESTÁTICOS da linha temporal (etapa 8). Definições canônicas e originais vivem em
 * `data/history/*` e são imutáveis (referência). O estado mutável de cada campanha está em
 * `services/validation/historySchemas.ts` (`campaign.state.history`).
 *
 * Três camadas (§5):
 * - **Canônica**: `HistoricalEventDefinition` (nunca muda; é o que PODERIA acontecer).
 * - **Campanha**: instâncias, pessoas, objetos, fatos e registros (o que REALMENTE aconteceu).
 * - **Potencial**: instâncias ainda não resolvidas (agendadas, condicionadas, adiadas…).
 */

export type FactValue = string | number | boolean | null;

/** Data histórica com precisão explícita (§7): nada vira dia exato sem fonte. */
export interface HDate {
  year: number;
  month?: number;
  day?: number;
}
export type HPrecision = 'day' | 'month' | 'year' | 'approx-year' | 'decade' | 'century';

/** Tipos de dependência (§12). Servem para explicar e indexar; a lógica está na árvore. */
export type DependencyType =
  | 'required' | 'alternative' | 'partial' | 'temporal' | 'location' | 'knowledge' | 'resource'
  | 'participant' | 'political' | 'relationship' | 'existence' | 'goal';

export type Belief = 'false' | 'rumor' | 'contested' | 'suspicion' | 'testimony' | 'evidence' | 'confirmed';
export type GoalStatus = 'active' | 'dormant' | 'achieved' | 'abandoned' | 'impossible';

export const HISTORY_EVENT_STATUSES = [
  'not-started', 'potential', 'scheduled', 'conditional', 'preparing', 'in-progress', 'completed', 'altered',
  'postponed', 'prevented', 'cancelled', 'replaced', 'impossible', 'unresolved',
] as const;
export type HistoryEventStatus = (typeof HISTORY_EVENT_STATUSES)[number];

/** Estados finais: o acontecimento não volta a ser avaliado (o passado não é reescrito). */
export const FINAL_STATUSES: readonly HistoryEventStatus[] = ['completed', 'altered', 'prevented', 'cancelled', 'replaced', 'impossible', 'unresolved'];
/** Estados finais em que o resultado ORIGINAL não aconteceu. */
export const NOT_HAPPENED: readonly HistoryEventStatus[] = ['prevented', 'cancelled', 'replaced', 'impossible', 'unresolved'];

/** Condição atômica (§11). Sempre por ids estáveis, nunca por nomes. */
export type Atom =
  | { k: 'alive'; who: string }
  | { k: 'dead'; who: string }
  /** Nascido e vivo no momento (existência temporal, §25). */
  | { k: 'exists'; who: string }
  | { k: 'person'; who: string; legal?: string[]; location?: string[] }
  | { k: 'fact'; key: string; eq?: FactValue; ne?: FactValue; in?: FactValue[]; gte?: number; lte?: number }
  | { k: 'artifact'; id: string; state?: ArtifactCondition[]; owner?: string[]; notOwner?: string[] }
  /** Resultado de outro acontecimento. `outcome` = variante ('canon' ou alternativa). */
  | { k: 'event'; id: string; is: HistoryEventStatus[]; outcome?: string[] }
  | { k: 'knows'; holder: string; key: string; min: Belief }
  | { k: 'goal'; id: string; is: GoalStatus[] }
  | { k: 'date'; before?: HDate; after?: HDate }
  /** Situação do protagonista (para intervenções): na escola, ano escolar, alcance do mundo bruxo. */
  | { k: 'self'; atSchool?: boolean; schoolId?: string[]; schoolYear?: [number, number]; reachable?: boolean };

export type ArtifactCondition = 'intact' | 'destroyed' | 'lost' | 'hidden';

export type Condition =
  | { all: Condition[] }
  | { any: Condition[] }
  | { not: Condition }
  /** Dependência parcial: pelo menos N das condições (§12). */
  | { atLeast: number; of: Condition[] }
  | (Atom & { dep?: DependencyType; label?: string });

/** Efeito de uma consequência — o único jeito de mudar o mundo da campanha. */
export type Effect =
  | { e: 'fact'; key: string; value: FactValue }
  | { e: 'person'; who: string; alive?: boolean; legal?: string; location?: string; cause?: string }
  | { e: 'artifact'; id: string; state?: ArtifactCondition; owner?: string; location?: string; means?: string }
  | { e: 'goal'; id: string; status: GoalStatus; reason?: string }
  | { e: 'knowledge'; holders: string[]; key: string; belief: Belief };

/** Escalas do efeito borboleta (§14), da menor para a maior. */
export const SCALES = ['individual', 'interpersonal', 'local', 'institutional', 'national', 'international', 'historical'] as const;
export type Scale = (typeof SCALES)[number];

export type Channel = 'prophet' | 'school' | 'letter' | 'rumor' | 'official' | 'none';

export interface NewsDef {
  channel: Channel;
  /** Título e texto ORIGINAIS, do ponto de vista de quem publica (pode ter erros e vieses, §48). */
  headline: string;
  text: string;
}

export interface ConsequenceDef {
  id: string;
  /** Descrição original da consequência (o que muda), sem spoilers no texto público. */
  text: string;
  scale: Scale;
  /** Imediata, curto prazo (horas–semanas) ou longo prazo (meses–anos), em minutos depois. */
  delay?: { minutes: number; kind: 'short' | 'long' };
  effects: Effect[];
  /** Só se aplica quando esta condição vale no momento (consequência condicional). */
  when?: Condition;
  visibility: 'public' | 'local' | 'secret';
}

export interface OutcomeDef {
  id: string;
  label: string;
  summary: string;
  conditions: Condition;
  consequences: ConsequenceDef[];
  news?: NewsDef;
  /** `replaced`: outro acontecimento ocupa o lugar do original; `altered`: o mesmo, de outro jeito. */
  status: 'altered' | 'replaced';
}

export type EventCategory =
  | 'founding' | 'society' | 'institution' | 'conflict' | 'war' | 'school' | 'legal' | 'artifact'
  | 'death' | 'sport' | 'generation' | 'goal' | 'investigation';

export interface SourceRef {
  /** Livros (hp1…hp7) ou material complementar (`supplement`) ou `original` (do RPG). */
  books: string[];
  chapters?: string;
  /** `explicit`: dito no texto; `inferred`: dedução coerente; `original`: conteúdo do RPG. */
  kind: 'explicit' | 'inferred' | 'supplement' | 'original';
}

export interface HistoricalEventDefinition {
  /** `hist.<slug>` — estável; nunca renomear sem migração. */
  id: string;
  name: string;
  /** Resumo ORIGINAL (interno; pode conter segredos — nunca exibido sem visibilidade). */
  summary: string;
  /** O que o público sabe quando o acontecimento é público. */
  publicSummary: string;
  category: EventCategory;
  period: string;
  window: { earliest: HDate; latest: HDate; precision: HPrecision };
  /** Duração (acontecimentos longos: torneios, guerras). Em andamento até lá. */
  end?: HDate;
  locationId: string | null;
  participants: { id: string; role: string; physical: boolean }[];
  /** Causas canônicas (ids de outros acontecimentos), para a memória causal. */
  causes: string[];
  /** Condições do desfecho ORIGINAL. */
  conditions: Condition;
  /** Condições impeditivas: valendo, o acontecimento é impedido. */
  blockers?: Condition;
  /** Desfechos alternativos válidos (convergência legítima, §21). Avaliados na ordem. */
  alternatives?: OutcomeDef[];
  consequences: ConsequenceDef[];
  /** Recursos exclusivos (§71): dois acontecimentos simultâneos nunca usam o mesmo. */
  resources?: string[];
  /** Objetivos envolvidos (ids de `GOALS`). */
  goals?: string[];
  importance: Scale;
  visibility: 'public' | 'local' | 'secret';
  news?: NewsDef;
  source: SourceRef;
  continuity: 'books' | 'supplement' | 'rpg-original';
  /** `modeled`: tem condições e efeitos; `reference`: só registro (sem simulação causal). */
  implementation: 'modeled' | 'reference';
  /** Desempate de simultâneos (maior primeiro). */
  priority: number;
  /** Verbete da biblioteca (texto da Enciclopédia). */
  loreId?: string;
  /**
   * Incerteza legítima (§77), em qualquer modo: chance de o desfecho original ocorrer quando as
   * condições valem; senão, a alternativa `elseOutcome`. Sorteio determinístico pela semente.
   */
  roll?: { chance: number; elseOutcome: string };
  /** Variação natural (só no modo dinâmico): chance de o desfecho original NÃO ocorrer. */
  variance?: { chance: number; outcome: string };
  /** Recorrência de acontecimentos ORIGINAIS (§51), com limite. */
  recurrence?: { everyYears: number; maxOccurrences: number };
  /** Resolução de simulação (§73). */
  resolution: 'detailed' | 'intermediate' | 'aggregate';
  /** Antes da data mínima: em preparação (dias), quando as condições já valem. */
  prepareDays?: number;
}

export interface PersonDef {
  /** Id da biblioteca (`char.*` ou `ind.*`). */
  id: string;
  /** Situação jurídica inicial e local inicial, quando importam para a história. */
  legal?: string;
  location?: string;
}

export interface ArtifactInstanceDef {
  /** Instância (`inst.*`), sempre ligada a uma definição da biblioteca (`art.*`). */
  id: string;
  definitionId: string;
  name: string;
  /** Nome exibido quando a natureza é secreta (ex.: horcrux = "um diário antigo"). */
  publicName: string;
  unique: true;
  /** Natureza secreta (horcrux, relíquia): nunca revelada sem conhecimento (`knows`). */
  secretKey?: string;
  /** Desde quando existe (antes disso a instância não existe). */
  createdAt: HDate;
  owner: string;
  location: string;
  /** Meios válidos de destruição (§42). Sem um deles, destruir é recusado. */
  destroyMeans: string[];
}

export interface GoalDef {
  id: string;
  ownerId: string;
  label: string;
  /** Visibilidade: objetivos de antagonistas são secretos. */
  visibility: 'public' | 'secret';
  initial: GoalStatus;
}

export interface InterventionDef {
  id: string;
  /** Acontecimentos que a intervenção pode afetar (para a memória causal). */
  eventIds: string[];
  /** Texto da escolha: neutro, sem dizer se preserva ou altera o cânone (§66). */
  label: string;
  prompt: string;
  approach: 'investigate' | 'help' | 'prevent' | 'warn' | 'report' | 'protect' | 'negotiate' | 'observe';
  requires: Condition;
  /** Teste de capacidade (§78): perfil de `CHECK_PROFILES` (atributos efetivos) contra a dificuldade, resolvido pelo motor. */
  check: { profile: string; difficulty: number } | null;
  success: { effects: Effect[]; text: string; scale: Scale };
  failure: { effects: Effect[]; text: string; scale: Scale };
  /** Pode ser tentada de novo depois de N dias (null = uma vez só). */
  retryDays: number | null;
}
