/**
 * Modelos de rotina (etapa 4). Pontos de partida editáveis: aplicar um modelo cria rotinas
 * comuns (que o jogador pode alterar, pausar ou abandonar). Nenhum modelo garante resultado:
 * os ganhos vêm do motor de progressão conforme o que realmente acontece em cada dia.
 */
import type { RoutineSpec } from '@/engine/time/routines';

export interface RoutineTemplate {
  id: string;
  label: string;
  description: string;
  routines: RoutineSpec[];
}

const WEEKDAYS = [1, 2, 3, 4, 5];
const WEEKEND = [0, 6];

const classes = (start: number, minutes: number, name: string): RoutineSpec => ({
  name, category: 'class', activityId: 'class', recurrence: { pattern: { kind: 'weekdays', days: WEEKDAYS }, academic: 'term', seasons: [] },
  timing: { kind: 'fixed', start }, durationMinutes: minutes, intensity: 'moderate', priority: 'mandatory',
  training: { quality: 'good', guidance: 'teacher', resources: 'good', environment: 'normal', methodId: null, subject: null },
  locationIds: ['hogwarts'], policies: { conflict: 'skip', onConditionFail: 'block' },
});

const flex = (name: string, activityId: string, category: RoutineSpec['category'], preferred: number, minutes: number, extra: Partial<RoutineSpec> = {}): RoutineSpec => ({
  name, category, activityId, recurrence: { pattern: { kind: 'daily' }, academic: 'any', seasons: [] },
  timing: { kind: 'flexible', preferredStart: preferred, windowStart: Math.max(0, preferred - 180), windowEnd: Math.min(1440, preferred + 240), minUsefulMinutes: Math.min(minutes, 30), divisible: false },
  durationMinutes: minutes, intensity: 'moderate', priority: 'normal', ...extra,
});

export const ROUTINE_TEMPLATES: readonly RoutineTemplate[] = [
  {
    id: 'balanced-student', label: 'Estudante equilibrado',
    description: 'Aulas no período letivo, estudo diário moderado, prática de feitiços em dias alternados, voo no fim de semana e lazer.',
    routines: [
      classes(9 * 60, 180, 'Aulas da manhã'),
      classes(14 * 60, 120, 'Aulas da tarde'),
      flex('Estudo diário', 'theory-study', 'study', 16 * 60 + 30, 90, { recurrence: { pattern: { kind: 'weekdays', days: WEEKDAYS }, academic: 'any', seasons: [] }, policies: { conflict: 'reschedule', onConditionFail: 'substitute' }, substituteActivityId: 'review' }),
      flex('Prática de feitiços', 'spell-practice', 'magic', 18 * 60, 60, { recurrence: { pattern: { kind: 'weekdays', days: [1, 3, 5] }, academic: 'term', seasons: [] }, policies: { conflict: 'reschedule', onConditionFail: 'substitute' }, substituteActivityId: 'review' }),
      flex('Voo recreativo', 'flight-practice', 'physical', 10 * 60, 60, { recurrence: { pattern: { kind: 'weekdays', days: WEEKEND }, academic: 'term', seasons: [] }, intensity: 'light', priority: 'low', policies: { conflict: 'skip', onConditionFail: 'postpone' } }),
      flex('Leitura nas férias', 'theory-study', 'study', 10 * 60, 60, { recurrence: { pattern: { kind: 'weekdays', days: WEEKDAYS }, academic: 'holiday', seasons: [] }, intensity: 'light', priority: 'low' }),
      flex('Lazer', 'leisure-walk', 'leisure', 17 * 60, 45, { intensity: 'light', priority: 'optional' }),
    ],
  },
  {
    id: 'dedicated-student', label: 'Estudante dedicado',
    description: 'Mais horas de estudo orientado e revisão espaçada; descanso preservado.',
    routines: [
      classes(9 * 60, 180, 'Aulas da manhã'),
      classes(14 * 60, 120, 'Aulas da tarde'),
      flex('Estudo orientado', 'guided-study', 'study', 16 * 60 + 30, 120, { recurrence: { pattern: { kind: 'weekdays', days: WEEKDAYS }, academic: 'term', seasons: [] }, priority: 'high', policies: { conflict: 'reschedule', onConditionFail: 'substitute' }, substituteActivityId: 'theory-study' }),
      flex('Revisão espaçada', 'spaced-review', 'review', 20 * 60, 30, { priority: 'high' }),
      flex('Estudo nas férias', 'theory-study', 'study', 10 * 60, 120, { recurrence: { pattern: { kind: 'weekdays', days: WEEKDAYS }, academic: 'holiday', seasons: [] } }),
      flex('Leitura recreativa', 'leisure-reading', 'leisure', 15 * 60, 45, { recurrence: { pattern: { kind: 'weekdays', days: WEEKEND }, academic: 'any', seasons: [] }, intensity: 'light', priority: 'optional' }),
    ],
  },
  {
    id: 'duelist', label: 'Duelista',
    description: 'Treinos de duelo e precisão mágica com intensidade controlada; condicionamento físico.',
    routines: [
      flex('Treino de duelo', 'duel-practice', 'magic', 17 * 60, 60, { recurrence: { pattern: { kind: 'weekdays', days: [2, 4, 6] }, academic: 'any', seasons: [] }, intensity: 'intense', priority: 'high', reduceIntensityOnFatigue: true, restWhenExhausted: true, policies: { conflict: 'reschedule', onConditionFail: 'substitute' }, substituteActivityId: 'precision-drills' }),
      flex('Precisão mágica', 'precision-drills', 'magic', 17 * 60, 45, { recurrence: { pattern: { kind: 'weekdays', days: [1, 3, 5] }, academic: 'any', seasons: [] }, policies: { conflict: 'reschedule', onConditionFail: 'substitute' }, substituteActivityId: 'concentration' }),
      flex('Condicionamento físico', 'physical-training', 'physical', 7 * 60 + 30, 45, { recurrence: { pattern: { kind: 'weekdays', days: WEEKDAYS }, academic: 'any', seasons: [] } }),
      flex('Reflexão sobre os duelos', 'reflection', 'mental', 21 * 60, 20, { intensity: 'light', priority: 'low' }),
    ],
  },
  {
    id: 'researcher', label: 'Pesquisador',
    description: 'Pesquisa e resolução de problemas em blocos longos; revisões e descanso mental.',
    routines: [
      flex('Pesquisa', 'research', 'research', 9 * 60, 180, { recurrence: { pattern: { kind: 'weekdays', days: WEEKDAYS }, academic: 'any', seasons: [] }, priority: 'high', policies: { conflict: 'reschedule', onConditionFail: 'substitute' }, substituteActivityId: 'problem-solving' }),
      flex('Resolução de problemas', 'problem-solving', 'study', 15 * 60, 60, { recurrence: { pattern: { kind: 'weekdays', days: WEEKDAYS }, academic: 'any', seasons: [] } }),
      flex('Revisão', 'review', 'review', 20 * 60, 30),
      flex('Meditação', 'meditation', 'mental', 7 * 60 + 30, 20, { intensity: 'light' }),
    ],
  },
  {
    id: 'athlete', label: 'Atleta',
    description: 'Exercícios físicos e voo frequentes, com dias de recuperação ativa.',
    routines: [
      flex('Exercícios físicos', 'physical-training', 'physical', 7 * 60, 60, { recurrence: { pattern: { kind: 'weekdays', days: [1, 2, 4, 5] }, academic: 'any', seasons: [] }, intensity: 'intense', priority: 'high', reduceIntensityOnFatigue: true, restWhenExhausted: true }),
      flex('Prática de voo', 'flight-practice', 'physical', 16 * 60, 60, { recurrence: { pattern: { kind: 'weekdays', days: [2, 4, 6] }, academic: 'any', seasons: [] }, policies: { conflict: 'reschedule', onConditionFail: 'substitute' }, substituteActivityId: 'physical-training' }),
      flex('Recuperação ativa', 'leisure-walk', 'rest', 17 * 60, 45, { recurrence: { pattern: { kind: 'weekdays', days: [0, 3] }, academic: 'any', seasons: [] }, intensity: 'light' }),
    ],
  },
  {
    id: 'multidisciplinary', label: 'Multidisciplinar',
    description: 'Estudo, magia, mente e corpo distribuídos ao longo da semana, sem sobrecarga.',
    routines: [
      flex('Estudo teórico', 'theory-study', 'study', 9 * 60, 60, { recurrence: { pattern: { kind: 'weekdays', days: [1, 3, 5] }, academic: 'any', seasons: [] }, policies: { conflict: 'reschedule', onConditionFail: 'substitute' }, substituteActivityId: 'review' }),
      flex('Canalização mágica', 'channeling', 'magic', 10 * 60 + 30, 45, { recurrence: { pattern: { kind: 'weekdays', days: [2, 4] }, academic: 'any', seasons: [] } }),
      flex('Concentração', 'concentration', 'mental', 15 * 60, 30, { recurrence: { pattern: { kind: 'weekdays', days: [1, 2, 3, 4, 5] }, academic: 'any', seasons: [] } }),
      flex('Exercícios físicos', 'physical-training', 'physical', 7 * 60, 40, { recurrence: { pattern: { kind: 'weekdays', days: [1, 3, 5] }, academic: 'any', seasons: [] } }),
      flex('Conversa com amigos', 'conversation', 'social', 18 * 60, 45, { recurrence: { pattern: { kind: 'weekdays', days: WEEKEND }, academic: 'any', seasons: [] }, intensity: 'light', priority: 'low' }),
    ],
  },
  {
    id: 'quiet-life', label: 'Vida tranquila',
    description: 'Poucas obrigações: leitura, caminhadas, família e descanso.',
    routines: [
      flex('Leitura', 'leisure-reading', 'leisure', 10 * 60, 60, { intensity: 'light', priority: 'low' }),
      flex('Caminhada', 'leisure-walk', 'leisure', 16 * 60, 45, { intensity: 'light', priority: 'low' }),
      flex('Tempo com a família', 'family-time', 'family', 19 * 60 + 30, 90, { intensity: 'light', priority: 'normal', requirements: ['family'], policies: { conflict: 'skip', onConditionFail: 'postpone' } }),
    ],
  },
  { id: 'custom', label: 'Personalizado', description: 'Comece do zero e crie suas próprias rotinas.', routines: [] },
];

export const findTemplate = (id: string) => ROUTINE_TEMPLATES.find((t) => t.id === id);
