/**
 * Rótulos e descrições do sistema temporal (etapa 4) em português. Somente apresentação:
 * nenhuma regra é decidida aqui. Identificadores estáveis → textos exibidos.
 */
import type { Relevance } from '@/data/rules/timeRules';
import { MINUTES } from '@/data/rules/timeRules';
import { findTimeActivity } from '@/data/time/activityCatalog';
import type {
  AdvanceTarget,
  Appointment,
  AppointmentStatus,
  AutomationSettings,
  Bucket,
  ProjectDefinition,
  ProjectStatus,
  RecurrenceRule,
  RoutineDefinition,
  RoutineStatus,
  ScheduledEvent,
  StopCategory,
  TimeAdvanceInterruption,
  TimelineEntry,
  Timing,
  Priority,
  UnplacedItem,
} from '@/services/validation/timeSchemas';
import type { Certainty } from '../academic';
import { formatTime, MONTH_LABEL, WEEKDAY_LABEL, WEEKDAY_SHORT } from '../calendar';
import { formatDurationMinutes, UNIT_LABEL } from '../duration';

export const PRIORITY_LABEL: Record<Priority, string> = {
  mandatory: 'Obrigatória', 'very-high': 'Muito alta', high: 'Alta', normal: 'Normal', low: 'Baixa', optional: 'Opcional',
};

export const INTENSITY_LABEL: Record<RoutineDefinition['intensity'], string> = { light: 'Leve', moderate: 'Moderada', intense: 'Intensa', extreme: 'Extrema' };

export const ROUTINE_STATUS_LABEL: Record<RoutineStatus, string> = {
  active: 'Ativa', paused: 'Pausada', blocked: 'Bloqueada', suspended: 'Suspensa', completed: 'Concluída', abandoned: 'Abandonada',
};

export const ROUTINE_STATUS_HINT: Record<RoutineStatus, string> = {
  active: 'Executada automaticamente conforme a recorrência.',
  paused: 'Não acontece até você retomá-la.',
  blocked: 'Uma condição não foi atendida; volta sozinha quando a condição for satisfeita.',
  suspended: 'Interrompida temporariamente (ex.: ferimento grave).',
  completed: 'Objetivo ou período encerrado; pode ser retomada.',
  abandoned: 'Encerrada definitivamente: nunca é retomada automaticamente. Reativar cria uma nova rotina vinculada.',
};

export const ROUTINE_CATEGORY_LABEL: Record<RoutineDefinition['category'], string> = {
  study: 'Estudo', training: 'Treino', physical: 'Físico', magic: 'Magia', mental: 'Mente', research: 'Pesquisa', review: 'Revisão', rest: 'Descanso',
  sleep: 'Sono', meal: 'Refeição', hygiene: 'Higiene', social: 'Social', leisure: 'Lazer', class: 'Aulas', work: 'Trabalho', family: 'Família',
  project: 'Projeto', other: 'Outros',
};

export const CONFLICT_LABEL: Record<RoutineDefinition['policies']['conflict'], string> = {
  reschedule: 'Reagendar no mesmo dia', shorten: 'Encurtar', skip: 'Pular a ocorrência', ask: 'Perguntar ao jogador',
};

export const CONDITION_FAIL_LABEL: Record<RoutineDefinition['policies']['onConditionFail'], string> = {
  postpone: 'Adiar', reduce: 'Reduzir intensidade', substitute: 'Substituir por outra atividade', block: 'Bloquear até a condição voltar',
  suspend: 'Suspender', ask: 'Perguntar ao jogador',
};

export const OBJECTIVE_KIND_LABEL: Record<RoutineDefinition['objectives'][number]['kind'], string> = {
  attribute: 'Atributo', hours: 'Horas dedicadas', knowledge: 'Conhecimento', 'project-stage': 'Etapas de projeto',
};

export const ON_REACHED_LABEL: Record<RoutineDefinition['objectives'][number]['onReached'], string> = {
  continue: 'Continuar', reduce: 'Reduzir intensidade', end: 'Encerrar a rotina', ask: 'Perguntar (interrompe o avanço)',
};

export const APPOINTMENT_STATUS_LABEL: Record<AppointmentStatus, string> = {
  planned: 'Planejado', confirmed: 'Confirmado', 'in-progress': 'Em andamento', done: 'Realizado', cancelled: 'Cancelado', postponed: 'Adiado',
  missed: 'Perdido', blocked: 'Bloqueado',
};

export const APPOINTMENT_CATEGORY_LABEL: Record<Appointment['category'], string> = {
  class: 'Aula', exam: 'Avaliação', meeting: 'Encontro', competition: 'Competição', appointment: 'Consulta', event: 'Evento', study: 'Estudo',
  training: 'Treino', social: 'Social', travel: 'Viagem', personal: 'Pessoal', other: 'Outro',
};

export const APPOINTMENT_ORIGIN_LABEL: Record<Appointment['origin'], string> = {
  player: 'Jogador', engine: 'Motor do jogo', academic: 'Calendário acadêmico', demo: 'Teste', ai: 'Proposta do mestre (aguarda confirmação)',
};

export const PROJECT_STATUS_LABEL: Record<ProjectStatus, string> = {
  planned: 'Planejado', active: 'Ativo', paused: 'Pausado', blocked: 'Bloqueado', completed: 'Concluído', failed: 'Fracassado', abandoned: 'Abandonado',
};

export const PROJECT_CATEGORY_LABEL: Record<ProjectDefinition['category'], string> = {
  'magical-research': 'Pesquisa mágica', 'spell-creation': 'Criação de feitiços', alchemy: 'Alquimia', invention: 'Invenção',
  'broom-development': 'Desenvolvimento de vassouras', 'academic-study': 'Estudo acadêmico', training: 'Treinamento', business: 'Negócio',
  construction: 'Construção', expedition: 'Expedição', other: 'Outro',
};

export const POLICY_LABEL: Record<AutomationSettings['defaultPolicy'], string> = {
  detailed: 'Detalhado', balanced: 'Equilibrado', accelerated: 'Acelerado', custom: 'Personalizado',
};

export const POLICY_DESCRIPTION: Record<AutomationSettings['defaultPolicy'], string> = {
  detailed: 'Para em tudo que for relevante (aniversários, início das aulas, objetivos). Relatório agrupado por dia.',
  balanced: 'Para em acontecimentos importantes e objetivos. Relatório agrupado por semana.',
  accelerated: 'Só para em acontecimentos críticos. Relatório agrupado por mês.',
  custom: 'Você escolhe as categorias que interrompem. Críticos sempre interrompem. Relatório agrupado por semana.',
};

export const POLICY_SAME_MECHANICS = 'Todas as políticas usam exatamente a mesma mecânica: só mudam as paradas e o agrupamento padrão do relatório.';

export const STOP_CATEGORY_LABEL: Record<StopCategory, string> = {
  events: 'Acontecimentos', risk: 'Riscos (saúde, energia, sono)', projects: 'Projetos (etapas e bloqueios)', rank: 'Mudança de rank',
  birthdays: 'Aniversários', appointments: 'Compromissos', goals: 'Objetivos alcançados',
};

export const INTERRUPTION_CATEGORY_LABEL: Record<TimeAdvanceInterruption['category'], string> = {
  ...STOP_CATEGORY_LABEL, critical: 'Acontecimento crítico', cancelled: 'Cancelado pelo jogador', 'browser-closed': 'Navegador fechado', error: 'Erro',
};

export const RELEVANCE_LABEL: Record<Relevance, string> = {
  routine: 'Rotina', informative: 'Informativo', relevant: 'Relevante', important: 'Importante', critical: 'Crítico',
};

export const BUCKET_LABEL: Record<Bucket, string> = {
  study: 'Estudo', training: 'Treino', research: 'Pesquisa', rest: 'Descanso', sleep: 'Sono', meals: 'Refeições', social: 'Social',
  class: 'Aulas', travel: 'Deslocamentos', hygiene: 'Higiene', work: 'Trabalho', free: 'Tempo livre', other: 'Outros',
};

export const TIMELINE_CATEGORY_LABEL: Record<TimelineEntry['category'], string> = {
  development: 'Desenvolvimento', study: 'Estudo', training: 'Treino', projects: 'Projetos', appointments: 'Compromissos', 'routine-change': 'Rotinas',
  rank: 'Rank', birthday: 'Aniversário', event: 'Acontecimento', advance: 'Avanço do tempo', discovery: 'Descoberta', narrative: 'Narrativa',
};

export const EVENT_KIND_LABEL: Record<ScheduledEvent['kind'], string> = {
  birthday: 'Aniversário', 'term-start': 'Início do ano letivo', exam: 'Exames', meeting: 'Encontro', deadline: 'Prazo', 'project-end': 'Fim de projeto',
  'effect-expiration': 'Fim de efeito', personal: 'Pessoal', historical: 'Histórico', test: 'Teste',
};

export const ADVANCE_STATUS_LABEL = { running: 'Em andamento', interrupted: 'Interrompido', completed: 'Concluído', cancelled: 'Cancelado' } as const;

export const ACADEMIC_PHASE_LABEL = { term: 'Período letivo', holiday: 'Férias', exams: 'Exames' } as const;

export const ACADEMIC_KIND_LABEL = { term: 'Aulas', holiday: 'Férias', exams: 'Exames', event: 'Data marcante' } as const;

export const CERTAINTY_SHORT: Record<Certainty, string> = { canon: 'Canônica', estimated: 'Estimada', design: 'Regra do jogo' };

export const NUTRITION_LABEL = { fed: 'Bem alimentado', underfed: 'Subalimentado', starving: 'Faminto' } as const;

export const UNPLACED_OUTCOME_LABEL: Record<UnplacedItem['outcome'], string> = {
  missed: 'Perdida', blocked: 'Bloqueada', rescheduled: 'Reagendada', ask: 'Aguarda decisão', 'not-today': 'Não ocorre hoje',
};

export const SEGMENT_KIND_LABEL = { routine: 'Rotina', appointment: 'Compromisso', need: 'Necessidade', travel: 'Deslocamento', free: 'Tempo livre', automation: 'Automação' } as const;

export const AUTOMATION_LABEL: Record<Exclude<keyof AutomationSettings, 'stopOn' | 'defaultPolicy'>, { label: string; description: string }> = {
  runRoutines: {
    label: 'Executar rotinas automaticamente',
    description: 'Rotinas ativas acontecem sozinhas, conforme a recorrência. Desligado: só necessidades básicas e compromissos; as rotinas aparecem como “não ocorre hoje” e não contam como perdidas.',
  },
  rescheduleFlexible: {
    label: 'Reagendar atividades flexíveis',
    description: 'Em conflito, rotinas e compromissos flexíveis vão para a lacuna mais próxima da janela, e rotinas com política “reagendar” mudam de horário ou são adiadas. Desligado: nada muda de lugar (pode encurtar no próprio horário); sem espaço, a ocorrência é perdida. Necessidades básicas sempre se ajustam.',
  },
  prioritizeRest: {
    label: 'Priorizar descanso',
    description: 'Com dívida de sono, deita mais cedo (até +2 h por noite). Com fadiga a partir de 85, o treino das rotinas que permitem vira descanso.',
  },
  adjustIntensity: { label: 'Ajustar intensidade', description: 'Com fadiga a partir de 60, o treino das rotinas que permitem desce um nível de intensidade.' },
  consolidate: {
    label: 'Consolidar conhecimentos (revisão automática)',
    description: 'Com esforço ainda não consolidado, a primeira lacuna livre de 30 min entre 8h e 21h vira uma revisão (uma por dia; nunca desloca nada). Sono e descanso consolidam sempre.',
  },
  attendClassesAutomatically: {
    label: 'Ir às aulas automaticamente',
    description: 'Rotinas e compromissos de aula acontecem sozinhos. Desligado: compromissos de aula param o avanço pedindo confirmação, e rotinas de aula não confirmadas contam como perdidas.',
  },
};

export const activityLabel = (id: string): string => findTimeActivity(id)?.label ?? id;

/** "1 hora", "3 meses", "100 anos". */
export const durationText = (amount: number, unit: keyof typeof UNIT_LABEL): string => `${amount.toLocaleString('pt-BR')} ${UNIT_LABEL[unit][amount === 1 ? 0 : 1]}`;

export const minutesText = (min: number): string => (min <= 0 ? '0 min' : formatDurationMinutes(min));

/** Horas com uma casa decimal (para totais). */
export const hoursText = (min: number): string => `${(Math.round((min / 60) * 10) / 10).toLocaleString('pt-BR')} h`;

export const minuteOfDayText = (m: number): string => formatTime(m % MINUTES.day);

const joinList = (xs: readonly string[]): string => (xs.length <= 1 ? xs.join('') : `${xs.slice(0, -1).join(', ')} e ${xs[xs.length - 1]}`);

export function describeRecurrence(r: RecurrenceRule): string {
  const p = r.pattern;
  let base: string;
  switch (p.kind) {
    case 'daily':
      base = 'Todos os dias';
      break;
    case 'weekdays': {
      const set = [...new Set(p.days)].sort((a, b) => a - b);
      if (set.join() === '1,2,3,4,5') base = 'Dias úteis';
      else if (set.join() === '0,6') base = 'Fins de semana';
      else if (set.length === 7) base = 'Todos os dias';
      else base = joinList(set.map((d) => WEEKDAY_SHORT[d] ?? String(d)));
      break;
    }
    case 'weekly':
      base = `${p.interval === 1 ? 'Toda' : p.interval === 2 ? 'A cada duas semanas,' : `A cada ${p.interval} semanas,`} ${WEEKDAY_LABEL[p.weekday] ?? ''}`.trim();
      break;
    case 'monthly':
      base = `Todo dia ${p.dayOfMonth} do mês (ou o último dia válido)`;
      break;
    case 'yearly':
      base = `Todo ano em ${p.day} de ${MONTH_LABEL[p.month - 1] ?? ''}`;
      break;
    case 'interval':
      base = p.everyDays === 1 ? 'Todos os dias' : `A cada ${p.everyDays} dias`;
      break;
    case 'when-free':
      base = 'Quando houver tempo livre';
      break;
    case 'cycle': {
      const days = [...new Set(p.days)].sort((a, b) => a - b).map((d) => String(d + 1));
      base = `Ciclo de ${p.length} dias: ${days.length === 1 ? 'dia' : 'dias'} ${joinList(days)} do ciclo`;
      break;
    }
  }
  const extra: string[] = [];
  if (r.academic === 'term') extra.push('só no período letivo');
  if (r.academic === 'holiday') extra.push('só nas férias');
  if (r.seasons.length > 0 && r.seasons.length < 4) {
    const names = { spring: 'primavera', summer: 'verão', autumn: 'outono', winter: 'inverno' } as const;
    extra.push(`estações: ${joinList(r.seasons.map((s) => names[s]))}`);
  }
  return extra.length ? `${base} (${extra.join('; ')})` : base;
}

export function describeTiming(t: Timing, durationMinutes: number): string {
  if (t.kind === 'fixed') return `${minuteOfDayText(t.start)}–${minuteOfDayText(t.start + durationMinutes)} (horário fixo)`;
  const window = `janela ${minuteOfDayText(t.windowStart)}–${t.windowEnd >= MINUTES.day ? '24:00' : minuteOfDayText(t.windowEnd)}`;
  return `Flexível, de preferência às ${minuteOfDayText(t.preferredStart)} (${window}; mínimo útil ${minutesText(t.minUsefulMinutes)}${t.divisible ? '; pode ser dividida' : ''})`;
}

/** Descrição do destino de um avanço (antes de resolvê-lo). */
export function describeTarget(t: AdvanceTarget): string {
  switch (t.kind) {
    case 'duration':
      return durationText(t.amount, t.unit);
    case 'until':
      return 'Até a data escolhida';
    case 'next-period':
      return 'Até o próximo período do dia';
    case 'tomorrow':
      return 'Até amanhã ao despertar';
    case 'next-event':
      return 'Até o próximo acontecimento conhecido';
    case 'next-activity':
      return 'Até a próxima atividade programada';
    case 'next-appointment':
      return 'Até o próximo compromisso';
    case 'next-goal':
      return `Até o próximo objetivo (no máximo ${durationText(t.maxYears, 'year')})`;
    case 'next-important':
      return 'Até o próximo acontecimento importante (no máximo 10 anos)';
  }
}
