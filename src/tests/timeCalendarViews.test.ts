/**
 * Etapa 4 — reta final da interface temporal: semana da agenda (§77), navegação (§76), edição de
 * compromissos futuros (§15), próxima ocorrência e duplicar rotina (§78), painel de projetos (§79),
 * prévia com planejamento e estimativa (§53), progresso (§55), interrupção (§81) e gráficos (§83).
 * Tudo vem do motor real; consultar nunca avança o relógio.
 */
import { describe, expect, it } from 'vitest';
import { ATTRIBUTE_IDS } from '@/types/creationEnums';
import { committedExecutor, runAdvance, startAdvance, stepAdvance } from '@/engine/time/advance';
import { dateFromDayNumber, dayIndexOf, formatMinute, toWorldMinute } from '@/engine/time/calendar';
import { executeTimeCommand } from '@/engine/time/commands';
import { advanceProgressView, advanceStatusView, previewAdvance } from '@/engine/time/presentation/advanceView';
import { dayAgendaView } from '@/engine/time/presentation/agendaView';
import { appointmentFormFrom, appointmentInputFromForm, duplicateRoutineForm, routineInputFromForm } from '@/engine/time/presentation/forms';
import { developmentReport, periodRange } from '@/engine/time/presentation/periodReport';
import { PROJECT_FUTURE_ENGINE_NOTICE, projectEffortView, projectLists, routineGroups } from '@/engine/time/presentation/planningView';
import { chartSeriesOptions, complianceChart, historyChart, timeChart } from '@/engine/time/presentation/reportView';
import { clampCalendarDay, weekStartOf, weekView } from '@/engine/time/presentation/weekView';
import { addRoutines, advance, BIRTH_ADULT, HERO, makeSim, req, spec, tcmd, withTime } from './timeHelpers';

const H = 60;
const ADULT = { birthDate: BIRTH_ADULT, school: false } as const;
const at = (month: number, day: number, hour = 12, minute = 0) => toWorldMinute({ year: 1991, month, day, hour, minute });
const appointment = (title: string, start: number) => ({
  type: 'create-appointment', characterId: HERO,
  appointment: { title, category: 'appointment', activityId: 'conversation', start, durationMinutes: 60, locationId: null, priority: 'high', fixed: true, secondary: false, execution: 'auto', interruption: 'routine', intensity: 'light' },
});

describe('Semana da agenda (§77) e navegação (§76)', () => {
  it('sete dias de domingo a sábado: hoje é o plano real, o futuro é previsão, o passado é registro', () => {
    const sim = makeSim({ ...ADULT, template: 'multidisciplinary' });
    const today = dayIndexOf(sim.time.clock.now); // terça, 20/08/1991
    const w = weekView(sim, today, 'all');
    expect(w.label).toBe('Semana de 18/08/1991 a 24/08/1991');
    expect(w.days.map((d) => d.shortLabel)).toEqual(['dom, 18/08', 'seg, 19/08', 'ter, 20/08', 'qua, 21/08', 'qui, 22/08', 'sex, 23/08', 'sáb, 24/08']);
    expect(w.days.map((d) => d.kind)).toEqual(['past', 'past', 'today', 'future', 'future', 'future', 'future']);
    expect(w.containsToday).toBe(true);
    expect(weekStartOf(today)).toBe(today - 2);
    // Hoje: exatamente os itens do plano real (sem tempo livre e sem o que começou no dia anterior).
    const plan = dayAgendaView(sim, today).items.filter((i) => i.kind !== 'free' && !i.fromPreviousDay).map((i) => i.key);
    expect(w.days[2]?.items.map((i) => i.key)).toEqual(plan);
    expect(plan.length).toBeGreaterThan(3);
    const next = weekView(sim, w.nextStart);
    expect(next.label).toBe('Semana de 25/08/1991 a 31/08/1991');
    expect(next.containsToday).toBe(false);
    expect(weekView(sim, w.prevStart).days.every((d) => d.kind === 'past')).toBe(true);
  });

  it('filtros só escondem (e contam) itens; compromissos e viagens continuam visíveis', () => {
    const base = makeSim({ ...ADULT, template: 'multidisciplinary' });
    const sim = withTime(base, tcmd(base.time, appointment('Consulta no St. Mungus', at(8, 22, 15))).time);
    const today = dayIndexOf(sim.time.clock.now);
    const all = weekView(sim, today, 'all');
    const noNeeds = weekView(sim, today, 'no-needs');
    const commitments = weekView(sim, today, 'commitments');
    for (let i = 0; i < 7; i++) {
      const a = all.days[i];
      const b = noNeeds.days[i];
      const c = commitments.days[i];
      expect((b?.items.length ?? 0) + (b?.hiddenByFilter ?? 0)).toBe(a?.items.length);
      expect(b?.items.some((x) => x.kind === 'need')).toBe(false);
      expect(c?.items.every((x) => x.kind === 'appointment' || x.kind === 'travel')).toBe(true);
    }
    expect(commitments.days[4]?.items.map((i) => i.title)).toEqual(['Consulta no St. Mungus']);
    expect(commitments.days[4]?.appointments.map((a) => a.title)).toEqual(['Consulta no St. Mungus']);
  });

  it('conflitos aparecem com o motivo; acontecimentos ocultos nunca aparecem; navegar não altera o estado', () => {
    let sim = addRoutines(makeSim(ADULT), [
      spec({ name: 'Duelo', priority: 'high', timing: { kind: 'fixed', start: 10 * H } }),
      // "Pular" em conflito: o planejador não reagenda, então a ocorrência fica como conflito do dia.
      spec({ name: 'Leitura', priority: 'low', timing: { kind: 'fixed', start: 10 * H }, policies: { conflict: 'skip', onConditionFail: 'postpone', suspendOnSevereInjury: true } }),
    ]);
    sim = withTime(sim, tcmd(sim.time, { type: 'schedule-event', event: { kind: 'personal', title: 'Ataque surpresa', visibility: 'hidden', at: at(8, 23, 9), relevance: 'relevant' } }).time);
    sim = withTime(sim, tcmd(sim.time, { type: 'schedule-event', event: { kind: 'personal', title: 'Visita da avó', at: at(8, 23, 16), relevance: 'relevant' } }).time);
    const before = JSON.stringify(sim.time);
    const w = weekView(sim, dayIndexOf(sim.time.clock.now));
    weekView(sim, w.nextStart);
    weekView(sim, w.prevStart, 'commitments');
    expect(JSON.stringify(sim.time)).toBe(before);
    const conflicts = w.days.flatMap((d) => d.conflicts);
    expect(w.conflicts).toBe(conflicts.length);
    expect(conflicts.length).toBeGreaterThan(0);
    expect(conflicts.every((c) => c.reason.length > 0 && c.outcomeLabel.length > 0)).toBe(true);
    expect(conflicts.some((c) => c.title === 'Leitura')).toBe(true);
    const fri = w.days[5];
    expect(fri?.events.map((e) => e.title)).toEqual(['Visita da avó']);
    expect(JSON.stringify(w)).not.toMatch(/Ataque surpresa/);
  });

  it('nos extremos do calendário suportado a semana é ajustada (sem datas inválidas)', () => {
    const sim = makeSim(ADULT);
    const first = weekView(sim, clampCalendarDay(-50));
    expect(first.days[0]?.date).toEqual({ year: 1, month: 1, day: 1 });
    expect(first.days).toHaveLength(7);
    const last = weekView(sim, clampCalendarDay(10_000_000));
    expect(last.days[6]?.date).toEqual({ year: 9999, month: 12, day: 31 });
    expect(dateFromDayNumber(clampCalendarDay(10_000_000))).toEqual({ year: 9999, month: 12, day: 31 });
  });
});

describe('Compromissos: edição só de futuros e em aberto (§15)', () => {
  type Appt = ReturnType<typeof makeSim>['time']['appointments'][number];
  const update = (t: ReturnType<typeof makeSim>['time'], a: Appt, change: (f: ReturnType<typeof appointmentFormFrom>) => ReturnType<typeof appointmentFormFrom>) =>
    executeTimeCommand(t, { type: 'update-appointment', operationId: `op-edit-${t.seq}`, appointmentId: a.id, appointment: appointmentInputFromForm(change(appointmentFormFrom(a)), a) }, 'player');

  it('edita os campos, preserva o que o formulário não mostra e pede nova confirmação ao mudar o horário', () => {
    const base = makeSim(ADULT);
    const make = appointment('Consulta', at(8, 22, 15));
    let t = tcmd(base.time, { ...make, appointment: { ...make.appointment, execution: 'ask', participants: ['npc-ana'] } }).time;
    const a0 = t.appointments.at(-1);
    if (!a0) throw new Error('compromisso não criado');
    t = tcmd(t, { type: 'set-appointment-status', appointmentId: a0.id, status: 'confirmed' }).time;
    const confirmed = t.appointments.find((x) => x.id === a0.id);
    if (!confirmed) throw new Error('compromisso sumiu');
    const r = update(t, confirmed, (f) => ({ ...f, title: 'Consulta no St. Mungus', date: { year: 1991, month: 8, day: 23 }, startMinute: 10 * H, notes: 'Levar a receita' }));
    if (!r.ok) throw new Error(r.message);
    const edited = r.time.appointments.find((x) => x.id === a0.id);
    expect(edited).toMatchObject({
      title: 'Consulta no St. Mungus', start: at(8, 23, 10), notes: 'Levar a receita', participants: ['npc-ana'], execution: 'ask',
      status: 'planned', statusReason: 'Horário alterado: confirme novamente', version: confirmed.version + 1, origin: confirmed.origin,
    });
    expect(r.time.appointments).toHaveLength(t.appointments.length);
    expect(r.time.planVersion).toBeGreaterThan(t.planVersion);
    // Mesmo horário: o estado não muda.
    if (!edited) throw new Error('edição não gravada');
    const same = update(r.time, edited, (f) => ({ ...f, durationMinutes: 90 }));
    expect(same.ok && same.time.appointments.find((x) => x.id === a0.id)).toMatchObject({ status: 'planned', durationMinutes: 90 });
  });

  it('recusa datas passadas, compromissos encerrados e os que já começaram; avisa conflitos', () => {
    const base = makeSim(ADULT);
    let t = tcmd(base.time, appointment('Consulta', at(8, 22, 15))).time;
    t = tcmd(t, appointment('Aula de voo', at(8, 23, 10, 30))).time;
    t = tcmd(t, appointment('Café com a avó', at(8, 20, 9))).time;
    const [consulta, voo, cafe] = t.appointments;
    if (!consulta || !voo || !cafe) throw new Error('compromissos não criados');
    expect(update(t, consulta, (f) => ({ ...f, date: { year: 1991, month: 8, day: 19 } }))).toMatchObject({ ok: false, code: 'in-past' });
    const overlap = update(t, consulta, (f) => ({ ...f, date: { year: 1991, month: 8, day: 23 }, startMinute: 10 * H }));
    expect(overlap.ok && overlap.result).toMatchObject({ conflicts: ['Aula de voo'] });
    const cancelled = tcmd(t, { type: 'set-appointment-status', appointmentId: voo.id, status: 'cancelled' }).time;
    const vooCancelled = cancelled.appointments.find((x) => x.id === voo.id);
    if (!vooCancelled) throw new Error('compromisso sumiu');
    expect(update(cancelled, vooCancelled, (f) => ({ ...f, title: 'Outra' }))).toMatchObject({ ok: false, code: 'final-status' });
    // O café das 9:00 já começou às 9:30: nenhuma edição retroativa.
    const later = advance(withTime(base, t), { kind: 'until', at: at(8, 20, 9, 30) });
    const cafeNow = later.time.appointments.find((x) => x.id === cafe.id);
    if (!cafeNow) throw new Error('compromisso sumiu');
    expect(update(later.time, cafeNow, (f) => ({ ...f, title: 'Café longo', date: { year: 1991, month: 8, day: 21 } })).ok).toBe(false);
  });
});

describe('Rotinas: próxima ocorrência, último resultado e duplicar (§78)', () => {
  it('hoje pelo plano real; depois, previsão pela recorrência; pausada não tem próxima', () => {
    let sim = addRoutines(makeSim(ADULT), [
      spec({ name: 'Leitura', timing: { kind: 'fixed', start: 10 * H } }),
      spec({ name: 'Duelo semanal', recurrence: { pattern: { kind: 'weekly', interval: 1, weekday: 5 }, academic: 'any', seasons: [] }, timing: { kind: 'fixed', start: 18 * H } }),
    ]);
    const rows = () => Object.fromEntries(routineGroups(sim).current.map((r) => [r.name, r]));
    expect(rows().Leitura?.next).toBe('Hoje às 10:00');
    expect(rows()['Duelo semanal']?.next).toBe('sex, 23/08/1991 às 18:00 (previsão)');
    expect(rows().Leitura?.stats.last).toBeNull();
    sim = advance(sim, { kind: 'until', at: at(8, 20, 10, 30) });
    expect(rows().Leitura?.next).toBe('Em andamento (desde 10:00)');
    sim = advance(sim, { kind: 'until', at: at(8, 20, 12) });
    expect(rows().Leitura?.next).toBe('Amanhã às 10:00 (previsão)');
    expect(rows().Leitura?.stats.last).toMatch(/^20 de agosto de 1991, 11:00 — /);
    sim = withTime(sim, tcmd(sim.time, { type: 'set-routine-status', routineId: 'x-1', status: 'paused', reason: 'Viagem' }).time);
    expect(rows().Leitura?.next).toBe('Nenhuma (rotina pausada)');
  });

  it('rotina só do período letivo, nas férias de verão: a próxima ocorrência é em setembro (previsão)', () => {
    const sim = addRoutines(makeSim(), [spec({ name: 'Revisão letiva', recurrence: { pattern: { kind: 'daily' }, academic: 'term', seasons: [] }, timing: { kind: 'fixed', start: 19 * H } })]);
    expect(routineGroups(sim).current.find((r) => r.name === 'Revisão letiva')?.next).toMatch(/\/09\/1991 às 19:00 \(previsão\)$/);
  });

  it('duplicar cria uma rotina NOVA com a mesma configuração; a original não muda; o objetivo recomeça', () => {
    const created = tcmd(makeSim(ADULT).time, {
      type: 'create-routine', characterId: HERO,
      routine: { ...spec(), name: 'Feitiços', description: 'Prática diária', objectives: [{ id: 'o1', label: '10 horas', kind: 'hours', target: 'hours', value: 10, onReached: 'continue', reached: true, reachedAt: 5 }] },
    }).time;
    const original = created.routines.at(-1);
    if (!original) throw new Error('rotina não criada');
    const form = duplicateRoutineForm(original);
    expect(form.name).toBe('Feitiços (cópia)');
    expect(form).toMatchObject({ objectiveKind: 'hours', objectiveValue: 10, description: 'Prática diária' });
    const out = tcmd(created, { type: 'create-routine', characterId: HERO, routine: routineInputFromForm(form) });
    const copy = out.time.routines.at(-1);
    expect(copy?.id).not.toBe(original.id);
    expect(copy).toMatchObject({ name: 'Feitiços (cópia)', activityId: original.activityId, durationMinutes: original.durationMinutes, priority: original.priority, timing: original.timing, recurrence: original.recurrence });
    expect(copy?.objectives[0]).toMatchObject({ kind: 'hours', value: 10, reached: false, reachedAt: null });
    expect(copy?.stats.done).toBe(0);
    expect(out.time.routines.find((r) => r.id === original.id)).toEqual(original);
    expect(duplicateRoutineForm({ ...original, name: 'x'.repeat(80) }).name).toHaveLength(80);
  });
});

describe('Projetos (§79)', () => {
  it('etapa atual, próxima sessão, aviso de motor futuro só onde não há resolução e comparativo de esforço', () => {
    let sim = makeSim(ADULT);
    const project = (p: Record<string, unknown>) => {
      const out = tcmd(sim.time, { type: 'create-project', characterId: HERO, project: { priority: 'normal', ...p } });
      sim = withTime(sim, out.time);
      return (out.result as { id: string }).id;
    };
    const research = project({ name: 'Tratado de runas', category: 'magical-research', stages: [{ label: 'Pesquisa', requiredMinutes: 600 }, { label: 'Redação', requiredMinutes: 600 }] });
    const study = project({ name: 'Revisão de Poções', category: 'academic-study', stages: [{ label: 'Leitura', requiredMinutes: 300 }] });
    sim = withTime(sim, tcmd(sim.time, {
      type: 'create-routine', characterId: HERO,
      routine: { ...spec(), name: 'Pesquisa diária', description: '', category: 'research', activityId: 'research', timing: { kind: 'fixed', start: 9 * H + 30 }, durationMinutes: 120, projectIds: [research] },
    }).time);
    const rows = Object.fromEntries(projectLists(sim).open.map((p) => [p.id, p]));
    expect(rows[research]).toMatchObject({ resolutionNotice: PROJECT_FUTURE_ENGINE_NOTICE, currentStage: 'Pesquisa', nextSession: 'Pesquisa diária: Hoje às 09:30' });
    expect(rows[study]).toMatchObject({ resolutionNotice: null, currentStage: 'Leitura', nextSession: null });
    expect(PROJECT_FUTURE_ENGINE_NOTICE).toBe('Projeto planejado. Motor de resolução disponível em uma etapa futura.');

    sim = advance(sim, { kind: 'duration', amount: 3, unit: 'day' });
    const effort = projectEffortView(sim);
    expect(effort.map((e) => e.id)).toEqual([research, study]);
    expect(effort[0]).toMatchObject({ permille: 1000, text: '6 h', target: 'meta de 20 h' });
    expect(effort[1]).toMatchObject({ permille: 0, text: '0 h', target: 'meta de 5 h' });
    expect(sim.time.projects.find((p) => p.id === research)?.investedMinutes).toBe(360);
  });
});

describe('Interrupção (§81)', () => {
  it('mostra tempo avançado e restante; o restante some quando o avanço termina', () => {
    let sim = makeSim(ADULT);
    sim = withTime(sim, tcmd(sim.time, { type: 'schedule-event', event: { kind: 'personal', title: 'Convocação', at: at(8, 22, 8), relevance: 'critical' } }).time);
    sim = runAdvance(sim, req({ kind: 'duration', amount: 7, unit: 'day' })).sim;
    expect(advanceStatusView(sim)).toMatchObject({ status: 'interrupted', elapsed: '2 dias', remaining: '5 dias' });
    const done = advance(sim, { kind: 'duration', amount: 1, unit: 'hour' });
    expect(advanceStatusView(done)).toMatchObject({ status: 'completed', elapsed: '1 h', remaining: null });
  });
});

describe('Prévia do avanço: planejamento e estimativa (§53)', () => {
  const event = (sim: ReturnType<typeof makeSim>, e: Record<string, unknown>) => withTime(sim, tcmd(sim.time, { type: 'schedule-event', event: { kind: 'personal', relevance: 'relevant', ...e } }).time);

  it('conta só o que o personagem conhece e o que interromperia com as opções escolhidas', () => {
    let sim = addRoutines(makeSim(ADULT), [spec({ name: 'Leitura' }), spec({ name: 'Duelo', timing: { kind: 'fixed', start: 18 * H } })]);
    sim = withTime(sim, tcmd(sim.time, appointment('Consulta no St. Mungus', at(8, 22, 15))).time);
    sim = withTime(sim, tcmd(sim.time, { type: 'create-project', characterId: HERO, project: { name: 'Herbário', category: 'academic-study', priority: 'normal', stages: [{ label: 'Coleta', requiredMinutes: 600 }] } }).time);
    sim = event(sim, { title: 'Visita da avó', at: at(8, 24), interruption: 'always' });
    sim = event(sim, { title: 'Feira de livros', at: at(8, 26), relevance: 'important', interruption: 'never' });
    sim = event(sim, { title: 'Ataque secreto', at: at(8, 23), relevance: 'critical', visibility: 'hidden' });
    sim = event(sim, { title: 'Carta do Ministério sobre o julgamento', publicTitle: 'Uma carta oficial', visibility: 'partial', at: at(8, 28), relevance: 'critical' });
    const p = previewAdvance(sim, { kind: 'duration', amount: 1, unit: 'month' }, { policy: 'custom', stopOn: [] });
    if (!p.ok) throw new Error(p.message);
    expect(p.plan).toEqual({
      routines: 2, routinesRun: true, appointments: 1, projects: 1, interruptions: 2,
      interruptionSamples: ['24 de agosto de 1991, 12:00 — Visita da avó', '28 de agosto de 1991, 12:00 — Uma carta oficial'],
    });
    expect(JSON.stringify(p)).not.toMatch(/Ataque secreto|Ministério/);
    // Política detalhada (para em "relevante"): a feira continua fora ("nunca interromper").
    const detailed = previewAdvance(sim, { kind: 'duration', amount: 1, unit: 'month' }, { policy: 'detailed', stopOn: [] });
    expect(detailed.ok && detailed.plan.interruptionSamples.some((s) => s.includes('Feira'))).toBe(false);
    // Sem rotinas neste avanço: a contagem continua, marcada como "não rodam".
    const off = previewAdvance(sim, { kind: 'duration', amount: 1, unit: 'week' }, { keepRoutines: false });
    expect(off.ok && off.plan).toMatchObject({ routines: 2, routinesRun: false, appointments: 1 });
    // Prévia não altera nada.
    expect(sim.time.clock.now).toBe(at(8, 20, 8));
  });

  it('a estimativa de horas fica perto do resultado confirmado do avanço real (e some sem rotinas)', () => {
    const sim = addRoutines(makeSim(ADULT), [spec({ name: 'Concentração', activityId: 'concentration', timing: { kind: 'fixed', start: 10 * H }, durationMinutes: 60 })]);
    const p = previewAdvance(sim, { kind: 'duration', amount: 2, unit: 'week' });
    if (!p.ok) throw new Error(p.message);
    const row = p.estimate.rows.find((r) => r.bucket === 'training');
    expect(row?.label).toBe('Treino');
    const estimated = Number((row?.hours ?? '').replace(' h', '').replace(',', '.'));
    const real = runAdvance(sim, req({ kind: 'duration', amount: 2, unit: 'week' })).sim;
    const confirmed = (real.time.reports.at(-1)?.minutesByBucket.training ?? 0) / 60;
    expect(confirmed).toBe(14);
    expect(Math.abs(estimated - confirmed) / confirmed).toBeLessThan(0.15);
    expect(p.estimate.basis).toMatch(/^Plano real de hoje e 14 dias planejados com o estado atual/);
    expect(p.estimate.rows.map((r) => r.bucket)).toEqual(expect.arrayContaining(['sleep']));
    const none = previewAdvance(sim, { kind: 'duration', amount: 2, unit: 'week' }, { keepRoutines: false });
    expect(none.ok && none.estimate.rows.some((r) => r.bucket === 'training')).toBe(false);
    // Muito longo: amostra limitada (o planejador não roda para cada dia de um século).
    const century = previewAdvance(sim, { kind: 'duration', amount: 1, unit: 'century' });
    expect(century.ok && century.estimate.basis).toMatch(/42 dias planejados com o estado atual, espalhados pelos 36\.52\d dias do período/);
  });
});

describe('Progresso do avanço (§55)', () => {
  it('data inicial, destino, data processada, percentual temporal e estado; nada depois de terminar', () => {
    const sim0 = makeSim(ADULT);
    const started = startAdvance(sim0, req({ kind: 'duration', amount: 10, unit: 'day' }));
    if (!started.ok) throw new Error(started.message);
    const mid = stepAdvance(started.sim, committedExecutor, 3);
    expect(mid.done).toBe(false);
    const v = advanceProgressView(mid.sim.time, false);
    expect(v).toMatchObject({ started: '20 de agosto de 1991, 08:00', target: '30 de agosto de 1991, 08:00', state: 'Processando', upperBound: false });
    expect(v?.processed).toBe(formatMinute(mid.sim.time.clock.now));
    expect(v?.percent).toBe(Math.floor(((mid.sim.time.clock.now - sim0.time.clock.now) / (10 * 1440)) * 100));
    expect(v?.percent).toBeGreaterThan(0);
    expect(v?.percent).toBeLessThan(100);
    expect(advanceProgressView(mid.sim.time, true)?.state).toBe('Cancelando no próximo ponto seguro');
    // Destino "até algo acontecer": o destino exibido é um limite máximo.
    const goal = startAdvance(sim0, req({ kind: 'next-goal', maxYears: 1 }));
    if (!goal.ok) throw new Error(goal.message);
    expect(advanceProgressView(goal.sim.time, false)).toMatchObject({ upperBound: true, percent: 0 });
    // Terminado: não há progresso a mostrar.
    expect(advanceProgressView(advance(sim0, { kind: 'duration', amount: 1, unit: 'hour' }).time, false)).toBeNull();
  });
});

describe('Gráficos leves (§83)', () => {
  const sim = advance(makeSim({ template: 'balanced-student', school: false }), { kind: 'duration', amount: 3, unit: 'month' });
  const sorted = [...sim.time.summaries].sort((a, b) => a.start - b.start);

  it('horas por dia de uma categoria = minutos do resumo ÷ dias do resumo (um ponto por resumo)', () => {
    const chart = timeChart(sim.time, 'study');
    expect(chart.total).toBe(sorted.length);
    expect(chart.points).toHaveLength(sorted.length);
    sorted.forEach((s, i) => {
      const days = Math.max(1 / 24, (s.end - s.start) / 1440);
      expect(chart.points[i]?.y).toBe(Math.round(((s.minutesByBucket.study ?? 0) / 60 / days) * 100) / 100);
    });
    expect(chart.points.some((p) => p.y > 0)).toBe(true);
    // Modo econômico: menos pontos, mantendo o último.
    const eco = timeChart(sim.time, 'study', 10);
    expect(eco.points.length).toBeLessThanOrEqual(11);
    expect(eco.points.at(-1)?.x).toBe(sorted.at(-1)?.start);
  });

  it('o seletor só oferece categorias com tempo registrado; o cumprimento ignora as necessidades básicas', () => {
    const used = new Set(sorted.flatMap((s) => Object.entries(s.minutesByBucket).filter(([, v]) => (v ?? 0) > 0).map(([b]) => b)));
    const timeOptions = chartSeriesOptions(sim.time).filter((o) => o.value.startsWith('time:')).map((o) => o.value.slice(5));
    expect(new Set(timeOptions)).toEqual(used);
    expect(chartSeriesOptions(sim.time).at(-1)?.value).toBe('compliance');

    const basic = new Set(sim.time.routines.filter((r) => r.basic).map((r) => r.id));
    const c = complianceChart(sim.time);
    expect(c.points.length).toBeGreaterThan(0);
    const firstWithData = sorted.find((s) => Object.entries(s.routines).some(([id, v]) => !basic.has(id) && v.done + v.missed > 0));
    if (!firstWithData) throw new Error('sem ocorrências de rotinas');
    let done = 0;
    let missed = 0;
    for (const [id, v] of Object.entries(firstWithData.routines)) if (!basic.has(id)) { done += v.done; missed += v.missed; }
    expect(c.points[0]?.y).toBe(Math.round((done / (done + missed)) * 1000) / 10);
    for (const p of c.points) expect(p.y >= 0 && p.y <= 100).toBe(true);
    expect(historyChart(sim.time, 'compliance').unit).toBe('percent');
    expect(historyChart(sim.time, 'time:rest').unit).toBe('hours');
    expect(historyChart(sim.time, ATTRIBUTE_IDS[0] ?? 'total').unit).toBe('points');
    expect(historyChart(sim.time, 'total').title).toBe('Soma dos atributos ao longo do tempo');
  });

  it('relatório por período: barras de distribuição (≈100%) e cumprimento por rotina coerentes com a tabela', () => {
    const v = developmentReport(sim.time, periodRange('month', { year: 1991, month: 10, day: 15 }));
    const total = v.hours.reduce((s, h) => s + h.permille, 0);
    expect(Math.abs(total - 1000)).toBeLessThanOrEqual(v.hours.length);
    for (const r of v.routines) {
      if (r.done + r.missed === 0) expect(r.ratePermille).toBeNull();
      else expect(Math.abs((r.ratePermille ?? -1) - (r.done / (r.done + r.missed)) * 1000)).toBeLessThanOrEqual(0.5);
    }
    expect(v.routines.some((r) => r.basic)).toBe(true);
  });
});
