/**
 * Perfis de atividade explícitos para o simulador de calibração (§43). Não são destinos
 * obrigatórios nem rotinas do jogo (rotinas reais: etapa 4). Um "ano" do simulador tem
 * 52 semanas divididas em fases (ex.: 38 semanas letivas + 14 de férias); cada dia tem
 * sessões, horas livres (descanso acordado) e sono — nenhum dia é "perfeito" por padrão.
 */
import type { Guidance, Intensity, Quality, Resources } from '@/engine/mechanics/training';

export interface SessionTemplate {
  activityId: string;
  hours: number;
  intensity: Intensity;
  quality: Quality;
  guidance: Guidance;
  resources: Resources;
  /** Usa o método estruturado (prática deliberada). */
  method?: boolean;
  subject?: string;
}

export interface DayTemplate {
  sessions: SessionTemplate[];
  sleepHours: number;
  sleepQuality: Quality;
}

export interface PhaseTemplate {
  id: string;
  label: string;
  weeks: number;
  /** 7 dias (segunda a domingo). */
  days: DayTemplate[];
}

export interface ActivityProfile {
  id: string;
  label: string;
  description: string;
  /** Ciclos por faixa de anos simulados (fromYear inclusivo). Cada ciclo soma 52 semanas. */
  stages: Array<{ fromYear: number; phases: PhaseTemplate[] }>;
}

const s = (activityId: string, hours: number, o: Partial<SessionTemplate> = {}): SessionTemplate => ({
  activityId, hours, intensity: 'moderate', quality: 'adequate', guidance: 'none', resources: 'basic', ...o,
});
const day = (sessions: SessionTemplate[], sleepHours = 8, sleepQuality: Quality = 'adequate'): DayTemplate => ({ sessions, sleepHours, sleepQuality });
const week = (weekday: DayTemplate, saturday: DayTemplate, sunday: DayTemplate): DayTemplate[] => [weekday, weekday, weekday, weekday, weekday, saturday, sunday];
const REST_DAY = day([], 9);

const good = { quality: 'good', resources: 'good' } as const;
const teacher = { guidance: 'teacher' } as const;

// Estudante comum -------------------------------------------------------------------------------
const commonSchool: PhaseTemplate = {
  id: 'school', label: 'Ano letivo', weeks: 38,
  // Aulas coletivas: atenção parcial e pouca orientação individual; dever de casa curto.
  days: week(
    day([s('guided-study', 3, { intensity: 'light', guidance: 'peer' }), s('spell-practice', 0.75, { intensity: 'light', guidance: 'peer' }),
      s('theory-reading', 0.5, { intensity: 'light' }), s('social-practice', 1.5, { intensity: 'light' })]),
    day([s('social-practice', 2, { intensity: 'light' }), s('physical-training', 1, { intensity: 'light' })]),
    REST_DAY,
  ),
};
const commonHoliday: PhaseTemplate = {
  id: 'holiday', label: 'Férias', weeks: 14,
  days: week(day([s('social-practice', 1.5, { intensity: 'light' }), s('physical-training', 0.5, { intensity: 'light' })]), REST_DAY, REST_DAY),
};
const commonAdult: PhaseTemplate = {
  id: 'adult', label: 'Vida adulta comum', weeks: 52,
  // Trabalho e rotina desenvolvem pouco: resolução de problemas e convívio leves.
  days: week(
    day([s('problem-solving', 0.75, { intensity: 'light' }), s('social-practice', 1, { intensity: 'light' }), s('spell-practice', 0.25, { intensity: 'light' })]),
    day([s('physical-training', 0.5, { intensity: 'light' })]),
    REST_DAY,
  ),
};

// Estudante dedicado ------------------------------------------------------------------------------
const dedicatedSchool: PhaseTemplate = {
  id: 'school', label: 'Ano letivo', weeks: 38,
  days: week(
    day([s('guided-study', 4, { ...teacher, quality: 'good' }), s('spell-practice', 1.5, { ...teacher, quality: 'good' }), s('theory-reading', 1.5, good),
      s('channeling', 0.75), s('physical-training', 0.75), s('social-practice', 1, { intensity: 'light' })]),
    day([s('flight-practice', 1.5), s('research', 1.5), s('meditation', 1), s('social-practice', 1.5, { intensity: 'light' })]),
    day([s('theory-reading', 1.5), s('reflection', 0.5)], 9),
  ),
};
const dedicatedHoliday: PhaseTemplate = {
  id: 'holiday', label: 'Férias', weeks: 14,
  days: week(day([s('theory-reading', 1.5), s('physical-training', 1), s('meditation', 0.75), s('social-practice', 1.5, { intensity: 'light' })]), REST_DAY, REST_DAY),
};
const dedicatedAdult: PhaseTemplate = {
  id: 'adult', label: 'Profissional dedicado', weeks: 52,
  days: week(
    day([s('research', 2.5, good), s('spell-practice', 1.25, good), s('physical-training', 0.75), s('social-practice', 1, { intensity: 'light' }), s('reflection', 0.5)]),
    day([s('channeling', 1), s('flight-practice', 1), s('meditation', 1)]),
    REST_DAY,
  ),
};

// Excepcional multidisciplinar (trajetória de referência §44) -------------------------------------
const excSchoolDay = day(
  [s('guided-study', 4, { ...teacher, ...good }), s('spell-practice', 2, { ...teacher, ...good, method: true }), s('channeling', 1, { ...good, method: true }),
    s('theory-reading', 1.5, { ...good, method: true }), s('physical-training', 1, good), s('concentration', 0.75, good), s('social-practice', 1, { intensity: 'light' })],
  8, 'good',
);
/** Primeiros anos: rotina ainda em formação (menos horas extras). */
const exceptionalSchoolEarly: PhaseTemplate = {
  id: 'school', label: 'Ano letivo (primeiros anos)', weeks: 38,
  days: week(
    day([s('guided-study', 4, { ...teacher, ...good }), s('spell-practice', 1.25, { ...teacher, ...good, method: true }), s('channeling', 0.5, good),
      s('theory-reading', 1, good), s('physical-training', 0.75, good), s('social-practice', 1.5, { intensity: 'light' })], 8.5, 'good'),
    day([s('flight-practice', 1.5, good), s('research', 1, good), s('meditation', 0.5, good), s('social-practice', 2, { intensity: 'light' })], 9, 'good'),
    day([s('theory-reading', 1, good), s('reflection', 0.5, good)], 9, 'good'),
  ),
};
const exceptionalHolidayEarly: PhaseTemplate = {
  id: 'holiday', label: 'Férias', weeks: 14,
  days: week(day([s('theory-reading', 1, good), s('physical-training', 0.75, good), s('social-practice', 2, { intensity: 'light' })], 9, 'good'), REST_DAY, REST_DAY),
};
const exceptionalSchool: PhaseTemplate = {
  id: 'school', label: 'Ano letivo intensivo', weeks: 38,
  days: week(
    excSchoolDay,
    day([s('flight-practice', 1.5, good), s('duel-practice', 1.5, { ...teacher, ...good, method: true }), s('research', 2, good), s('meditation', 1, good),
      s('precision-drills', 1, { ...good, method: true }), s('social-practice', 1.5, { intensity: 'light' })], 8, 'good'),
    day([s('problem-solving', 1.5, good), s('reflection', 1, good), s('teaching-practice', 1, good), s('theory-reading', 1, good)], 9, 'good'),
  ),
};
const exceptionalHoliday: PhaseTemplate = {
  id: 'holiday', label: 'Férias com estudo próprio', weeks: 14,
  days: week(
    day([s('theory-reading', 2, { ...good, method: true }), s('physical-training', 1.25, good), s('meditation', 1, good), s('research', 1.5, good),
      s('reflection', 0.75, good), s('social-practice', 1.5, { intensity: 'light' })], 8, 'good'),
    day([s('flight-practice', 1.5, good), s('social-practice', 2, { intensity: 'light' })], 9, 'good'),
    REST_DAY,
  ),
};
const exceptionalAdult: PhaseTemplate = {
  id: 'adult', label: 'Carreira multidisciplinar', weeks: 52,
  days: week(
    day([s('research', 3, { ...good, guidance: 'peer' }), s('spell-practice', 1.5, { ...good, method: true }), s('channeling', 1, { ...good, method: true }),
      s('physical-training', 1, good), s('teaching-practice', 1, good), s('precision-drills', 0.75, { ...good, method: true }), s('reflection', 0.5, good)], 8, 'good'),
    day([s('duel-practice', 1.5, { ...good, guidance: 'peer', method: true }), s('flight-practice', 1, good), s('meditation', 1, good), s('social-practice', 2, { intensity: 'light' })], 8, 'good'),
    day([s('theory-reading', 1.5, good), s('concentration', 0.75, good)], 9, 'good'),
  ),
};

// Especialistas --------------------------------------------------------------------------------
const researcherAdult: PhaseTemplate = {
  id: 'adult', label: 'Pesquisador', weeks: 52,
  days: week(
    day([s('research', 4, { ...good, method: true }), s('problem-solving', 1.5, good), s('theory-reading', 1.5, good), s('reflection', 0.5, good)], 8, 'good'),
    day([s('research', 2, good), s('meditation', 1)], 8, 'good'),
    REST_DAY,
  ),
};
const duelistAdult: PhaseTemplate = {
  id: 'adult', label: 'Duelista', weeks: 52,
  days: week(
    day([s('duel-practice', 2, { ...good, guidance: 'master', method: true }), s('spell-practice', 1.5, { ...good, method: true }), s('physical-training', 1.5, good),
      s('precision-drills', 1, { ...good, method: true }), s('concentration', 0.75, good)], 8, 'good'),
    day([s('flight-practice', 1.5, good), s('channeling', 1, good), s('meditation', 1, good)], 8, 'good'),
    REST_DAY,
  ),
};
const casualAdult: PhaseTemplate = {
  id: 'adult', label: 'Casual', weeks: 52,
  days: week(day([s('social-practice', 1.5, { intensity: 'light' }), s('theory-reading', 0.5, { intensity: 'light' })]), day([s('physical-training', 0.75, { intensity: 'light' })]), REST_DAY),
};
const insufficient: PhaseTemplate = {
  id: 'adult', label: 'Treino insuficiente', weeks: 52,
  days: week(day([s('theory-reading', 0.5, { intensity: 'light' })]), REST_DAY, REST_DAY),
};
/** Mesmas atividades do excesso de treino, em dose sustentável (comparação §33). */
const sustainable: PhaseTemplate = {
  id: 'adult', label: 'Treino intenso sustentável', weeks: 52,
  days: week(
    day([s('spell-practice', 2, good), s('physical-training', 1.5, good), s('theory-reading', 2, good), s('channeling', 1, good), s('meditation', 1, good)], 8, 'good'),
    day([s('physical-training', 1.5, good), s('duel-practice', 1.5, { ...good, guidance: 'peer' })], 8, 'good'),
    day([s('spell-practice', 1.5, good)], 9, 'good'),
  ),
};
const overtraining: PhaseTemplate = {
  id: 'adult', label: 'Excesso de treino', weeks: 52,
  days: week(
    day([s('spell-practice', 4, { intensity: 'extreme', ...good }), s('physical-training', 4, { intensity: 'extreme', ...good }), s('theory-reading', 4, { intensity: 'intense', ...good }),
      s('channeling', 3, { intensity: 'extreme', ...good })], 5, 'poor'),
    day([s('physical-training', 4, { intensity: 'extreme' }), s('duel-practice', 4, { intensity: 'extreme', guidance: 'peer' })], 5, 'poor'),
    day([s('spell-practice', 4, { intensity: 'extreme' })], 5, 'poor'),
  ),
};

export const ACTIVITY_PROFILES: readonly ActivityProfile[] = [
  { id: 'common', label: 'Comum', description: 'Escola regular (7 anos) e vida adulta comum.', stages: [{ fromYear: 0, phases: [commonSchool, commonHoliday] }, { fromYear: 7, phases: [commonAdult] }] },
  { id: 'dedicated', label: 'Dedicado', description: 'Estudante aplicado e profissional dedicado.', stages: [{ fromYear: 0, phases: [dedicatedSchool, dedicatedHoliday] }, { fromYear: 7, phases: [dedicatedAdult] }] },
  {
    id: 'exceptional', label: 'Excepcional multidisciplinar', description: 'Dedicação, recursos, métodos e orientação acima do comum (referência de campanha extraordinária).',
    stages: [
      { fromYear: 0, phases: [exceptionalSchoolEarly, exceptionalHolidayEarly] },
      { fromYear: 2, phases: [exceptionalSchool, exceptionalHoliday] },
      { fromYear: 7, phases: [exceptionalAdult] },
    ],
  },
  { id: 'researcher', label: 'Pesquisador', description: 'Escola dedicada e carreira de pesquisa (especialista).', stages: [{ fromYear: 0, phases: [dedicatedSchool, dedicatedHoliday] }, { fromYear: 7, phases: [researcherAdult] }] },
  { id: 'duelist', label: 'Duelista', description: 'Escola dedicada e carreira de duelos (especialista).', stages: [{ fromYear: 0, phases: [dedicatedSchool, dedicatedHoliday] }, { fromYear: 7, phases: [duelistAdult] }] },
  { id: 'casual', label: 'Casual', description: 'Desenvolvimento por atividades cotidianas.', stages: [{ fromYear: 0, phases: [casualAdult] }] },
  { id: 'insufficient', label: 'Treino insuficiente', description: 'Meia hora de leitura em dias úteis.', stages: [{ fromYear: 0, phases: [insufficient] }] },
  { id: 'sustainable', label: 'Intenso sustentável', description: 'Mesmas atividades do excesso de treino, ~8 h/dia e sono adequado.', stages: [{ fromYear: 0, phases: [sustainable] }] },
  { id: 'overtraining', label: 'Excesso de treino', description: '15 horas diárias em intensidade extrema e pouco sono.', stages: [{ fromYear: 0, phases: [overtraining] }] },
];

export const findProfile = (id: string) => ACTIVITY_PROFILES.find((p) => p.id === id);
