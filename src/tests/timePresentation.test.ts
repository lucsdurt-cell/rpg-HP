/**
 * Etapa 4F — camada de apresentação do tempo: os modelos de visualização exibem apenas o que o
 * motor decidiu (planos, ações permitidas, contribuições, prévias), sem spoilers e sem inventar
 * valores.
 */
import { describe, expect, it } from 'vitest';
import { ATTRIBUTE_IDS } from '@/types/creationEnums';
import { executeTimeCommand } from '@/engine/time/commands';
import { dateOf, dayIndexOf, minuteOfDate, toWorldMinute } from '@/engine/time/calendar';
import { applySim, simFromCampaign } from '@/engine/time/campaignTime';
import { campaignTopBar, campaignContext } from '@/engine/creation/campaignView';
import { clockView, relativeText } from '@/engine/time/presentation/clockView';
import { academicCalendarView, dayAgendaView, monthView } from '@/engine/time/presentation/agendaView';
import { appointmentLists, projectLists, reminderRows, routineGroups } from '@/engine/time/presentation/planningView';
import { reportView, seriesChart, summaryRows, timelineView } from '@/engine/time/presentation/reportView';
import { advanceStatusView, openDecisions, previewAdvance } from '@/engine/time/presentation/advanceView';
import { runAdvance } from '@/engine/time/advance';
import { profileView } from '@/engine/time/presentation/profileView';
import {
  academicCalendarWithPeriod,
  academicTemplateFor,
  appointmentInputFromForm,
  defaultAppointmentForm,
  defaultProjectForm,
  defaultReminderForm,
  defaultRoutineForm,
  projectInputFromForm,
  reminderEventFromForm,
  routineFormFrom,
  routineInputFromForm,
} from '@/engine/time/presentation/forms';
import { addRoutines, advance, campaignFixture, HERO, makeSim, opId, req, spec, tcmd, withTime } from './timeHelpers';

const at = (y: number, month: number, day: number, hour = 0, minute = 0) => toWorldMinute({ year: y, month, day, hour, minute });

describe('Relógio e barra superior', () => {
  it('relógio: data, hora, período, estação, idade, aniversário, local, sono e alimentação', () => {
    const v = clockView(makeSim());
    expect(v.dateLabel).toBe('terça-feira, 20 de agosto de 1991');
    expect(v.timeLabel).toBe('08:00');
    expect(v.period).toBe('Manhã');
    expect(v.season).toBe('Verão (hemisfério norte)');
    expect(v.age).toBe('11 anos, 5 meses e 19 dias');
    expect(v.birthday).toBe('1 de março de 1992 (12 anos, faltam 194 dias)');
    expect(v.location).toBe('Casa da família');
    expect(v.academic).toBeNull(); // ainda não começou o 1º ano
    expect(v.sleepNeed).toBe('10 h por noite (pela idade)');
    expect(v.sleepDebt).toBe('Nenhuma');
    expect(v.nutrition).toBe('Bem alimentado');
    expect(v.campaignDay).toBe('Dia 1 da campanha');
    const term = clockView(advance(makeSim(), { kind: 'until', at: at(1991, 9, 10, 9) }));
    expect(term.location).toBe('Hogwarts');
    expect(term.academic).toMatch(/^Hogwarts — 1º ano · Período letivo/);
  });

  it('textos relativos contam pelo calendário', () => {
    const now = at(1991, 8, 20, 8);
    expect(relativeText(now, at(1991, 8, 20, 22))).toBe('hoje');
    expect(relativeText(now, at(1991, 8, 21, 1))).toBe('amanhã');
    expect(relativeText(now, at(1991, 8, 23))).toBe('em 3 dias');
    expect(relativeText(now, at(1991, 10, 25))).toBe('em 2 meses');
    expect(relativeText(now, at(1996, 9, 1))).toBe('em 5 anos');
    expect(relativeText(now, at(1991, 8, 19))).toBe('ontem');
  });

  it('barra superior usa o relógio; antes de o tempo passar, o local é a situação inicial', () => {
    const c0 = campaignFixture();
    const bar0 = campaignTopBar(c0);
    expect(bar0.timeLabel).toMatch(/^\d{2}:\d{2} · /);
    expect(bar0.date).toEqual(dateOf(c0.state.time.clock.now));
    expect(bar0.location).toBe(c0.initialContext.locationLabel);
    const sim = advance(simFromCampaign(c0), { kind: 'duration', amount: 1, unit: 'hour' });
    const c1 = applySim(c0, sim.time, sim.char.mechanics);
    const bar1 = campaignTopBar(c1);
    expect(bar1.location).toBe(clockView(sim).location);
    expect(bar1.timeLabel?.startsWith(clockView(sim).timeLabel)).toBe(true);
    const ctx = campaignContext(c1);
    expect(ctx.routine.some((r) => r.id === 'basic-needs')).toBe(true);
  });
});

describe('Agenda do dia', () => {
  it('hoje: plano real do motor, com estados e orçamento', () => {
    let sim = makeSim({ template: 'multidisciplinary' });
    const today = dayIndexOf(sim.time.clock.now);
    const v0 = dayAgendaView(sim, today);
    expect(v0.kind).toBe('today');
    expect(v0.items.map((i) => i.title)).toEqual(expect.arrayContaining(['Canalização mágica', 'Concentração', 'Sono']));
    expect(v0.items.every((i) => i.status === 'planned')).toBe(true);
    expect(v0.budget?.rows.length).toBeGreaterThan(0);
    sim = advance(sim, { kind: 'duration', amount: 8, unit: 'hour' });
    const v1 = dayAgendaView(sim, today);
    expect(v1.items.find((i) => i.title === 'Canalização mágica')?.status).toBe('done');
    expect(v1.items.find((i) => i.title === 'Sono')?.status).toBe('planned');
  });

  it('dias futuros são PREVISÃO; o sono da noite anterior aparece vindo do dia anterior', () => {
    const sim = makeSim({ template: 'multidisciplinary' });
    const tomorrow = dayIndexOf(sim.time.clock.now) + 1;
    const v = dayAgendaView(sim, tomorrow);
    expect(v.kind).toBe('future');
    expect(v.note).toMatch(/^Previsão/);
    const sleep = v.items.find((i) => i.fromPreviousDay);
    expect(sleep?.title).toBe('Sono');
    // Previsão não altera o estado (nenhum plano gravado).
    expect(sim.time.dayPlan).toBeNull();
  });

  it('dias passados mostram só resumo e linha do tempo (ocorrências não são guardadas)', () => {
    const sim0 = makeSim({ template: 'multidisciplinary' });
    const first = dayIndexOf(sim0.time.clock.now);
    const sim = advance(sim0, { kind: 'duration', amount: 3, unit: 'day' });
    const v = dayAgendaView(sim, first + 1);
    expect(v.kind).toBe('past');
    expect(v.items).toEqual([]);
    expect(v.summary?.rows.length).toBeGreaterThan(0);
  });
});

describe('Calendário', () => {
  it('setembro de 1991: início do ano letivo, viagem e fases acadêmicas', () => {
    const v = monthView(makeSim(), 1991, 9);
    expect(v.label).toBe('setembro de 1991');
    expect(v.weeks).toHaveLength(5);
    const cells = v.weeks.flat();
    const sep1 = cells.find((c) => c.inMonth && c.dayOfMonth === 1);
    expect(sep1?.travel).toBe(true);
    expect(sep1?.markers.map((m) => m.label).join()).toMatch(/Início do ano letivo/);
    expect(cells.find((c) => c.inMonth && c.dayOfMonth === 10)?.academic).toBe('term');
    expect(sep1?.ariaLabel).toMatch(/dia de viagem/);
  });

  it('acontecimentos ocultos nunca aparecem; parciais mostram só o título público', () => {
    let t = makeSim().time;
    t = tcmd(t, { type: 'schedule-event', event: { kind: 'personal', title: 'Segredo do mestre', at: at(1991, 9, 10, 12), relevance: 'relevant', visibility: 'hidden' } }).time;
    t = tcmd(t, { type: 'schedule-event', event: { kind: 'personal', title: 'Emboscada planejada', publicTitle: 'Algo acontece em Hogsmeade', at: at(1991, 9, 12, 12), relevance: 'relevant', visibility: 'partial' } }).time;
    const labels = monthView(withTime(makeSim(), t), 1991, 9).weeks.flat().flatMap((c) => c.markers.map((m) => m.label));
    expect(labels).toContain('Algo acontece em Hogsmeade');
    expect(labels.join()).not.toMatch(/Segredo|Emboscada/);
  });

  it('calendário acadêmico identifica datas canônicas, estimadas e regras do jogo', () => {
    const v = academicCalendarView(makeSim());
    expect(v?.startYear).toBe(1991);
    expect(v?.schoolYear).toBe(1);
    const start = v?.periods.find((p) => p.id.startsWith('start'));
    expect(start?.certainty).toBe('canon');
    expect(v?.periods.find((p) => p.id.startsWith('christmas'))?.certaintyShort).toBe('Estimada');
    expect(v?.periods.find((p) => p.id.startsWith('summer'))?.certainty).toBe('design');
    expect(v?.periods.find((p) => p.id.startsWith('owls'))?.applies).toBe(false);
    expect(academicCalendarView(makeSim({ school: false }))).toBeNull();
  });
});

describe('Rotinas, compromissos e projetos', () => {
  it('ações seguem as transições do motor; necessidade básica exige substituta', () => {
    const g = routineGroups(makeSim());
    const sleep = g.basic.find((r) => r.name === 'Sono');
    expect(sleep?.actions.map((a) => a.status)).toEqual(['paused', 'completed', 'abandoned', 'suspended']);
    expect(sleep?.actions.find((a) => a.status === 'abandoned')?.disabledReason).toMatch(/substituta/);
    expect(sleep?.actions.find((a) => a.status === 'abandoned')?.confirm?.description).toMatch(/NUNCA/);
  });

  it('rotina abandonada só oferece reativação (nova rotina vinculada)', () => {
    const sim = makeSim({ template: 'multidisciplinary' });
    const t = tcmd(sim.time, { type: 'set-routine-status', routineId: 't-0', status: 'abandoned' }).time;
    const row = routineGroups(withTime(sim, t)).finished.find((r) => r.id === 't-0');
    expect(row?.statusLabel).toBe('Abandonada');
    expect(row?.editable).toBe(false);
    expect(row?.actions.map((a) => a.id)).toEqual(['reactivate']);
  });

  it('objetivo de horas mostra o progresso medido pelo motor', () => {
    const sim0 = addRoutines(makeSim({ school: false }), [spec({ name: 'Meditar', activityId: 'meditation', objectives: [{ id: 'o1', label: '3 horas', kind: 'hours', target: 'hours', value: 3, reached: false, reachedAt: null, onReached: 'continue' }] })]);
    const sim = advance(sim0, { kind: 'duration', amount: 1, unit: 'day' });
    const o = routineGroups(sim).current.find((r) => r.name === 'Meditar')?.objectives[0];
    expect(o?.valueText).toBe('1 de 3 h');
    expect(o?.progress).toMatchObject({ value: 1, max: 3 });
  });

  it('compromissos: confirmar, cancelar e adiar só enquanto abertos', () => {
    const sim = makeSim();
    const start = sim.time.clock.now + 1440;
    let t = tcmd(sim.time, { type: 'create-appointment', characterId: HERO, appointment: { title: 'Visita ao Beco', category: 'personal', activityId: 'conversation', start, durationMinutes: 60, locationId: null, priority: 'high', fixed: true, secondary: false, execution: 'ask', interruption: 'informative', intensity: 'light' } }).time;
    const up = appointmentLists(withTime(sim, t)).upcoming[0];
    expect(up).toMatchObject({ title: 'Visita ao Beco', awaitingConfirmation: true, canConfirm: true, canCancel: true, canPostpone: true, relative: 'amanhã' });
    t = tcmd(t, { type: 'set-appointment-status', appointmentId: up?.id, status: 'cancelled' }).time;
    const lists = appointmentLists(withTime(sim, t));
    expect(lists.upcoming).toHaveLength(0);
    expect(lists.history[0]).toMatchObject({ statusLabel: 'Cancelado', canCancel: false, canConfirm: false });
  });

  it('projetos: progresso só com etapas mensuráveis; encerrados não oferecem ações', () => {
    const sim = makeSim();
    let t = tcmd(sim.time, { type: 'create-project', characterId: HERO, project: { name: 'Pesquisa aberta', category: 'magical-research', priority: 'normal', stages: [{ label: 'Leitura', requiredMinutes: 600 }, { label: 'Hipóteses', requiredMinutes: null }] } }).time;
    t = tcmd(t, { type: 'create-project', characterId: HERO, project: { name: 'Tratado', category: 'academic-study', priority: 'high', stages: [{ label: 'Rascunho', requiredMinutes: 120 }] } }).time;
    const open = projectLists(withTime(sim, t)).open;
    const aberta = open.find((p) => p.name === 'Pesquisa aberta');
    expect(aberta?.progress).toBeNull();
    expect(aberta?.stages[1]?.required).toMatch(/Sem duração definida/);
    expect(aberta?.actions.map((a) => a.status)).toEqual(['paused', 'failed', 'abandoned']);
    expect(open.find((p) => p.name === 'Tratado')?.progress).toMatchObject({ value: 0, max: 120 });
    t = tcmd(t, { type: 'set-project-status', projectId: aberta?.id, status: 'abandoned' }).time;
    const closed = projectLists(withTime(sim, t)).closed[0];
    expect(closed).toMatchObject({ name: 'Pesquisa aberta', final: true, actions: [] });
  });

  it('formulários geram comandos que o motor aceita (criar e editar)', () => {
    const sim = makeSim();
    const form = { ...defaultRoutineForm('meditation'), name: 'Meditação matinal', objectiveKind: 'hours' as const, objectiveValue: 10 };
    const created = executeTimeCommand(sim.time, { type: 'create-routine', operationId: opId('ui'), characterId: HERO, routine: routineInputFromForm(form) }, 'player');
    expect(created.ok).toBe(true);
    if (!created.ok) return;
    const r = created.time.routines.at(-1);
    expect(r).toMatchObject({ name: 'Meditação matinal', activityId: 'meditation', recurrence: { pattern: { kind: 'weekdays', days: [1, 2, 3, 4, 5] } } });
    expect(r?.objectives[0]).toMatchObject({ kind: 'hours', value: 10 });
    if (!r) return;
    const edited = executeTimeCommand(created.time, { type: 'update-routine', operationId: opId('ui'), routineId: r.id, patch: routineInputFromForm({ ...routineFormFrom(r), durationMinutes: 45 }, r.objectives) }, 'player');
    expect(edited.ok && edited.time.routines.at(-1)?.durationMinutes).toBe(45);
    const ap = executeTimeCommand(sim.time, { type: 'create-appointment', operationId: opId('ui'), characterId: HERO, appointment: appointmentInputFromForm({ ...defaultAppointmentForm(sim.time.clock.now), title: 'Chá com a avó' }) }, 'player');
    expect(ap.ok).toBe(true);
    const pj = executeTimeCommand(sim.time, { type: 'create-project', operationId: opId('ui'), characterId: HERO, project: projectInputFromForm({ ...defaultProjectForm(), name: 'Herbário' }) }, 'player');
    expect(pj.ok).toBe(true);
    const ev = executeTimeCommand(sim.time, { type: 'schedule-event', operationId: opId('ui'), event: reminderEventFromForm({ ...defaultReminderForm(sim.time.clock.now), title: 'Lembrete' }) }, 'player');
    expect(ev.ok).toBe(true);
  });
});

describe('Formulários, lembretes e calendário escolar ajustado', () => {
  it('recorrência anual e estações sobrevivem à edição (ida e volta pelo formulário)', () => {
    const sim = makeSim();
    const form = { ...defaultRoutineForm('meditation'), name: 'Retiro de inverno', pattern: 'yearly' as const, yearMonth: 12, yearDay: 26, seasons: ['winter' as const] };
    const created = executeTimeCommand(sim.time, { type: 'create-routine', operationId: opId('ui'), characterId: HERO, routine: routineInputFromForm(form) }, 'player');
    if (!created.ok) throw new Error(created.message);
    const r = created.time.routines.at(-1);
    if (!r) throw new Error('rotina ausente');
    expect(r.recurrence).toEqual({ pattern: { kind: 'yearly', month: 12, day: 26 }, academic: 'any', seasons: ['winter'] });
    const back = routineFormFrom(r);
    expect(back).toMatchObject({ pattern: 'yearly', yearMonth: 12, yearDay: 26, seasons: ['winter'] });
    expect(routineInputFromForm(back, r.objectives).recurrence).toEqual(r.recurrence);
    const edited = executeTimeCommand(created.time, { type: 'update-routine', operationId: opId('ui'), routineId: r.id, patch: routineInputFromForm({ ...back, durationMinutes: 50 }, r.objectives) }, 'player');
    expect(edited.ok && edited.time.routines.at(-1)?.recurrence).toEqual(r.recurrence);
  });

  it('editar substitui só o objetivo principal; alcançados, de projeto e adicionais são preservados', () => {
    const o = (id: string, kind: 'hours' | 'attribute' | 'project-stage', target: string, value: number, reached = false) =>
      ({ id, label: id, kind, target, value, reached, reachedAt: reached ? 100 : null, onReached: 'continue' as const });
    const existing = [o('o-old', 'hours', 'hours', 5, true), o('o-main', 'hours', 'hours', 10), o('o-proj', 'project-stage', 'p1', 1), o('o-extra', 'attribute', 'intelligence', 20)];
    const form = { ...defaultRoutineForm('meditation'), name: 'Meditar', objectiveKind: 'hours' as const, objectiveTarget: 'hours', objectiveValue: 25 };
    const created = executeTimeCommand(makeSim().time, { type: 'create-routine', operationId: opId('ui'), characterId: HERO, routine: routineInputFromForm(form) }, 'player');
    const r = created.ok ? created.time.routines.at(-1) : undefined;
    if (!r) throw new Error('rotina ausente');
    // O formulário mostra o objetivo principal (o primeiro não alcançado que não é etapa de projeto).
    expect(routineFormFrom({ ...r, objectives: existing })).toMatchObject({ objectiveKind: 'hours', objectiveValue: 10 });
    const same = routineInputFromForm(form, existing).objectives;
    expect(same.map((x) => x.id)).toEqual(['o-old', 'o-proj', 'o-extra', 'o-main']);
    expect(same.find((x) => x.id === 'o-main')).toMatchObject({ value: 25, label: '25 horas dedicadas', reached: false });
    expect(routineInputFromForm({ ...form, objectiveKind: 'none' }, existing).objectives.map((x) => x.id)).toEqual(['o-old', 'o-proj', 'o-extra']);
    const other = routineInputFromForm({ ...form, objectiveKind: 'attribute', objectiveTarget: 'charisma', objectiveValue: 30 }, existing).objectives;
    expect(other.map((x) => x.id)).toEqual(['o-old', 'o-proj', 'o-extra', 'obj-attribute-4']);
  });

  it('lembretes do jogador: próximos, cancelados e acontecimentos de outras origens fora da lista', () => {
    const sim = makeSim();
    const now = sim.time.clock.now;
    let t = tcmd(sim.time, { type: 'schedule-event', event: reminderEventFromForm({ ...defaultReminderForm(now), title: 'Comprar pena' }), origin: 'player' }).time;
    t = tcmd(t, { type: 'schedule-event', event: { kind: 'historical', title: 'Notícia do Profeta', at: now + 600, relevance: 'informative' }, origin: 'historical' }).time;
    const rows = reminderRows(withTime(sim, t));
    expect(rows.upcoming.map((r) => r.title)).toEqual(['Comprar pena']);
    expect(rows.upcoming[0]).toMatchObject({ statusLabel: 'Agendado', canCancel: true });
    t = tcmd(t, { type: 'cancel-event', eventId: rows.upcoming[0]?.id, reason: 'Cancelado pelo jogador' }).time;
    const after = reminderRows(withTime(sim, t));
    expect(after.upcoming).toHaveLength(0);
    expect(after.history[0]).toMatchObject({ title: 'Comprar pena', statusLabel: 'Cancelado', canCancel: false });
  });

  it('calendário escolar: o motor recusa datas canônicas, fora do ano letivo, invertidas, duplicadas ou falsamente canônicas', () => {
    const sim = makeSim();
    const set = (calendar: unknown) => executeTimeCommand(sim.time, { type: 'set-academic-calendar', operationId: opId('ui'), calendar }, 'player');
    const d = (year: number, month: number, day: number) => ({ year, month, day });
    expect(set(academicCalendarWithPeriod(sim, 1991, 'term1-1991', d(1991, 12, 28), d(1991, 12, 20)))).toMatchObject({ ok: false, code: 'invalid-calendar' });
    expect(set(academicCalendarWithPeriod(sim, 1991, 'term1-1991', d(1991, 8, 30), d(1991, 12, 20)))).toMatchObject({ ok: false, code: 'invalid-calendar' });
    expect(set(academicCalendarWithPeriod(sim, 1991, 'summer-1991', d(1992, 7, 1), d(1992, 9, 2)))).toMatchObject({ ok: false, code: 'invalid-calendar' });
    const canon = set(academicCalendarWithPeriod(sim, 1991, 'start-1991', d(1991, 9, 2), d(1991, 9, 2)));
    expect(canon).toMatchObject({ ok: false, code: 'invalid-calendar' });
    expect(!canon.ok && canon.message).toMatch(/canônicas/);
    const template = academicTemplateFor(sim, 1991);
    if (!template) throw new Error('sem modelo');
    expect(set({ ...template, periods: template.periods.map((p) => (p.id === 'christmas-1991' ? { ...p, certainty: 'canon' } : p)) })).toMatchObject({ ok: false, code: 'invalid-calendar' });
    expect(set({ ...template, periods: template.periods.filter((p) => p.id !== 'start-1991') })).toMatchObject({ ok: false, code: 'invalid-calendar' });
    expect(set({ ...template, periods: [...template.periods, template.periods[1]] })).toMatchObject({ ok: false, code: 'invalid-calendar' });
    expect(set({ ...template, periods: [] })).toMatchObject({ ok: false });
    expect(academicCalendarWithPeriod(sim, 1991, 'inexistente', d(1991, 9, 2), d(1991, 9, 3))).toBeNull();
    expect(academicCalendarWithPeriod(makeSim({ school: false }), 1991, 'term1-1991', d(1991, 9, 2), d(1991, 12, 18))).toBeNull();
    // Nada foi gravado pelas tentativas recusadas.
    expect(sim.time.academicOverrides).toEqual([]);
  });

  it('ajuste válido aparece como "Ajustada"; restaurar volta ao modelo; a nota não se repete', () => {
    const sim = makeSim();
    const d = (year: number, month: number, day: number) => ({ year, month, day });
    const t1 = tcmd(sim.time, { type: 'set-academic-calendar', calendar: academicCalendarWithPeriod(sim, 1991, 'term1-1991', d(1991, 9, 2), d(1991, 12, 18)) }).time;
    const sim1 = withTime(sim, t1);
    const v = academicCalendarView(sim1);
    expect(v?.customized).toBe(true);
    const term1 = v?.periods.find((p) => p.id === 'term1-1991');
    expect(term1).toMatchObject({ adjusted: true, editable: true, range: '02/09/1991 – 18/12/1991' });
    expect(term1?.note.match(/Ajustada nesta campanha\./g)).toHaveLength(1);
    expect(v?.periods.find((p) => p.id === 'start-1991')).toMatchObject({ editable: false, adjusted: false, certainty: 'canon' });
    const again = academicCalendarWithPeriod(sim1, 1991, 'term1-1991', d(1991, 9, 2), d(1991, 12, 17));
    expect(again?.periods.find((p) => p.id === 'term1-1991')?.note.match(/Ajustada nesta campanha\./g)).toHaveLength(1);
    const t2 = tcmd(t1, { type: 'set-academic-calendar', calendar: academicTemplateFor(sim1, 1991) }).time;
    const v2 = academicCalendarView(withTime(sim, t2));
    expect(v2?.customized).toBe(false);
    expect(v2?.periods.every((p) => !p.adjusted)).toBe(true);
  });
});

describe('Relatórios e avanço', () => {
  it('relatório: contribuições somam exatamente o ganho de cada atributo; consolidação identificada', () => {
    const sim = advance(makeSim({ template: 'multidisciplinary', school: false }), { kind: 'duration', amount: 3, unit: 'month' });
    const v = reportView(sim, undefined, 'detailed');
    expect(v?.statusLabel).toBe('Concluído');
    for (const a of v?.attributes ?? []) expect(a.contributions.reduce((s, c) => s + c.units, 0)).toBe(a.deltaUnits);
    // Modo resumido (padrão escolhido no avanço): só as 3 maiores origens; o omitido é contado, não perdido.
    const brief = reportView(sim);
    expect(brief?.detail).toBe('summary');
    expect(brief?.hidden.contributions).toBe((v?.attributes ?? []).reduce((s, a) => s + Math.max(0, a.contributions.length - 3), 0));
    for (const a of brief?.attributes ?? []) expect(a.contributions.length).toBeLessThanOrEqual(3);
    const all = (v?.attributes ?? []).flatMap((a) => a.contributions);
    expect(all.some((c) => c.consolidation && c.label.endsWith('(consolidação)'))).toBe(true);
    expect(v?.hours[0]?.label).toBe('Sono');
    expect(summaryRows(sim.time).length).toBeGreaterThan(0);
    const chart = seriesChart(sim.time, 'total', 2);
    expect(chart.points.length).toBeLessThanOrEqual(3);
    expect(ATTRIBUTE_IDS).toContain('intelligence');
  });

  it('linha do tempo filtra por categoria e por marcos', () => {
    const sim = makeSim({ template: 'multidisciplinary' });
    const t = tcmd(sim.time, { type: 'set-routine-status', routineId: 't-0', status: 'abandoned' }).time;
    const changes = timelineView(t, { category: 'routine-change', milestonesOnly: false });
    expect(changes.rows.every((r) => r.category === 'routine-change')).toBe(true);
    const marcos = timelineView(t, { category: 'all', milestonesOnly: true });
    expect(marcos.rows.map((r) => r.text)).toEqual(['Rotina abandonada definitivamente: Estudo teórico']);
  });

  it('prévia do destino: confirmação acima de 30 dias, limite superior e destinos inválidos', () => {
    const sim = makeSim();
    const week = previewAdvance(sim, { kind: 'duration', amount: 1, unit: 'week' });
    expect(week).toMatchObject({ ok: true, needsConfirm: false, days: 7, atLabel: '27 de agosto de 1991, 08:00' });
    expect(previewAdvance(sim, { kind: 'duration', amount: 1, unit: 'month' })).toMatchObject({ ok: true, needsConfirm: true, days: 31 });
    expect(previewAdvance(sim, { kind: 'next-goal', maxYears: 5 })).toMatchObject({ ok: true, upperBound: true });
    expect(previewAdvance(sim, { kind: 'until', at: sim.time.clock.now - 60 })).toEqual({ ok: false, message: 'O destino precisa estar no futuro.' });
  });

  it('prévia de "próxima atividade" segue a opção "manter as rotinas" (a mesma resolução do avanço real)', () => {
    // 9:05, depois do café: com rotinas, o próximo item é o estudo das 10:00; sem rotinas, o almoço das 12:30.
    const sim = advance(makeSim({ template: 'balanced-student', school: false }), { kind: 'until', at: toWorldMinute({ year: 1991, month: 8, day: 20, hour: 9, minute: 5 }) });
    const withRoutines = previewAdvance(sim, { kind: 'next-activity' }, { keepRoutines: true });
    const without = previewAdvance(sim, { kind: 'next-activity' }, { keepRoutines: false });
    if (!withRoutines.ok || !without.ok) throw new Error('prévia recusada');
    expect(withRoutines.atLabel).toBe('20 de agosto de 1991, 10:00');
    expect(without.atLabel).toBe('20 de agosto de 1991, 12:30');
    const real = runAdvance(sim, req({ kind: 'next-activity' }, { keepRoutines: false }));
    expect(real.ok && real.sim.time.clock.now).toBe(without.at);
    expect(previewAdvance(sim, { kind: 'next-appointment' })).toEqual({ ok: false, message: 'Nenhum compromisso marcado à frente.' });
  });

  it('decisão obrigatória: avanço interrompido, continuar bloqueado até a escolha', () => {
    const sim0 = makeSim();
    const t = tcmd(sim0.time, {
      type: 'schedule-event',
      event: { kind: 'personal', title: 'Convite', at: sim0.time.clock.now + 120, relevance: 'important', effect: { kind: 'decision', prompt: 'Aceitar o convite?', required: true, options: [{ id: 'sim', label: 'Aceitar', irreversible: false }, { id: 'nao', label: 'Recusar', irreversible: true }] } },
    }).time;
    const sim = advance(withTime(sim0, t), { kind: 'duration', amount: 1, unit: 'day' });
    const st = advanceStatusView(sim);
    expect(st).toMatchObject({ status: 'interrupted', canContinue: false });
    expect(st?.continueBlocked).toMatch(/Resolva a decisão pendente/);
    const d = openDecisions(sim);
    expect(d[0]).toMatchObject({ prompt: 'Aceitar o convite?', required: true, event: 'Convite' });
    expect(d[0]?.options.map((o) => o.irreversible)).toEqual([false, true]);
    expect(previewAdvance(sim, { kind: 'duration', amount: 1, unit: 'day' })).toMatchObject({ ok: true, blocked: 'Decisão obrigatória pendente: Aceitar o convite?' });
    // Resolvida a decisão, a interface libera "Continuar avanço" (mesma regra do motor).
    const decided = withTime(sim, tcmd(sim.time, { type: 'resolve-decision', decisionId: d[0]?.id, choiceId: 'sim' }).time);
    expect(advanceStatusView(decided)).toMatchObject({ status: 'interrupted', canContinue: true, continueBlocked: null });
    expect(previewAdvance(decided, { kind: 'duration', amount: 1, unit: 'day' })).toMatchObject({ ok: true, blocked: null });
    // Interrupção por erro de processamento não pode continuar.
    const op = decided.time.advance;
    if (!op?.interruption) throw new Error('sem interrupção');
    const failed = withTime(decided, { ...decided.time, advance: { ...op, interruption: { ...op.interruption, category: 'error', canContinue: false } } });
    expect(advanceStatusView(failed)).toMatchObject({ canContinue: false, continueBlocked: 'Este avanço não pode continuar; inicie um novo.' });
  });

  it('perfil: despertar, sono pela idade e transportes futuros indisponíveis', () => {
    const v = profileView(makeSim());
    expect(v.wakeLabel).toBe('07:00');
    expect(v.sleepNeedLabel).toBe('10 h (pela idade)');
    expect(v.transports.find((x) => x.id === 'apparition')).toMatchObject({ implemented: false, enabled: false, futureStage: 17 });
    expect(v.transports.find((x) => x.id === 'hogwarts-express')).toMatchObject({ always: true, enabled: true });
  });

  it('a apresentação nunca altera o estado', () => {
    const sim = makeSim({ template: 'balanced-student' });
    const before = JSON.stringify(sim.time);
    dayAgendaView(sim, dayIndexOf(sim.time.clock.now));
    dayAgendaView(sim, dayIndexOf(sim.time.clock.now) + 2);
    monthView(sim, 1991, 12);
    academicCalendarView(sim);
    routineGroups(sim);
    previewAdvance(sim, { kind: 'next-activity' });
    clockView(sim);
    expect(JSON.stringify(sim.time)).toBe(before);
    expect(minuteOfDate({ year: 1991, month: 8, day: 20 }, 8)).toBe(sim.time.clock.now);
  });
});
