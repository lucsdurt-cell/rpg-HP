/**
 * Visão LEVE do relógio do mundo (etapa 4): data, hora, período, estação, idade, fase
 * acadêmica, local, ocupação, sono e alimentação. Também alimenta a barra superior e o painel
 * lateral. Não importa o planejador nem o motor de avanço (fica no pacote inicial).
 */
import { NeedsRules } from '@/data/rules/timeRules';
import { findLocation } from '@/data/time/locations';
import type { GameDate } from '@/types/domain';
import type { ContextListItem } from '@/types/view';
import type { TimeState } from '@/services/validation/timeSchemas';
import { detailedAge, formatAge, nextBirthday } from '../age';
import { dateOf, dayIndexOf, diffDays, formatDate, formatMinute, formatShortDate, formatTime, formatWeekday, type WorldDate } from '../calendar';
import { dayContext, sleepNeedHours, type TimeCharacter } from '../context';
import { busyWith, continueBlockReason, profileOf } from '../current';
import { periodAt } from '../dayPeriods';
import { displayTitle, isVisibleToPlayer, queueBetween } from '../events';
import { seasonInfo } from '../seasons';
import {
  ACADEMIC_PHASE_LABEL,
  APPOINTMENT_STATUS_LABEL,
  EVENT_KIND_LABEL,
  INTERRUPTION_CATEGORY_LABEL,
  minutesText,
  NUTRITION_LABEL,
  PROJECT_STATUS_LABEL,
  ROUTINE_STATUS_LABEL,
  describeRecurrence,
  hoursText,
} from './labels';

/** Dados mínimos para apresentar o tempo (sem mecânica). */
export interface TimeViewSource {
  time: TimeState;
  tc: TimeCharacter;
}

export type SleepDebtLevel = 'none' | 'mild' | 'serious' | 'severe';

export interface ClockView {
  now: number;
  date: WorldDate;
  dateLabel: string;
  shortDate: string;
  timeLabel: string;
  period: string;
  weekday: string;
  season: string;
  seasonNote: string | null;
  region: string;
  age: string | null;
  ageYears: number | null;
  birthday: string | null;
  birthdayToday: boolean;
  academic: string | null;
  location: string;
  travelling: string | null;
  busy: string | null;
  sleepNeed: string;
  sleepDebt: string;
  sleepDebtLevel: SleepDebtLevel;
  nutrition: string;
  missedMeals: number;
  campaignDay: string;
}

/** "hoje", "amanhã", "em 3 dias", "em 2 meses", "em 4 anos" (contagem exata pelo calendário). */
export function relativeText(now: number, at: number): string {
  const a = dateOf(now);
  const b = dateOf(at);
  const days = diffDays(a, b);
  if (days < 0) return days === -1 ? 'ontem' : `há ${-days} dias`;
  if (days === 0) return 'hoje';
  if (days === 1) return 'amanhã';
  if (days < 60) return `em ${days} dias`;
  const months = (b.year - a.year) * 12 + (b.month - a.month) - (b.day < a.day ? 1 : 0);
  if (months < 24) return `em ${months} meses`;
  const years = Math.floor(months / 12);
  return `em ${years} anos`;
}

export const locationLabel = (id: string | null | undefined): string => findLocation(id)?.label ?? (id ? id : '—');

export function sleepDebtLevel(minutes: number): SleepDebtLevel {
  const h = minutes / 60;
  const r = NeedsRules.sleepDebt;
  if (h >= r.severe) return 'severe';
  if (h >= r.serious) return 'serious';
  if (h >= r.mild) return 'mild';
  return 'none';
}

const DEBT_LABEL: Record<SleepDebtLevel, string> = { none: 'sem efeitos', mild: 'leve', serious: 'séria', severe: 'grave' };

export function clockView(src: TimeViewSource): ClockView {
  const t = src.time;
  const now = t.clock.now;
  const date = dateOf(now);
  const profile = profileOf(t, src.tc.id);
  const ctx = dayContext(t, profile, src.tc, dayIndexOf(now));
  const season = seasonInfo(date, findLocation(ctx.locationId)?.regionId ?? src.tc.regionId);
  const birth = src.tc.birthDate;
  const born = !!birth && diffDays(birth, date) >= 0;
  const bday = birth && born ? nextBirthday(birth, date) : null;
  const need = sleepNeedHours(profile, ctx.age);
  const debtLevel = sleepDebtLevel(profile.sleepDebtMinutes);
  const academic = ctx.academic && ctx.schoolYear !== null
    ? `${profile.schoolId === 'hogwarts' ? 'Hogwarts' : 'Escola'} — ${ctx.schoolYear}º ano · ${ACADEMIC_PHASE_LABEL[ctx.academic]}${ctx.academicLabel ? ` (${ctx.academicLabel})` : ''}`
    : null;
  return {
    now,
    date,
    dateLabel: `${formatWeekday(now)}, ${formatDate(date)}`,
    shortDate: formatShortDate(date),
    timeLabel: formatTime(now),
    period: periodAt(now).label,
    weekday: formatWeekday(now),
    season: `${season.label} (hemisfério ${season.region.hemisphere === 'north' ? 'norte' : 'sul'})`,
    seasonNote: season.note,
    region: season.region.label,
    age: birth && born ? formatAge(detailedAge(birth, date)) : null,
    ageYears: ctx.age,
    birthday: bday ? (bday.isToday ? `Hoje: ${bday.turning} anos` : `${formatDate(bday.next)} (${bday.turning} anos, faltam ${bday.daysUntil} dias)`) : null,
    birthdayToday: !!bday?.isToday,
    academic,
    location: locationLabel(ctx.locationId),
    travelling: ctx.locationId !== ctx.previousLocationId ? `Dia de viagem: ${locationLabel(ctx.previousLocationId)} → ${locationLabel(ctx.locationId)}` : null,
    busy: busyWith(src),
    sleepNeed: `${need.toLocaleString('pt-BR')} h por noite ${profile.sleepNeedHours !== null ? '(configurada)' : '(pela idade)'}`,
    sleepDebt: profile.sleepDebtMinutes > 0 ? `${minutesText(profile.sleepDebtMinutes)} (${DEBT_LABEL[debtLevel]})` : 'Nenhuma',
    sleepDebtLevel: debtLevel,
    nutrition: NUTRITION_LABEL[profile.nutrition],
    missedMeals: profile.missedMeals,
    campaignDay: `Dia ${(dayIndexOf(now) - dayIndexOf(t.clock.origin) + 1).toLocaleString('pt-BR')} da campanha`,
  };
}

/** Campos da barra superior derivados do relógio (data, horário com período e local). */
export function clockTopBar(src: TimeViewSource): { date: GameDate; timeLabel: string; location: string; atOrigin: boolean } {
  const t = src.time;
  const now = t.clock.now;
  const profile = profileOf(t, src.tc.id);
  const ctx = dayContext(t, profile, src.tc, dayIndexOf(now));
  return { date: dateOf(now), timeLabel: `${formatTime(now)} · ${periodAt(now).label}`, location: locationLabel(ctx.locationId), atOrigin: now === t.clock.origin };
}

/* ---------- Painel lateral ---------- */

const ROUTINE_ORDER = { active: 0, blocked: 1, suspended: 2, paused: 3, completed: 4, abandoned: 5 } as const;

export function routineContextItems(src: TimeViewSource, limit = 8): ContextListItem[] {
  const t = src.time;
  const mine = t.routines.filter((r) => r.characterId === src.tc.id && r.status !== 'abandoned' && r.status !== 'completed');
  const custom = mine.filter((r) => !r.basic).sort((a, b) => ROUTINE_ORDER[a.status] - ROUTINE_ORDER[b.status] || a.name.localeCompare(b.name, 'pt-BR'));
  const items: ContextListItem[] = custom.slice(0, limit).map((r) => ({
    id: r.id, title: r.name, detail: describeRecurrence(r.recurrence), status: ROUTINE_STATUS_LABEL[r.status],
  }));
  const basics = mine.filter((r) => r.basic && r.status === 'active');
  if (basics.length) items.push({ id: 'basic-needs', title: 'Necessidades básicas', detail: `${basics.length} rotinas automáticas (sono, refeições e higiene)`, status: 'Ativas' });
  return items;
}

export function projectContextItems(src: TimeViewSource, limit = 6): ContextListItem[] {
  return src.time.projects
    .filter((p) => p.characterId === src.tc.id && ['active', 'blocked', 'paused', 'planned'].includes(p.status))
    .slice(0, limit)
    .map((p) => {
      const measurable = p.stages.length > 0 && p.stages.every((s) => s.requiredMinutes !== null);
      const required = p.stages.reduce((s, x) => s + (x.requiredMinutes ?? 0), 0);
      const done = p.stages.filter((s) => s.done).length;
      return {
        id: p.id,
        title: p.name,
        detail: p.status === 'blocked' && p.blockers[0] ? p.blockers[0].reason : `${hoursText(p.investedMinutes)} investidas · ${done}/${p.stages.length} etapas`,
        status: PROJECT_STATUS_LABEL[p.status],
        progress: measurable && required > 0 ? { value: Math.min(p.investedMinutes, required), max: required, label: `Progresso de ${p.name}` } : undefined,
      };
    });
}

/** Próximos acontecimentos visíveis (sem spoilers) e compromissos. */
export function upcomingContextItems(src: TimeViewSource, limit = 6): ContextListItem[] {
  const t = src.time;
  const now = t.clock.now;
  const profile = profileOf(t, src.tc.id);
  const events = queueBetween(t, profile, src.tc, now, now + 400 * 1440)
    .filter(isVisibleToPlayer)
    .slice(0, limit)
    .map((e) => ({ at: e.at, item: { id: e.id, title: displayTitle(e) ?? 'Acontecimento', detail: `${formatMinute(e.at)} · ${relativeText(now, e.at)}`, status: EVENT_KIND_LABEL[e.kind] } }));
  const appts = t.appointments
    .filter((a) => a.characterId === src.tc.id && a.start > now && (a.status === 'planned' || a.status === 'confirmed'))
    .map((a) => ({ at: a.start, item: { id: a.id, title: a.title, detail: `${formatMinute(a.start)} · ${relativeText(now, a.start)}`, status: APPOINTMENT_STATUS_LABEL[a.status] } }));
  return [...events, ...appts].sort((a, b) => a.at - b.at).slice(0, limit).map((x) => x.item);
}

/** Pendências do jogador: decisões abertas, compromissos aguardando confirmação e avanço interrompido. */
export function taskContextItems(src: TimeViewSource): ContextListItem[] {
  const t = src.time;
  const now = t.clock.now;
  const out: ContextListItem[] = [];
  for (const d of t.decisions.filter((x) => x.status === 'open')) out.push({ id: d.id, title: d.prompt, detail: 'Escolha em Passagem do tempo', status: d.required ? 'Decisão obrigatória' : 'Decisão opcional' });
  for (const a of t.appointments.filter((x) => x.characterId === src.tc.id && x.execution === 'ask' && x.status === 'planned' && x.start > now))
    out.push({ id: a.id, title: a.title, detail: `${formatMinute(a.start)} · confirme na agenda`, status: 'Aguarda confirmação' });
  const adv = t.advance;
  if (adv?.status === 'interrupted' && adv.interruption)
    out.push({ id: `adv-${adv.id}`, title: 'Avanço do tempo interrompido', detail: adv.interruption.reason, status: continueBlockReason(t) === null ? 'Pode continuar' : INTERRUPTION_CATEGORY_LABEL[adv.interruption.category] });
  return out;
}

/** Marcos recentes (linha do tempo pessoal). */
export function notificationContextItems(src: TimeViewSource, limit = 4): ContextListItem[] {
  return src.time.timeline
    .filter((e) => e.milestone)
    .slice(-limit)
    .reverse()
    .map((e) => ({ id: e.id, title: e.text, detail: formatMinute(e.at), status: 'Marco' }));
}
