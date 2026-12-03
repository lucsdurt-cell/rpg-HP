/**
 * Etapa 4E — avanços do tempo: destinos, cancelamento, retomada após fechar o navegador,
 * idempotência, equivalência entre modos (blocos agrupados × semanas × dias × 15 min),
 * relatórios e agregação do histórico, persistência/migração e execução fora da thread principal.
 */
import { afterEach, describe, expect, it, vi } from 'vitest';
import { ATTRIBUTE_IDS } from '@/types/creationEnums';
import { TimeAdvanceRules } from '@/data/rules/timeRules';
import {
  cancelAdvance, continueAdvance, nextActivityStart, profileOf, recoverAfterReload, runAdvance, startAdvance, stepAdvance, type TimeSim,
} from '@/engine/time/advance';
import { addDuration } from '@/engine/time/duration';
import { dateOf, formatMinute, minuteOfDate, toWorldMinute } from '@/engine/time/calendar';
import { attrVector } from '@/engine/time/ledger';
import { applySim, simFromCampaign } from '@/engine/time/campaignTime';
import { applyPreset, createDefaultDraft } from '@/engine/creation/defaults';
import { buildCampaign } from '@/engine/creation/buildCampaign';
import { migrateCampaignEnvelope } from '@/services/storage/campaignMigrations';
import { runAdvanceInBackground, type Checkpoint } from '@/services/time/advanceRunner';
import { campaignSchema } from '@/services/validation/creationSchemas';
import { timeStateSchema, type TimeState } from '@/services/validation/timeSchemas';
import { addRoutines, advance, BIRTH_ADULT, HERO, makeSim, req, spec, tcmd, withTime } from './timeHelpers';

const H = 60;
const DAY = 1440;
const ADULT = { birthDate: BIRTH_ADULT, school: false } as const;
/**
 * Adulto muito desenvolvido (atributos 150): o ganho semanal relativo fica abaixo da tolerância
 * de extrapolação (0,5% por bloco) e os blocos agrupados entram em ação. Em personagens que ainda
 * crescem depressa, cada semana é registrada como um bloco real (sem extrapolação).
 */
const VETERAN = { ...ADULT, character: { initial: Object.fromEntries(ATTRIBUTE_IDS.map((a) => [a, 5])), current: Object.fromEntries(ATTRIBUTE_IDS.map((a) => [a, 150])) } };
const at = (y: number, month: number, day: number, hour = 0, minute = 0) => toWorldMinute({ year: y, month, day, hour, minute });

/** Executa passos até o avanço sair de "em execução". */
function drain(sim0: TimeSim): TimeSim {
  let sim = sim0;
  for (let i = 0; i < 1_000_000 && sim.time.advance?.status === 'running'; i++) {
    const out = stepAdvance(sim);
    sim = out.sim;
    if (out.error) throw new Error(out.error);
  }
  return sim;
}

function campaignFixture() {
  const d = applyPreset(createDefaultDraft('TEMPO-4'), 'zero-to-unlimited');
  const r = buildCampaign({ ...d, identity: { ...d.identity, firstName: 'Teste', lastName: 'Tempo' } }, { now: new Date('2026-12-03T12:00:00Z') });
  if (!r.ok) throw new Error(JSON.stringify(r.issues));
  return r.campaign;
}

const relDiff = (a: number, b: number) => Math.abs(a - b) / Math.max(1, Math.abs(b));

describe('Destinos de avanço', () => {
  it('duração: minutos exatos, meses pelo calendário (31/jan + 1 mês = 28/fev)', () => {
    const sim = makeSim(ADULT);
    expect(advance(sim, { kind: 'duration', amount: 15, unit: 'minute' }).time.clock.now).toBe(sim.time.clock.now + 15);
    const jan = makeSim({ ...ADULT, start: { year: 1991, month: 1, day: 31 } });
    expect(formatMinute(advance(jan, { kind: 'duration', amount: 1, unit: 'month' }).time.clock.now)).toBe('28 de fevereiro de 1991, 08:00');
  });

  it('até uma data: chega exatamente; recusa passado e pedidos acima do limite', () => {
    const sim = makeSim(ADULT);
    const target = at(1991, 9, 3, 14, 35);
    expect(advance(sim, { kind: 'until', at: target }).time.clock.now).toBe(target);
    expect(runAdvance(sim, req({ kind: 'until', at: sim.time.clock.now - 1 })).message).toBe('O destino precisa estar no futuro.');
    const tooFar = addDuration(sim.time.clock.now, { amount: TimeAdvanceRules.maxYearsPerRequest + 1, unit: 'year' });
    expect(runAdvance(sim, req({ kind: 'until', at: tooFar })).message).toMatch(/Limite de 200 anos/);
  });

  it('próximo período do dia e amanhã (no horário de despertar)', () => {
    const sim = makeSim(ADULT); // 20/08/1991 08:00 (manhã)
    expect(formatMinute(advance(sim, { kind: 'next-period' }).time.clock.now)).toBe('20 de agosto de 1991, 12:00');
    const night = advance(sim, { kind: 'until', at: at(1991, 8, 20, 21, 0) });
    expect(formatMinute(advance(night, { kind: 'next-period' }).time.clock.now)).toBe('21 de agosto de 1991, 00:00');
    expect(formatMinute(advance(sim, { kind: 'tomorrow' }).time.clock.now)).toBe('21 de agosto de 1991, 07:00');
  });

  it('próximo acontecimento: o início do ano letivo do estudante (virtual) — e o avanço é concluído, não interrompido', () => {
    const out = advance(makeSim(), { kind: 'next-event' }, { policy: 'detailed' });
    expect(formatMinute(out.time.clock.now)).toBe('1 de setembro de 1991, 08:00');
    expect(out.time.advance?.status).toBe('completed');
    expect(out.time.timeline.at(-1)?.text).toMatch(/Início do ano letivo/);
  });

  it('próxima atividade: para no início exato da próxima atividade planejada', () => {
    const sim = addRoutines(makeSim(ADULT), [spec({ timing: { kind: 'fixed', start: 10 * H } })]);
    const after = advance(sim, { kind: 'until', at: at(1991, 8, 20, 9, 5) });
    const expected = nextActivityStart(after);
    expect(expected).not.toBeNull();
    const out = advance(after, { kind: 'next-activity' });
    expect(out.time.clock.now).toBe(expected);
    expect(out.time.dayPlan?.segments.some((s) => s.start === expected && s.sourceKind !== 'free')).toBe(true);
  });

  it('próximo compromisso: para no início exato do compromisso; o seguinte vem depois; sem compromisso, recusa', () => {
    const sim0 = makeSim(ADULT);
    expect(runAdvance(sim0, req({ kind: 'next-appointment' })).message).toBe('Nenhum compromisso marcado à frente.');
    const appt = (title: string, start: number) => ({
      type: 'create-appointment', characterId: HERO,
      appointment: { title, category: 'appointment', activityId: 'conversation', start, durationMinutes: 60, locationId: null, priority: 'high', fixed: true, secondary: false, execution: 'auto', interruption: 'routine', intensity: 'light' },
    });
    let sim = withTime(sim0, tcmd(sim0.time, appt('Reunião no Ministério', at(1991, 8, 25, 10))).time);
    sim = withTime(sim, tcmd(sim.time, appt('Consulta no St. Mungus', at(1991, 8, 22, 15))).time); // criado depois, acontece antes
    const first = advance(sim, { kind: 'next-appointment' });
    expect(formatMinute(first.time.clock.now)).toBe('22 de agosto de 1991, 15:00');
    expect(first.time.advance?.status).toBe('completed');
    expect(first.time.appointments.find((a) => a.title === 'Consulta no St. Mungus')?.status).toBe('planned'); // começa agora
    const second = advance(first, { kind: 'next-appointment' });
    expect(formatMinute(second.time.clock.now)).toBe('25 de agosto de 1991, 10:00');
    expect(second.time.appointments.find((a) => a.title === 'Consulta no St. Mungus')?.status).toBe('done');
    // Cancelado não conta: sem outro compromisso à frente, o destino é recusado.
    const id = second.time.appointments.find((a) => a.title === 'Reunião no Ministério')?.id;
    const cancelled = withTime(second, tcmd(second.time, { type: 'set-appointment-status', appointmentId: id, status: 'cancelled' }).time);
    expect(runAdvance(advance(cancelled, { kind: 'duration', amount: 1, unit: 'hour' }), req({ kind: 'next-appointment' })).message).toBe('Nenhum compromisso marcado à frente.');
  });

  it('50 anos: chega à data exata do calendário, idade correta, estado válido e compacto', () => {
    const sim0 = makeSim({ ...ADULT, template: 'multidisciplinary' });
    const out = advance(sim0, { kind: 'duration', amount: 50, unit: 'year' });
    expect(out.time.advance?.status).toBe('completed');
    expect(formatMinute(out.time.clock.now)).toBe('20 de agosto de 2041, 08:00');
    expect(dateOf(out.time.clock.now)).toEqual({ year: 2041, month: 8, day: 20 });
    const parsed = timeStateSchema.safeParse(out.time);
    expect(parsed.success ? 'ok' : parsed.error.issues.slice(0, 3)).toBe('ok');
    expect(JSON.stringify(out.time).length).toBeLessThan(1_000_000);
    // Nascido em 10/05/1960: 81 anos em 20/08/2041 (50 aniversários dentro do avanço).
    expect(out.time.timeline.filter((e) => e.category === 'birthday')).toHaveLength(50);
    expect(out.time.timeline.filter((e) => e.category === 'birthday').at(-1)?.text).toMatch(/81 anos/);
    for (const a of ATTRIBUTE_IDS) {
      const u = out.char.mechanics.attributes[a].units;
      expect(Number.isSafeInteger(u)).toBe(true);
      expect(u).toBeGreaterThanOrEqual(sim0.char.mechanics.attributes[a].units);
    }
  }, 120_000);

  it('próximo objetivo: para no fim exato da sessão que completa o objetivo (não à meia-noite)', () => {
    const sim = addRoutines(makeSim(ADULT), [
      spec({ name: 'Meditação', timing: { kind: 'fixed', start: 10 * H }, objectives: [{ id: 'o1', label: '3 horas', kind: 'hours', target: '', value: 3, reached: false, reachedAt: null, onReached: 'continue' }] }),
    ]);
    const out = advance(sim, { kind: 'next-goal', maxYears: 1 });
    expect(formatMinute(out.time.clock.now)).toBe('22 de agosto de 1991, 11:00');
    expect(out.time.advance?.status).toBe('completed');
    expect(out.time.routines.find((r) => r.id === 'x-1')?.objectives[0]).toMatchObject({ reached: true, reachedAt: at(1991, 8, 22, 11) });
    const rep = out.time.reports.at(-1);
    expect(rep?.events.some((e) => e.text === 'Objetivo alcançado — Meditação: 3 horas')).toBe(true);
  });

  it('próximo importante: ignora o relevante e para no importante', () => {
    let sim = makeSim(ADULT);
    sim = withTime(sim, tcmd(sim.time, { type: 'schedule-event', event: { kind: 'personal', title: 'Carta comum', at: at(1991, 8, 22, 9), relevance: 'relevant' } }).time);
    sim = withTime(sim, tcmd(sim.time, { type: 'schedule-event', event: { kind: 'personal', title: 'Convocação do Ministério', at: at(1991, 8, 25, 9), relevance: 'important' } }).time);
    const out = advance(sim, { kind: 'next-important' });
    expect(formatMinute(out.time.clock.now)).toBe('25 de agosto de 1991, 09:00');
    expect(out.time.advance?.status).toBe('completed');
    expect(out.time.events.every((e) => e.status === 'occurred')).toBe(true);
  });
});

describe('Cancelamento, retomada e idempotência', () => {
  it('cancelar preserva todo o tempo processado e libera novos avanços', () => {
    const sim = makeSim({ ...ADULT, template: 'multidisciplinary' });
    const st = startAdvance(sim, req({ kind: 'duration', amount: 3, unit: 'month' }));
    if (!st.ok) throw new Error(st.message);
    const mid = stepAdvance(st.sim).sim;
    expect(mid.time.advance?.status).toBe('running');
    const cancelled = cancelAdvance(mid);
    expect(cancelled.time.advance).toMatchObject({ status: 'cancelled', processedUntil: mid.time.clock.now });
    expect(cancelled.time.clock.now).toBe(mid.time.clock.now);
    expect(cancelled.char.mechanics.attributes).toEqual(mid.char.mechanics.attributes);
    expect(continueAdvance(cancelled).ok).toBe(false);
    expect(runAdvance(cancelled, req({ kind: 'duration', amount: 1, unit: 'day' })).ok).toBe(true);
  });

  it('navegador fechado no meio: vira interrompido (pode continuar) e o resultado final é o mesmo de um avanço contínuo', () => {
    const sim = makeSim({ ...ADULT, template: 'multidisciplinary' });
    const request = req({ kind: 'duration', amount: 3, unit: 'month' });
    const st = startAdvance(sim, request);
    if (!st.ok) throw new Error(st.message);
    let s = stepAdvance(stepAdvance(st.sim).sim).sim;
    expect(s.time.advance?.status).toBe('running');
    // Ponto de controle salvo (JSON) e página recarregada.
    const saved = JSON.parse(JSON.stringify(s.time)) as TimeState;
    const recovered = recoverAfterReload(saved);
    expect(recovered.advance).toMatchObject({ status: 'interrupted', interruption: { category: 'browser-closed', canContinue: true } });
    expect(recovered.clock.now).toBe(s.time.clock.now);
    const cont = continueAdvance({ ...s, time: recovered });
    if (!cont.ok) throw new Error(cont.message);
    s = drain(cont.sim);
    const straight = runAdvance(sim, request).sim;
    expect(s.time.clock.now).toBe(straight.time.clock.now);
    expect(s.char.mechanics.attributes).toEqual(straight.char.mechanics.attributes);
    expect(s.time.routines.map((r) => r.stats)).toEqual(straight.time.routines.map((r) => r.stats));
  });

  it('o mesmo pedido (mesmo identificador) nunca é processado duas vezes; dois avanços simultâneos são recusados', () => {
    const sim = makeSim(ADULT);
    const request = req({ kind: 'duration', amount: 2, unit: 'day' });
    const first = runAdvance(sim, request);
    expect(first.ok).toBe(true);
    const again = startAdvance(first.sim, request);
    expect(again).toMatchObject({ ok: false, code: 'duplicate-operation' });
    const running = startAdvance(sim, req({ kind: 'duration', amount: 2, unit: 'month' }));
    if (!running.ok) throw new Error(running.message);
    expect(startAdvance(running.sim, req({ kind: 'duration', amount: 1, unit: 'day' }))).toMatchObject({ ok: false, code: 'advance-running' });
    // Comandos de agenda também esperam o avanço terminar.
    const cmd = { type: 'set-routine-status', operationId: 'op-x', routineId: 'basic-1', status: 'paused' };
    expect(running.sim.time.advance?.status).toBe('running');
    expect(tcmdSafe(running.sim.time, cmd)).toBe('advance-running');
  });
});

function tcmdSafe(t: TimeState, cmd: Record<string, unknown>): string | null {
  try {
    tcmd(t, cmd);
    return null;
  } catch (e) {
    return e instanceof Error ? e.message.split(':')[0] ?? null : null;
  }
}

describe('Equivalência entre modos de avanço', () => {
  it('1 dia em passos de 15 min ≡ 1 dia de uma vez (idêntico)', () => {
    const base = makeSim({ ...ADULT, template: 'multidisciplinary' });
    let small = base;
    for (let i = 0; i < 96; i++) small = advance(small, { kind: 'duration', amount: 15, unit: 'minute' });
    const once = advance(base, { kind: 'duration', amount: 1, unit: 'day' });
    expect(small.time.clock.now).toBe(once.time.clock.now);
    expect(small.char.mechanics.attributes).toEqual(once.char.mechanics.attributes);
    expect(small.char.mechanics.vitals).toEqual(once.char.mechanics.vitals);
    expect(small.time.routines.map((r) => r.stats)).toEqual(once.time.routines.map((r) => r.stats));
    expect(profileOf(small.time, HERO)).toEqual(profileOf(once.time, HERO));
  });

  it('26 semanas: dia a dia ≡ semana a semana (idêntico) e o bloco agrupado fica dentro de 1%', () => {
    const base = makeSim({ ...VETERAN, template: 'multidisciplinary' });
    const target = addDuration(base.time.clock.now, { amount: 26, unit: 'week' });
    let daily = base;
    while (daily.time.clock.now < target) daily = advance(daily, { kind: 'duration', amount: 1, unit: 'day' });
    let weekly = base;
    while (weekly.time.clock.now < target) weekly = advance(weekly, { kind: 'duration', amount: 1, unit: 'week' });
    const batched = advance(base, { kind: 'until', at: target });
    expect(batched.time.reports.at(-1)?.batchedWeeks ?? 0).toBeGreaterThan(0);
    expect(weekly.char.mechanics.attributes).toEqual(daily.char.mechanics.attributes);
    expect(weekly.time.routines.map((r) => r.stats)).toEqual(daily.time.routines.map((r) => r.stats));
    for (const a of ATTRIBUTE_IDS) {
      const d = daily.char.mechanics.attributes[a].units;
      expect(relDiff(batched.char.mechanics.attributes[a].units, d)).toBeLessThanOrEqual(TimeAdvanceRules.equivalenceTolerance);
    }
    // Contagens de rotinas (o calendário é o mesmo): idênticas.
    expect(batched.time.routines.map((r) => [r.id, r.stats.done, r.stats.minutes])).toEqual(daily.time.routines.map((r) => [r.id, r.stats.done, r.stats.minutes]));
    expect(batched.time.clock.now).toBe(daily.time.clock.now);
  });

  it('12 avanços mensais ≡ 1 avanço anual (estudante com escola, projeto, compromisso e acontecimento): idêntico', () => {
    let base = makeSim({ template: 'balanced-student' });
    const pj = tcmd(base.time, { type: 'create-project', characterId: HERO, project: { name: 'Diário de estudos', category: 'academic-study', priority: 'normal', stages: [{ label: 'Registro contínuo', requiredMinutes: null }] } });
    base = withTime(base, pj.time);
    const projectId = (pj.result as { id: string }).id;
    base = withTime(base, tcmd(base.time, {
      type: 'create-routine', characterId: HERO,
      routine: { ...spec(), name: 'Diário', description: '', category: 'study', activityId: 'theory-study', timing: { kind: 'fixed', start: 20 * H }, durationMinutes: 30, intensity: 'light', projectIds: [projectId] },
    }).time);
    base = withTime(base, tcmd(base.time, {
      type: 'create-appointment', characterId: HERO,
      appointment: { title: 'Material no Beco Diagonal', category: 'appointment', activityId: 'conversation', start: at(1991, 8, 25, 14), durationMinutes: 120, locationId: null, priority: 'high', fixed: true, secondary: false, execution: 'auto', interruption: 'routine', intensity: 'light' },
    }).time);
    base = withTime(base, tcmd(base.time, { type: 'schedule-event', event: { kind: 'personal', title: 'Carta da família', at: at(1992, 2, 14, 9), relevance: 'relevant', effect: { kind: 'set-flags', flags: { 'carta-recebida': true } } } }).time);

    const yearly = advance(base, { kind: 'duration', amount: 1, unit: 'year' });
    let monthly = base;
    for (let i = 0; i < 12; i++) monthly = advance(monthly, { kind: 'duration', amount: 1, unit: 'month' });
    expect(yearly.time.advance?.status).toBe('completed');
    expect(monthly.time.advance?.status).toBe('completed');

    // Datas, ganhos, custos/fadiga/recuperação, conhecimento, estado do perfil (sono, refeições, local, recursos).
    expect(monthly.time.clock.now).toBe(yearly.time.clock.now);
    expect(formatMinute(yearly.time.clock.now)).toBe('20 de agosto de 1992, 08:00');
    const m = monthly.char.mechanics;
    const y = yearly.char.mechanics;
    expect(m.attributes).toEqual(y.attributes);
    expect(m.vitals).toEqual(y.vitals);
    expect(m.familiarity).toEqual(y.familiarity);
    expect(m.knowledge).toEqual(y.knowledge);
    expect(profileOf(monthly.time, HERO)).toEqual(profileOf(yearly.time, HERO));
    // Rotinas, projetos, compromissos, acontecimentos e condições do mundo.
    expect(monthly.time.routines.map((r) => [r.id, r.status, r.stats])).toEqual(yearly.time.routines.map((r) => [r.id, r.status, r.stats]));
    expect(monthly.time.projects.map((p) => [p.id, p.status, p.investedMinutes])).toEqual(yearly.time.projects.map((p) => [p.id, p.status, p.investedMinutes]));
    expect(yearly.time.projects[0]?.investedMinutes ?? 0).toBeGreaterThan(0);
    expect(monthly.time.appointments.map((a) => a.status)).toEqual(['done']);
    expect(yearly.time.appointments.map((a) => a.status)).toEqual(['done']);
    expect(monthly.time.events.map((e) => [e.id, e.status])).toEqual(yearly.time.events.map((e) => [e.id, e.status]));
    expect(monthly.time.flags).toEqual(yearly.time.flags);
    expect(yearly.time.flags['carta-recebida']).toBe(true);
    // Marcos do histórico (aniversário, ano letivo, exames…) e amostras mensais: os mesmos, nas mesmas datas.
    const marks = (s: TimeSim) => s.time.timeline.filter((e) => e.milestone && e.category !== 'advance').map((e) => [e.at, e.category, e.text]);
    expect(marks(monthly)).toEqual(marks(yearly));
    expect(monthly.time.series).toEqual(yearly.time.series);
    // Totais do histórico agregado: mesmo tempo e mesmos ganhos (a divisão em relatórios é que muda).
    const totals = (s: TimeSim) => s.time.summaries.reduce(
      (acc, x) => ({
        minutes: acc.minutes + Object.values(x.minutesByBucket).reduce((a: number, v) => a + (v ?? 0), 0),
        gains: acc.gains + Object.values(x.gainsUnits).reduce((a: number, v) => a + (v ?? 0), 0),
      }),
      { minutes: 0, gains: 0 },
    );
    expect(totals(monthly)).toEqual(totals(yearly));
    expect(monthly.time.reports.length - base.time.reports.length).toBe(12);
    expect(yearly.time.reports.length - base.time.reports.length).toBe(1);
  });

  it('determinismo: o mesmo avanço longo produz exatamente o mesmo estado', () => {
    const run = () => advance(makeSim({ template: 'balanced-student' }), { kind: 'duration', amount: 3, unit: 'year' }, { operationId: 'adv-deterministico' });
    const a = run();
    const b = run();
    expect(JSON.stringify(a.time)).toBe(JSON.stringify(b.time));
    expect(JSON.stringify(a.char.mechanics)).toBe(JSON.stringify(b.char.mechanics));
  });
});

describe('Relatórios e agregação do histórico', () => {
  it('relatório de 1 ano: ganhos por atividade somam exatamente a variação real, mesmo com blocos agrupados', () => {
    const sim = makeSim({ ...VETERAN, template: 'multidisciplinary' });
    const out = advance(sim, { kind: 'duration', amount: 1, unit: 'year' });
    const rep = out.time.reports.at(-1);
    if (!rep) throw new Error('sem relatório');
    expect(rep).toMatchObject({ status: 'complete', end: out.time.clock.now, requestedEnd: out.time.clock.now });
    expect(rep.batchedWeeks).toBeGreaterThan(0);
    expect(rep.blocks).toBeGreaterThan(0);
    expect(rep.attrEnd).toEqual(attrVector(out.char.mechanics));
    ATTRIBUTE_IDS.forEach((a, i) => {
      const sum = Object.values(rep.contributions[a] ?? {}).reduce((x, y) => x + y, 0);
      expect(sum).toBe((rep.attrEnd[i] ?? 0) - (rep.attrStart[i] ?? 0));
    });
    // Linhas de rotina do relatório = variação real dos contadores das rotinas.
    for (const r of out.time.routines) {
      const before = sim.time.routines.find((x) => x.id === r.id)?.stats.done ?? 0;
      expect(rep.routines[r.id]?.done ?? 0).toBe(r.stats.done - before);
    }
  });

  it('10 anos: histórico limitado e compactado sem perder totais nem marcos', () => {
    const sim = makeSim({ ...VETERAN, template: 'multidisciplinary' });
    const out = advance(sim, { kind: 'duration', amount: 10, unit: 'year' });
    const t = out.time;
    const rep = t.reports.at(-1);
    if (!rep) throw new Error('sem relatório');
    expect(t.timeline.length).toBeLessThanOrEqual(400);
    expect(t.summaries.length).toBeLessThanOrEqual(240);
    expect(t.series.length).toBeGreaterThan(30);
    // Totais preservados: resumos (dias/meses/anos) + dia corrente = tempo do relatório.
    const totals: Record<string, number> = {};
    for (const s of t.summaries) for (const [k, v] of Object.entries(s.minutesByBucket)) totals[k] = (totals[k] ?? 0) + (v ?? 0);
    for (const [k, v] of Object.entries(t.dayLog.minutesByBucket)) totals[k] = (totals[k] ?? 0) + (v ?? 0);
    expect(totals).toEqual(rep.minutesByBucket);
    // Ganhos preservados: soma dos resumos + dia corrente = variação real.
    const gains: Record<string, number> = {};
    for (const s of t.summaries) for (const [k, v] of Object.entries(s.gainsUnits)) gains[k] = (gains[k] ?? 0) + (v ?? 0);
    for (const [k, v] of Object.entries(t.dayLog.gainsUnits)) gains[k] = (gains[k] ?? 0) + (v ?? 0);
    ATTRIBUTE_IDS.forEach((a, i) => expect(gains[a] ?? 0).toBe((rep.attrEnd[i] ?? 0) - (rep.attrStart[i] ?? 0)));
    // Série mensal em ordem e sem quedas (o treino não desfaz ganhos).
    for (let i = 1; i < t.series.length; i++) {
      const prev = t.series[i - 1];
      const cur = t.series[i];
      if (!prev || !cur) continue;
      expect(cur.at).toBeGreaterThan(prev.at);
      cur.v.forEach((v, j) => expect(v).toBeGreaterThanOrEqual(prev.v[j] ?? 0));
    }
    // Marcos nunca são descartados primeiro: os 10 aniversários continuam no histórico.
    expect(t.timeline.filter((e) => e.category === 'birthday')).toHaveLength(10);
  });

  it('guarda no máximo 30 relatórios (os mais recentes)', () => {
    let sim = makeSim(ADULT);
    for (let i = 0; i < 35; i++) sim = advance(sim, { kind: 'duration', amount: 1, unit: 'hour' });
    expect(sim.time.reports).toHaveLength(30);
    expect(sim.time.reports.at(-1)?.end).toBe(sim.time.clock.now);
  });
});

describe('Persistência', () => {
  it('após um uso longo e variado, o estado temporal continua válido e sobrevive a JSON sem perdas', () => {
    let sim = makeSim({ template: 'balanced-student' });
    const pj = tcmd(sim.time, { type: 'create-project', characterId: HERO, project: { name: 'Herbário', category: 'academic-study', priority: 'normal', stages: [{ label: 'Coleta', requiredMinutes: 600 }] } });
    sim = withTime(sim, pj.time);
    const projectId = (pj.result as { id: string }).id;
    sim = withTime(sim, tcmd(sim.time, { type: 'link-project', routineId: 't-2', projectId, linked: true }).time);
    sim = withTime(sim, tcmd(sim.time, { type: 'schedule-event', event: { kind: 'personal', title: 'Visita', at: at(1992, 1, 10, 15), relevance: 'informative' } }).time);
    sim = advance(sim, { kind: 'duration', amount: 2, unit: 'year' });
    const parsed = timeStateSchema.safeParse(sim.time);
    expect(parsed.success ? 'ok' : parsed.error.issues.slice(0, 3)).toBe('ok');
    expect(JSON.parse(JSON.stringify(sim.time))).toEqual(sim.time);
    expect(sim.time.projects[0]?.status).toBe('completed');
  });

  it('migração v2 → v3: relógio na data do mundo (8h), só necessidades básicas, mecânica preservada', () => {
    const v3 = campaignFixture();
    const { time: _drop, ...state } = v3.state;
    void _drop;
    const v2 = JSON.parse(JSON.stringify({ ...v3, schemaVersion: 2, state: { ...state, protagonist: { ...state.protagonist, schemaVersion: 2 } } })) as unknown;
    const res = migrateCampaignEnvelope(2, v2);
    expect(res.migratedFrom).toBe(2);
    const c = res.campaign;
    if (!c) throw new Error(res.error);
    expect(c.state.time.clock.now).toBe(minuteOfDate(v3.world.currentDate, 8, 0));
    expect(c.state.time.routines.length).toBeGreaterThan(0);
    expect(c.state.time.routines.every((r) => r.basic)).toBe(true);
    expect([c.state.time.appointments, c.state.time.projects, c.state.time.events, c.state.time.timeline, c.state.time.reports]).toEqual([[], [], [], [], []]);
    expect(c.state.mechanics).toEqual(v3.state.mechanics);
  });

  it('campanha real: o avanço mantém world.currentDate derivado do relógio e a campanha válida', () => {
    const c0 = campaignFixture();
    const sim = simFromCampaign(c0);
    const out = advance(sim, { kind: 'duration', amount: 400, unit: 'day' });
    const c1 = applySim(c0, out.time, out.char.mechanics);
    expect(c1.world.currentDate).toEqual(dateOf(out.time.clock.now));
    const parsed = campaignSchema.safeParse(c1);
    expect(parsed.success ? 'ok' : parsed.error.issues.slice(0, 3)).toBe('ok');
  });
});

describe('Execução fora do fluxo da interface', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('sem Web Worker, roda na thread principal com pontos de controle e o MESMO resultado', async () => {
    const sim = makeSim({ ...ADULT, template: 'multidisciplinary' });
    const request = req({ kind: 'duration', amount: 2, unit: 'month' });
    const st = startAdvance(sim, request);
    if (!st.ok) throw new Error(st.message);
    const cps: Checkpoint[] = [];
    const handle = runAdvanceInBackground(st.sim, (c) => cps.push(c), true);
    expect(handle.via()).toBe('main-thread');
    await expect(handle.finished).resolves.toEqual({ ok: true, message: '', via: 'main-thread' });
    expect(cps.length).toBeGreaterThan(1);
    for (let i = 1; i < cps.length; i++) expect(cps[i]?.progress ?? 0).toBeGreaterThanOrEqual(cps[i - 1]?.progress ?? 0);
    const last = cps.at(-1);
    expect(last?.done).toBe(true);
    const direct = runAdvance(sim, request).sim;
    expect(last?.time).toEqual(direct.time);
    expect(last?.mechanics).toEqual(direct.char.mechanics);
  });

  it('cancelamento é atendido no próximo ponto seguro', async () => {
    const sim = makeSim({ ...ADULT, template: 'multidisciplinary' });
    const st = startAdvance(sim, req({ kind: 'duration', amount: 1, unit: 'year' }));
    if (!st.ok) throw new Error(st.message);
    const cps: Checkpoint[] = [];
    const handle = runAdvanceInBackground(st.sim, (c) => cps.push(c), false);
    handle.cancel();
    await expect(handle.finished).resolves.toMatchObject({ ok: true, message: 'cancelled' });
    const last = cps.at(-1);
    expect(last?.time.advance?.status).toBe('cancelled');
    expect(last?.time.clock.now ?? 0).toBeGreaterThan(sim.time.clock.now);
    expect(last?.time.clock.now ?? Infinity).toBeLessThan(st.sim.time.advance?.target ?? 0);
  });

  it('worker que falha: continua na thread principal a partir do último ponto de controle', async () => {
    class BrokenWorker {
      onmessage: ((e: MessageEvent) => void) | null = null;
      onerror: ((e: Event) => void) | null = null;
      postMessage() {
        setTimeout(() => this.onerror?.(new Event('error')), 0);
      }
      terminate() {}
    }
    vi.stubGlobal('Worker', BrokenWorker);
    const sim = makeSim(ADULT);
    const st = startAdvance(sim, req({ kind: 'duration', amount: 3, unit: 'day' }));
    if (!st.ok) throw new Error(st.message);
    const cps: Checkpoint[] = [];
    const handle = runAdvanceInBackground(st.sim, (c) => cps.push(c), true);
    expect(handle.via()).toBe('worker');
    await expect(handle.finished).resolves.toMatchObject({ ok: true, via: 'main-thread' });
    expect(handle.via()).toBe('main-thread');
    expect(cps.at(-1)?.time.clock.now).toBe(st.sim.time.advance?.target);
  });
});

describe('Ritmo de processamento', () => {
  it('avanços longos usam blocos agrupados (poucos comandos por ano)', () => {
    const out = advance(makeSim({ ...VETERAN, template: 'multidisciplinary' }), { kind: 'duration', amount: 1, unit: 'year' });
    const rep = out.time.reports.at(-1);
    // Um ano = 365 dias; com blocos agrupados o motor recebe bem menos comandos que um por dia.
    expect(rep?.blocks ?? 999).toBeLessThan(200);
    expect(DAY).toBe(1440);
  });
});
