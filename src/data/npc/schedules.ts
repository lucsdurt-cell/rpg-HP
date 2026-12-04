/**
 * Agendas-modelo dos NPCs (etapa 9, §34–§36). O dia do NPC tem três períodos (manhã, tarde, noite);
 * cada período tem uma parte FIXA (aula, trabalho, refeição) e horas LIVRES, preenchidas pela
 * decisão por utilidade. Sono e refeições básicas ficam implícitos (8 h e 1,5 h por dia).
 *
 * Os horários de aulas detalhados pertencem à etapa 10: aqui só a ocupação aproximada.
 */
import type { NpcPlace, ScheduleTemplateId } from '@/types/npc';

export const SLOT_IDS = ['morning', 'afternoon', 'evening'] as const;
export type SlotId = (typeof SLOT_IDS)[number];
export const SLOT_LABEL: Record<SlotId, string> = { morning: 'manhã', afternoon: 'tarde', evening: 'noite' };
/** Hora de início de cada período (para datar acontecimentos). */
export const SLOT_HOUR: Record<SlotId, number> = { morning: 9, afternoon: 14, evening: 19 };

export const DAY_KIND_IDS = ['school-weekday', 'school-weekend', 'holiday'] as const;
export type DayKind = (typeof DAY_KIND_IDS)[number];

export interface SlotPlan {
  /** Atividade fixa do período (id de `NPC_ACTIVITIES` ou `npc.class`), com horas. */
  fixed: { activity: string; hours: number } | null;
  /** Horas livres a decidir. */
  free: number;
  /** Onde a pessoa costuma estar neste período (para encontros). */
  where: 'school' | 'home' | 'work';
}

type DayPlan = Record<SlotId, SlotPlan>;
const plan = (m: SlotPlan, a: SlotPlan, e: SlotPlan): DayPlan => ({ morning: m, afternoon: a, evening: e });
const fx = (activity: string, hours: number, free: number, where: SlotPlan['where']): SlotPlan => ({ fixed: { activity, hours }, free, where });
const fr = (free: number, where: SlotPlan['where']): SlotPlan => ({ fixed: null, free, where });

export const SCHEDULE_TEMPLATES: Record<ScheduleTemplateId, Record<DayKind, DayPlan>> = {
  student: {
    'school-weekday': plan(fx('npc.class', 3, 0, 'school'), fx('npc.class', 2, 2, 'school'), fr(3, 'school')),
    'school-weekend': plan(fr(3, 'school'), fr(4, 'school'), fr(3, 'school')),
    holiday: plan(fr(3, 'home'), fr(4, 'home'), fx('npc.family-time', 2, 1, 'home')),
  },
  teacher: {
    'school-weekday': plan(fx('npc.teach-class', 3, 0, 'school'), fx('npc.teach-class', 2, 2, 'school'), fx('npc.grade-work', 2, 1, 'school')),
    'school-weekend': plan(fr(3, 'school'), fr(4, 'school'), fr(3, 'school')),
    holiday: plan(fr(3, 'home'), fr(4, 'home'), fr(3, 'home')),
  },
  headmaster: {
    'school-weekday': plan(fx('npc.meeting', 2, 1, 'school'), fx('npc.mentor', 1, 3, 'school'), fr(3, 'school')),
    'school-weekend': plan(fr(3, 'school'), fr(4, 'school'), fr(3, 'school')),
    holiday: plan(fr(3, 'school'), fr(4, 'school'), fr(3, 'school')),
  },
  'school-staff': {
    'school-weekday': plan(fx('npc.work-shift', 3, 0, 'school'), fx('npc.work-shift', 3, 1, 'school'), fr(3, 'school')),
    'school-weekend': plan(fx('npc.work-shift', 2, 1, 'school'), fr(4, 'school'), fr(3, 'school')),
    holiday: plan(fx('npc.work-shift', 2, 1, 'school'), fr(4, 'school'), fr(3, 'school')),
  },
  worker: {
    'school-weekday': plan(fx('npc.work-shift', 3, 0, 'work'), fx('npc.work-shift', 4, 0, 'work'), fx('npc.family-time', 2, 1, 'home')),
    'school-weekend': plan(fr(3, 'home'), fr(4, 'home'), fx('npc.family-time', 2, 1, 'home')),
    holiday: plan(fx('npc.work-shift', 3, 0, 'work'), fx('npc.work-shift', 4, 0, 'work'), fx('npc.family-time', 2, 1, 'home')),
  },
  shopkeeper: {
    'school-weekday': plan(fx('npc.work-shift', 3, 0, 'work'), fx('npc.work-shift', 4, 0, 'work'), fr(3, 'home')),
    'school-weekend': plan(fx('npc.work-shift', 3, 0, 'work'), fx('npc.work-shift', 3, 1, 'work'), fr(3, 'home')),
    holiday: plan(fx('npc.work-shift', 3, 0, 'work'), fx('npc.work-shift', 4, 0, 'work'), fr(3, 'home')),
  },
  'home-parent': {
    'school-weekday': plan(fx('npc.family-time', 2, 1, 'home'), fr(4, 'home'), fx('npc.family-time', 2, 1, 'home')),
    'school-weekend': plan(fr(3, 'home'), fr(4, 'home'), fx('npc.family-time', 2, 1, 'home')),
    holiday: plan(fx('npc.family-time', 2, 1, 'home'), fr(4, 'home'), fx('npc.family-time', 2, 1, 'home')),
  },
  'child-home': {
    'school-weekday': plan(fr(3, 'home'), fr(4, 'home'), fx('npc.family-time', 2, 1, 'home')),
    'school-weekend': plan(fr(3, 'home'), fr(4, 'home'), fx('npc.family-time', 2, 1, 'home')),
    holiday: plan(fr(3, 'home'), fr(4, 'home'), fx('npc.family-time', 2, 1, 'home')),
  },
  retired: {
    'school-weekday': plan(fr(3, 'home'), fr(4, 'home'), fr(3, 'home')),
    'school-weekend': plan(fr(3, 'home'), fr(4, 'home'), fr(3, 'home')),
    holiday: plan(fr(3, 'home'), fr(4, 'home'), fr(3, 'home')),
  },
};

/** Lugar típico de uma atividade fora de Hogwarts (o lugar da escola não existe em casa). */
export const HOME_PLACE: Partial<Record<NpcPlace, NpcPlace>> = {
  library: 'home', 'common-room': 'home', classroom: 'home', 'great-hall': 'home', dormitory: 'home', pitch: 'village', 'staff-room': 'home', office: 'home', grounds: 'village',
};
