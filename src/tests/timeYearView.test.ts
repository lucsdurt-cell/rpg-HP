/**
 * Etapa 4 — visão anual da agenda (§15): doze meses com as fases escolares em faixas de dias (em
 * texto, além da linha colorida), dias marcados, contagens por tipo, mês atual e dia a abrir na
 * grade mensal. Ocultos e cancelados nunca aparecem; os limites do calendário são respeitados e
 * consultar nunca muda o estado.
 */
import { describe, expect, it } from 'vitest';
import { dayIndexOf, dayNumber, MONTH_LABEL, toWorldMinute } from '@/engine/time/calendar';
import { monthView } from '@/engine/time/presentation/agendaView';
import { clampCalendarYear, yearView } from '@/engine/time/presentation/yearView';
import { BIRTH_ADULT, HERO, makeSim, tcmd, withTime } from './timeHelpers';

const at = (year: number, month: number, day: number, hour = 12) => toWorldMinute({ year, month, day, hour, minute: 0 });
const appointment = (title: string, start: number) => ({
  type: 'create-appointment', characterId: HERO,
  appointment: { title, category: 'appointment', activityId: 'conversation', start, durationMinutes: 60, locationId: null, priority: 'high', fixed: true, secondary: false, execution: 'auto', interruption: 'routine', intensity: 'light' },
});
const event = (title: string, when: number, o: Record<string, unknown> = {}) => ({ type: 'schedule-event', event: { kind: 'personal', title, at: when, relevance: 'relevant', ...o } });

describe('Visão anual (§15)', () => {
  it('estudante: fases escolares em faixas de dias, aniversário, mês atual e dia a abrir', () => {
    const sim = makeSim(); // estudante nascido em 1º/03/1980; hoje = terça, 20/08/1991
    const v = yearView(sim, 1991);
    expect(v.label).toBe('Ano de 1991');
    expect(v.months.map((m) => m.name)).toEqual([...MONTH_LABEL]);
    expect(v.months.map((m) => m.weeks.flat().filter(Boolean).length)).toEqual([31, 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31]);
    expect(v.weekdayInitials).toEqual(['D', 'S', 'T', 'Q', 'Q', 'S', 'S']);
    expect(v.containsToday).toBe(true);
    expect(v.currentYear).toBe(1991);

    const aug = v.months[7];
    expect(aug?.containsToday).toBe(true);
    expect(aug?.todayText).toBe('Hoje: dia 20');
    expect(aug?.focusDay).toBe(dayIndexOf(sim.time.clock.now));
    expect(v.months.filter((m) => m.containsToday)).toHaveLength(1);
    // Fora do mês atual, abrir seleciona o dia 1.
    expect(v.months[9]?.focusDay).toBe(dayNumber({ year: 1991, month: 10, day: 1 }));

    // Antes de 1º de setembro o personagem ainda não está na escola: nenhuma fase.
    expect(v.months.slice(0, 8).every((m) => m.phaseRuns.length === 0 && m.phaseText === '')).toBe(true);
    expect(v.months[8]?.phaseText).toBe('Início do ano letivo (Expresso de Hogwarts): dia 1 · Primeiro período de aulas: dias 2 a 30');
    expect(v.months[11]?.phaseText).toBe('Primeiro período de aulas: dias 1 a 20 · Férias de Natal: dias 21 a 31');
    expect(v.months[11]?.phaseRuns.map((r) => r.academic)).toEqual(['term', 'holiday']);

    // Aniversário (1º de março) e o marco de início do ano letivo são marcações conhecidas.
    expect(v.months[2]).toMatchObject({ birthdays: 1, markedDays: [1], markedText: 'Dia com marcação: 1', summary: '1 aniversário' });
    expect(v.months[8]?.events).toBeGreaterThanOrEqual(1);
    expect(v.months[8]?.markedDays).toContain(1);

    // Ano seguinte: Páscoa (19/04/1992) e exames de junho, com linha própria (dupla).
    const next = yearView(sim, 1992);
    expect(next.containsToday).toBe(false);
    expect(next.months[3]?.phaseText).toBe('Segundo período de aulas: dias 1 a 9 · Férias de Páscoa: dias 10 a 27 · Terceiro período de aulas: dias 28 a 30');
    expect(next.months[5]?.phaseRuns[0]).toMatchObject({ academic: 'exams', label: 'Exames de fim de ano', from: 1, to: 14 });
    expect(next.months[6]?.phaseText).toBe('Férias de verão: dias 1 a 31');
    expect(next.months[1]?.weeks.flat().filter(Boolean)).toHaveLength(29); // 1992 é bissexto
  });

  it('conta compromissos, acontecimentos e aniversários; ocultos e cancelados nunca aparecem', () => {
    let sim = makeSim({ birthDate: BIRTH_ADULT, school: false }); // aniversário em 10 de maio
    let t = sim.time;
    t = tcmd(t, appointment('Consulta no St. Mungus', at(1991, 10, 3, 15))).time;
    const out = tcmd(t, appointment('Reunião cancelada', at(1991, 10, 8, 15)));
    t = out.time;
    const cancelledId = (out.result as { appointment: { id: string } }).appointment.id;
    t = tcmd(t, { type: 'set-appointment-status', appointmentId: cancelledId, status: 'cancelled', reason: 'teste' }).time;
    t = tcmd(t, event('Feira de poções', at(1991, 10, 15))).time;
    t = tcmd(t, event('Conspiração secreta', at(1991, 10, 20), { visibility: 'hidden', relevance: 'critical' })).time;
    t = tcmd(t, event('Visita misteriosa', at(1991, 10, 22), { visibility: 'partial', publicTitle: 'Uma visita' })).time;
    sim = withTime(sim, t);

    const v = yearView(sim, 1991);
    const oct = v.months[9];
    expect(oct).toMatchObject({ appointments: 1, events: 2, birthdays: 0, markedDays: [3, 15, 22], markedText: 'Dias com marcações: 3, 15 e 22', summary: '1 compromisso · 2 acontecimentos' });
    expect(oct?.markedDays).not.toContain(20); // oculto
    expect(oct?.markedDays).not.toContain(8); // cancelado
    expect(JSON.stringify(v)).not.toMatch(/Conspiração|misteriosa/);
    expect(v.months[4]).toMatchObject({ birthdays: 1, markedDays: [10] });
    // Adulto fora da escola: nenhuma fase escolar.
    expect(v.months.every((m) => m.phaseRuns.length === 0)).toBe(true);
    expect(v.totals).toEqual({ appointments: 1, events: 2, birthdays: 1 });
    expect(v.totalsText).toBe('No ano: 1 compromisso · 2 acontecimentos · 1 aniversário.');

    const empty = yearView(makeSim({ birthDate: null, school: false }), 1995);
    expect(empty.totalsText).toBe('Nenhuma marcação conhecida neste ano.');
    expect(empty.months.every((m) => m.summary === 'Sem marcações' && m.markedText === '')).toBe(true);
  });

  it('limites do calendário (anos 1 e 9999), arredondamento e consulta pura', () => {
    const sim = makeSim();
    const snapshot = JSON.stringify(sim.time);
    const first = yearView(sim, 0);
    expect(first).toMatchObject({ year: 1, prevYear: null, nextYear: 2, containsToday: false });
    expect(first.months[0]?.weeks.flat().filter(Boolean)).toHaveLength(31);
    const last = yearView(sim, 12_000);
    expect(last).toMatchObject({ year: 9999, prevYear: 9998, nextYear: null });
    expect(last.months[11]?.weeks.flat().filter(Boolean)).toHaveLength(31);
    expect(clampCalendarYear(1991.9)).toBe(1991);
    expect(clampCalendarYear(-5)).toBe(1);
    const far = yearView(sim, 2050);
    expect(far.months.every((m) => !m.containsToday && m.todayText === '')).toBe(true);
    expect(JSON.stringify(sim.time)).toBe(snapshot);

    const t0 = performance.now();
    yearView(sim, 1991);
    const ms = performance.now() - t0;
    expect(ms).toBeLessThan(1000);
  });

  it('grade mensal nos extremos: dezembro de 9999 e janeiro do ano 1 não quebram nem navegam para fora', () => {
    const sim = makeSim();
    expect(monthView(sim, 9999, 12).next).toBeNull();
    expect(monthView(sim, 9999, 12).prev).toEqual({ year: 9999, month: 11 });
    expect(monthView(sim, 1, 1).prev).toBeNull();
    expect(monthView(sim, 1, 1).next).toEqual({ year: 1, month: 2 });
    // Estudante no último ano suportado: marcos acadêmicos que cairiam no ano 10000 são ignorados.
    const late = makeSim({ birthDate: { year: 9987, month: 3, day: 1 }, start: { year: 9999, month: 8, day: 20 } });
    const v = yearView(late, 9999);
    expect(v.months[11]?.phaseText).toBe('Primeiro período de aulas: dias 1 a 20 · Férias de Natal: dias 21 a 31');
    expect(v.months[11]?.weeks.flat().filter(Boolean)).toHaveLength(31);
    expect(v.months[8]?.markedDays).toContain(1); // início do ano letivo de 9999
  });
});
