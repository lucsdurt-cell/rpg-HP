/**
 * Opções dos formulários temporais (etapa 4): listas de valor/rótulo prontas para os campos de
 * seleção. Somente apresentação — os valores são os identificadores estáveis aceitos pelos
 * comandos; o motor continua validando tudo.
 */
import { ATTRIBUTE_INFO } from '@/data/creation/options';
import { KNOWLEDGE_AREA_IDS, KNOWLEDGE_AREA_LABEL } from '@/data/rules/knowledgeAreas';
import { RELEVANCE_IDS, RoutineRules } from '@/data/rules/timeRules';
import { ATTRIBUTE_IDS } from '@/types/creationEnums';
import { PRIORITY_IDS, type Appointment, type ProjectDefinition, type RoutineDefinition, type ScheduledEvent } from '@/services/validation/timeSchemas';
import { MONTH_LABEL, WEEKDAY_LABEL } from '../calendar';
import type { PatternKind } from './forms';
import {
  APPOINTMENT_CATEGORY_LABEL,
  CONDITION_FAIL_LABEL,
  CONFLICT_LABEL,
  INTENSITY_LABEL,
  ON_REACHED_LABEL,
  PRIORITY_LABEL,
  PROJECT_CATEGORY_LABEL,
  RELEVANCE_LABEL,
  ROUTINE_CATEGORY_LABEL,
} from './labels';

type Option<T extends string> = { value: T; label: string };

const entries = <K extends string>(labels: Record<K, string>): Array<Option<K>> => (Object.keys(labels) as K[]).map((value) => ({ value, label: labels[value] }));

export const PRIORITY_OPTIONS: Array<Option<(typeof PRIORITY_IDS)[number]>> = PRIORITY_IDS.map((value) => ({ value, label: PRIORITY_LABEL[value] }));
export const INTENSITY_OPTIONS: Array<Option<RoutineDefinition['intensity']>> = entries(INTENSITY_LABEL);
export const ROUTINE_CATEGORY_OPTIONS: Array<Option<RoutineDefinition['category']>> = entries(ROUTINE_CATEGORY_LABEL);
export const CONFLICT_OPTIONS: Array<Option<RoutineDefinition['policies']['conflict']>> = entries(CONFLICT_LABEL);
export const CONDITION_FAIL_OPTIONS: Array<Option<RoutineDefinition['policies']['onConditionFail']>> = entries(CONDITION_FAIL_LABEL);
export const ON_REACHED_OPTIONS: Array<Option<RoutineDefinition['objectives'][number]['onReached']>> = entries(ON_REACHED_LABEL);

export const OBJECTIVE_KIND_OPTIONS: Array<Option<'none' | 'hours' | 'attribute' | 'knowledge'>> = [
  { value: 'none', label: 'Sem objetivo' },
  { value: 'hours', label: 'Horas dedicadas' },
  { value: 'attribute', label: 'Atributo (pontos)' },
  { value: 'knowledge', label: 'Conhecimento (nível)' },
];

export const ATTRIBUTE_OPTIONS: Array<Option<string>> = ATTRIBUTE_IDS.map((id) => ({ value: id, label: ATTRIBUTE_INFO[id].label }));
export const KNOWLEDGE_OPTIONS: Array<Option<string>> = KNOWLEDGE_AREA_IDS.map((id) => ({ value: id, label: KNOWLEDGE_AREA_LABEL[id] }));

export const PATTERN_OPTIONS: Array<Option<PatternKind>> = [
  { value: 'daily', label: 'Todos os dias' },
  { value: 'weekdays', label: 'Dias da semana escolhidos' },
  { value: 'weekly', label: 'Semanal (a cada N semanas)' },
  { value: 'monthly', label: 'Mensal (dia do mês)' },
  { value: 'yearly', label: 'Anual (dia e mês)' },
  { value: 'interval', label: 'A cada N dias' },
  { value: 'cycle', label: 'Ciclo de N dias (dias escolhidos)' },
  { value: 'when-free', label: 'Quando houver tempo livre' },
];

export const ACADEMIC_FILTER_OPTIONS: Array<Option<'any' | 'term' | 'holiday'>> = [
  { value: 'any', label: 'O ano todo' },
  { value: 'term', label: 'Só no período letivo' },
  { value: 'holiday', label: 'Só nas férias' },
];

export const SEASON_OPTIONS: Array<Option<'spring' | 'summer' | 'autumn' | 'winter'>> = [
  { value: 'spring', label: 'Primavera' },
  { value: 'summer', label: 'Verão' },
  { value: 'autumn', label: 'Outono' },
  { value: 'winter', label: 'Inverno' },
];

export const MONTH_OPTIONS: Array<Option<string>> = MONTH_LABEL.map((label, i) => ({ value: String(i + 1), label }));

export const WEEKDAY_OPTIONS: Array<Option<string>> = WEEKDAY_LABEL.map((label, i) => ({ value: String(i), label }));

export const TIMING_OPTIONS: Array<Option<'fixed' | 'flexible'>> = [
  { value: 'flexible', label: 'Flexível (dentro de uma janela)' },
  { value: 'fixed', label: 'Horário fixo' },
];

export const APPOINTMENT_CATEGORY_OPTIONS: Array<Option<Appointment['category']>> = entries(APPOINTMENT_CATEGORY_LABEL);
export const EXECUTION_OPTIONS: Array<Option<Appointment['execution']>> = [
  { value: 'auto', label: 'Acontece automaticamente' },
  { value: 'ask', label: 'Pedir confirmação antes' },
];
export const RELEVANCE_OPTIONS: Array<Option<(typeof RELEVANCE_IDS)[number]>> = RELEVANCE_IDS.map((value) => ({ value, label: RELEVANCE_LABEL[value] }));
export const EVENT_INTERRUPTION_OPTIONS: Array<Option<ScheduledEvent['interruption']>> = [
  { value: 'policy', label: 'Conforme a política do avanço' },
  { value: 'always', label: 'Sempre interromper' },
  { value: 'never', label: 'Nunca interromper' },
];
export const PROJECT_CATEGORY_OPTIONS: Array<Option<ProjectDefinition['category']>> = entries(PROJECT_CATEGORY_LABEL);
export const REPORT_DETAIL_OPTIONS: Array<Option<'summary' | 'detailed'>> = [
  { value: 'summary', label: 'Resumido (principais itens)' },
  { value: 'detailed', label: 'Detalhado (tudo, com a origem de cada ganho)' },
];

/** Ciclo de N dias (§32): limite e rótulos "Dia 1", "Dia 2"… (valor = posição 0-based). */
export const CYCLE_MAX_DAYS = RoutineRules.maxCycleDays;
export const cycleDayOptions = (length: number): Array<Option<string>> =>
  Array.from({ length: Math.max(0, Math.min(length, CYCLE_MAX_DAYS)) }, (_, i) => ({ value: String(i), label: `Dia ${i + 1}` }));
