/**
 * Etapa 4D — fila de acontecimentos, visibilidade (sem spoilers), dependências, pré-requisitos,
 * decisões, expiração, compromissos e políticas de interrupção.
 */
import { describe, expect, it } from 'vitest';
import { continueAdvance, continueBlockReason, profileOf, runAdvance, stepAdvance, type TimeSim } from '@/engine/time/advance';
import { formatMinute, minuteOfDate, toWorldMinute } from '@/engine/time/calendar';
import { executeTimeCommand } from '@/engine/time/commands';
import { displayTitle, findDependencyCycle, queueBetween, shouldStop, sortQueue, virtualEvents, type QueueEvent } from '@/engine/time/events';
import type { ScheduledEvent } from '@/services/validation/timeSchemas';
import { advance, BIRTH_ADULT, HERO, makeSim, opId, req, tcmd, withTime } from './timeHelpers';

const ADULT = { birthDate: BIRTH_ADULT, school: false } as const;
const at = (month: number, day: number, hour = 12, minute = 0) => toWorldMinute({ year: 1991, month, day, hour, minute });

function schedule(sim: TimeSim, event: Record<string, unknown>): { sim: TimeSim; id: string } {
  const out = tcmd(sim.time, { type: 'schedule-event', event: { kind: 'personal', relevance: 'relevant', ...event } });
  return { sim: withTime(sim, out.time), id: (out.result as ScheduledEvent).id };
}
const eventById = (sim: TimeSim, id: string) => sim.time.events.find((e) => e.id === id);

describe('Acontecimentos virtuais (derivados, nunca gravados)', () => {
  it('gera aniversários e marcos acadêmicos do estudante sem gravar nada no estado', () => {
    const sim = makeSim();
    const p = profileOf(sim.time, HERO);
    const year = virtualEvents(sim.time, p, sim.tc, minuteOfDate({ year: 1991, month: 8, day: 20 }), minuteOfDate({ year: 1992, month: 8, day: 20 }));
    const titles = year.map((e) => `${formatMinute(e.at)} ${e.title}`);
    expect(titles).toContain('1 de setembro de 1991, 08:00 Início do ano letivo (Expresso de Hogwarts) — 1º ano');
    expect(titles).toContain('1 de março de 1992, 00:00 Aniversário de 12 anos');
    expect(titles.some((t) => t.startsWith('1 de junho de 1992, 09:00 Exames de fim de ano'))).toBe(true);
    expect(year.every((e) => e.virtual)).toBe(true);
    expect(sim.time.events).toHaveLength(0);
  });

  it('adultos fora da escola só têm aniversários', () => {
    const sim = makeSim(ADULT);
    const list = virtualEvents(sim.time, profileOf(sim.time, HERO), sim.tc, minuteOfDate({ year: 1991, month: 8, day: 20 }), minuteOfDate({ year: 1993, month: 8, day: 20 }));
    expect(list.map((e) => e.kind)).toEqual(['birthday', 'birthday']);
  });
});

describe('Ordem determinística no mesmo instante', () => {
  const ev = (id: string, o: Partial<QueueEvent> = {}): QueueEvent => ({
    id, kind: 'personal', title: id, publicTitle: '', at: 100, locationId: null, participants: [], priority: 0, relevance: 'relevant', prerequisites: [], dependencies: [],
    status: 'scheduled', statusReason: '', visibility: 'public', interruption: 'policy', expiresAfterMinutes: null, origin: 'test', effect: { kind: 'none' }, virtual: false, ...o,
  });
  it('dependências antes, depois prioridade maior, depois identificador', () => {
    const list = [ev('c'), ev('b', { priority: 5 }), ev('a', { dependencies: ['z'] }), ev('z'), ev('early', { at: 50 })];
    expect(sortQueue(list).map((e) => e.id)).toEqual(['early', 'b', 'c', 'z', 'a']);
  });
  it('detecta ciclos de dependência', () => {
    expect(findDependencyCycle([ev('a', { dependencies: ['b'] }), ev('b', { dependencies: ['c'] }), ev('c', { dependencies: ['a'] })])).toEqual(['a', 'b', 'c', 'a']);
    expect(findDependencyCycle([ev('a', { dependencies: ['b'] }), ev('b')])).toBeNull();
  });
  it('a criação recusa dependências inexistentes (um evento não pode depender de si mesmo)', () => {
    const t = makeSim().time;
    const out = executeTimeCommand(t, { type: 'schedule-event', operationId: opId(), event: { kind: 'personal', title: 'X', at: t.clock.now + 60, relevance: 'relevant', dependencies: [`ev-${t.seq + 1}`] } });
    expect(out).toMatchObject({ ok: false, code: 'unknown-dependency' });
  });
});

describe('Visibilidade sem spoilers', () => {
  it('oculto não aparece ao jogador; parcial mostra só o título público; administração vê tudo', () => {
    let sim = makeSim(ADULT);
    sim = schedule(sim, { title: 'Ataque surpresa', visibility: 'hidden', at: at(8, 25) }).sim;
    sim = schedule(sim, { title: 'Carta do Ministério sobre o julgamento', publicTitle: 'Uma carta oficial', visibility: 'partial', at: at(8, 26) }).sim;
    const q = executeTimeCommand(sim.time, { type: 'query-time', topic: 'events' });
    expect(q.ok && JSON.stringify(q.result)).not.toMatch(/Ataque surpresa|julgamento/);
    expect(q.ok && JSON.stringify(q.result)).toMatch(/Uma carta oficial/);
    const hidden = sim.time.events[0];
    expect(hidden && displayTitle(hidden)).toBeNull();
    expect(hidden && displayTitle(hidden, 'admin')).toBe('Ataque surpresa');
  });

  it('"próximo acontecimento" ignora os ocultos; a linha do tempo não revela o oculto', () => {
    let sim = makeSim(ADULT);
    sim = schedule(sim, { title: 'Segredo', visibility: 'hidden', at: at(8, 22), relevance: 'important' }).sim;
    sim = schedule(sim, { title: 'Visita da avó', at: at(8, 24) }).sim;
    const out = runAdvance(sim, req({ kind: 'next-event' }));
    expect(out.ok).toBe(true);
    expect(formatMinute(out.sim.time.clock.now)).toBe('24 de agosto de 1991, 12:00');
    expect(out.sim.time.timeline.some((e) => e.text.includes('Segredo'))).toBe(false);
    expect(out.sim.time.events.find((e) => e.title === 'Segredo')?.status).toBe('occurred');
  });

  it('oculto não crítico acontece sem parar nem avisar; oculto crítico para com motivo genérico (§45)', () => {
    let sim = makeSim(ADULT);
    sim = schedule(sim, { title: 'Reunião secreta da Ordem', visibility: 'hidden', at: at(8, 22), relevance: 'important', effect: { kind: 'set-flags', flags: { 'ordem-reunida': true } } }).sim;
    sim = schedule(sim, { title: 'Formatura do primo', at: at(8, 25), relevance: 'important' }).sim;
    const visible = (s: TimeSim) => JSON.stringify([s.time.advance, s.time.reports, s.time.timeline]);
    // A política detalhada para em "relevante" — mesmo assim o oculto não interrompe nem aparece.
    const detailed = runAdvance(sim, req({ kind: 'duration', amount: 3, unit: 'day' }, { policy: 'detailed' })).sim;
    expect(detailed.time.advance?.status).toBe('completed');
    expect(detailed.time.flags['ordem-reunida']).toBe(true);
    expect(visible(detailed)).not.toMatch(/Ordem/);
    // "Até o próximo acontecimento importante" passa pelo oculto e para no visível.
    const important = runAdvance(sim, req({ kind: 'next-important' })).sim;
    expect(formatMinute(important.time.clock.now)).toBe('25 de agosto de 1991, 12:00');
    expect(visible(important)).not.toMatch(/Ordem/);

    let crit = makeSim(ADULT);
    crit = schedule(crit, { title: 'Ataque à casa dos Weasley', visibility: 'hidden', at: at(8, 22), relevance: 'critical' }).sim;
    const out = runAdvance(crit, req({ kind: 'duration', amount: 3, unit: 'day' })).sim;
    expect(out.time.advance).toMatchObject({ status: 'interrupted', interruption: { reason: 'Acontecimento inesperado', eventId: null, relevance: 'critical' } });
    expect(formatMinute(out.time.clock.now)).toBe('22 de agosto de 1991, 12:00');
    expect(visible(out)).not.toMatch(/Weasley/);
  });
});

describe('Dependências, pré-requisitos e efeitos', () => {
  it('um acontecimento nunca ocorre antes da sua dependência', () => {
    let sim = makeSim(ADULT);
    const a = schedule(sim, { title: 'Chegada do professor', at: at(8, 25) });
    const b = schedule(a.sim, { title: 'Aula especial', at: at(8, 22), dependencies: [a.id] });
    sim = advance(b.sim, { kind: 'until', at: at(8, 23) });
    expect(eventById(sim, b.id)).toMatchObject({ status: 'scheduled', at: at(8, 25) });
    sim = advance(sim, { kind: 'until', at: at(8, 26) });
    expect(eventById(sim, a.id)?.status).toBe('occurred');
    expect(eventById(sim, b.id)?.status).toBe('occurred');
    const order = sim.time.timeline.filter((e) => e.category === 'event').map((e) => e.text);
    expect(order.indexOf('Chegada do professor')).toBeLessThan(order.indexOf('Aula especial'));
  });

  it('dependência cancelada cancela o dependente; pré-requisito não cumprido cancela', () => {
    let sim = makeSim(ADULT);
    const a = schedule(sim, { title: 'Torneio', at: at(8, 25) });
    const b = schedule(a.sim, { title: 'Final do torneio', at: at(8, 26), dependencies: [a.id] });
    const c = schedule(b.sim, { title: 'Festa', at: at(8, 23), prerequisites: [{ kind: 'flag', flag: 'convite-recebido', value: true }] });
    sim = withTime(c.sim, tcmd(c.sim.time, { type: 'cancel-event', eventId: a.id, reason: 'Chuva' }).time);
    sim = advance(sim, { kind: 'until', at: at(8, 27) });
    expect(eventById(sim, b.id)).toMatchObject({ status: 'cancelled' });
    expect(eventById(sim, c.id)?.statusReason).toMatch(/convite-recebido/);
  });

  it('efeito de marcar condições do mundo libera acontecimentos que dependiam delas', () => {
    let sim = makeSim(ADULT);
    sim = schedule(sim, { title: 'Convite chega', at: at(8, 22), effect: { kind: 'set-flags', flags: { 'convite-recebido': true } } }).sim;
    const party = schedule(sim, { title: 'Festa', at: at(8, 23), prerequisites: [{ kind: 'flag', flag: 'convite-recebido', value: true }] });
    sim = advance(party.sim, { kind: 'until', at: at(8, 24) });
    expect(sim.time.flags['convite-recebido']).toBe(true);
    expect(eventById(sim, party.id)?.status).toBe('occurred');
  });
});

describe('Decisões', () => {
  const decision = (required: boolean, expires: number | null = null) => ({
    title: 'Convite para o clube de duelos', at: at(8, 22), relevance: 'relevant', expiresAfterMinutes: expires,
    effect: { kind: 'decision', prompt: 'Aceitar o convite?', required, options: [{ id: 'sim', label: 'Aceitar', setFlags: { 'clube-duelos': true }, irreversible: false }, { id: 'nao', label: 'Recusar', setFlags: {}, irreversible: true }] },
  });

  it('decisão obrigatória interrompe o avanço e impede continuar até ser resolvida', () => {
    const scheduled = schedule(makeSim(ADULT), decision(true));
    const id = scheduled.id;
    let sim = scheduled.sim;
    const out = runAdvance(sim, req({ kind: 'duration', amount: 1, unit: 'week' }));
    sim = out.sim;
    expect(sim.time.advance).toMatchObject({ status: 'interrupted' });
    // A interrupção em si permite continuar; o que bloqueia é a decisão aberta (verificada no estado atual).
    expect(sim.time.advance?.interruption).toMatchObject({ canContinue: true, category: 'events' });
    expect(formatMinute(sim.time.clock.now)).toBe('22 de agosto de 1991, 12:00');
    expect(continueBlockReason(sim.time)).toBe('Resolva a decisão pendente: Aceitar o convite?');
    expect(continueAdvance(sim)).toEqual({ ok: false, message: 'Resolva a decisão pendente: Aceitar o convite?' });
    const dec = sim.time.decisions.find((d) => d.eventId === id);
    expect(dec?.status).toBe('open');
    sim = withTime(sim, tcmd(sim.time, { type: 'resolve-decision', decisionId: dec?.id, choiceId: 'sim' }).time);
    expect(sim.time.flags['clube-duelos']).toBe(true);
    expect(eventById(sim, id)?.status).toBe('occurred');
    expect(continueBlockReason(sim.time)).toBeNull();
    const cont = continueAdvance(sim);
    expect(cont.ok).toBe(true);
    if (cont.ok) {
      let s = cont.sim;
      for (let i = 0; i < 20 && s.time.advance?.status === 'running'; i++) s = stepAdvance(s).sim;
      expect(s.time.advance?.status).toBe('completed');
      expect(s.time.clock.now).toBe(s.time.advance?.target);
    }
  });

  it('decisão opcional com prazo expira sem escolha', () => {
    const { sim, id } = schedule(makeSim(ADULT), decision(false, 24 * 60));
    // Criada em 22/08 12:00 com prazo de 24 h: expira em 23/08 12:00 (o avanço vai até 24/08 08:00).
    const out = advance(sim, { kind: 'duration', amount: 4, unit: 'day' }, { policy: 'accelerated' });
    expect(eventById(out, id)?.status).toBe('expired');
    expect(out.time.timeline.some((e) => e.text.includes('Prazo encerrado sem escolha: Convite para o clube de duelos'))).toBe(true);
    expect(out.time.decisions.find((d) => d.eventId === id)).toMatchObject({ status: 'resolved', choiceId: null });
  });

  it('dependente de uma decisão espera por ela (sem processar minuto a minuto) e ocorre após a escolha', () => {
    const scheduled = schedule(makeSim(ADULT), decision(false));
    const id = scheduled.id;
    let sim = scheduled.sim;
    const follow = schedule(sim, { title: 'Primeiro treino do clube', at: at(8, 22, 18), dependencies: [id] });
    sim = advance(follow.sim, { kind: 'until', at: at(8, 23) });
    expect(eventById(sim, follow.id)).toMatchObject({ status: 'scheduled', statusReason: `Aguardando ${id}` });
    expect(sim.time.reports.at(-1)?.blocks ?? 0).toBeLessThan(10);
    const dec = sim.time.decisions.find((d) => d.eventId === id);
    sim = withTime(sim, tcmd(sim.time, { type: 'resolve-decision', decisionId: dec?.id, choiceId: 'sim' }).time);
    sim = advance(sim, { kind: 'duration', amount: 1, unit: 'hour' });
    expect(eventById(sim, follow.id)?.status).toBe('occurred');
  });
});

describe('Políticas de interrupção', () => {
  it('críticos sempre param; "nunca" e "sempre" são respeitados; a política só muda quando parar', () => {
    expect(shouldStop('critical', 'events', 'never', { policy: 'accelerated', stopOn: [] })).toBe(true);
    expect(shouldStop('important', 'events', 'never', { policy: 'detailed', stopOn: [] })).toBe(false);
    expect(shouldStop('routine', 'events', 'always', { policy: 'accelerated', stopOn: [] })).toBe(true);
    expect(shouldStop('relevant', 'birthdays', 'policy', { policy: 'detailed', stopOn: [] })).toBe(true);
    expect(shouldStop('relevant', 'birthdays', 'policy', { policy: 'balanced', stopOn: [] })).toBe(false);
    expect(shouldStop('important', 'events', 'policy', { policy: 'balanced', stopOn: [] })).toBe(true);
    expect(shouldStop('important', 'events', 'policy', { policy: 'accelerated', stopOn: [] })).toBe(false);
    expect(shouldStop('relevant', 'projects', 'policy', { policy: 'custom', stopOn: ['projects'] })).toBe(true);
    expect(shouldStop('relevant', 'projects', 'policy', { policy: 'custom', stopOn: ['events'] })).toBe(false);
  });

  it('a mesma mecânica em todas as políticas: o resultado final é idêntico', () => {
    const base = schedule(makeSim({ template: 'balanced-student' }), { title: 'Lembrete', at: at(8, 28), relevance: 'important' }).sim;
    const target = minuteOfDate({ year: 1991, month: 9, day: 10 });
    const finals = (['detailed', 'balanced', 'accelerated'] as const).map((policy) => {
      let s = base;
      for (let i = 0; i < 20; i++) {
        const r = runAdvance(s, req({ kind: 'until', at: target }, { policy }));
        s = r.sim;
        if (s.time.clock.now >= target) break;
      }
      return s;
    });
    const [d, b, a] = finals;
    expect(d?.char.mechanics.attributes).toEqual(a?.char.mechanics.attributes);
    expect(b?.char.mechanics.attributes).toEqual(a?.char.mechanics.attributes);
    expect(d?.time.routines.map((r) => r.stats)).toEqual(a?.time.routines.map((r) => r.stats));
  });

  it('aniversário interrompe na política detalhada, não na acelerada', () => {
    const sim = makeSim({ ...ADULT, start: { year: 1991, month: 5, day: 1 } });
    const detailed = runAdvance(sim, req({ kind: 'duration', amount: 1, unit: 'month' }, { policy: 'detailed' })).sim;
    expect(detailed.time.advance?.interruption).toMatchObject({ category: 'birthdays', reason: 'Aniversário de 31 anos' });
    expect(formatMinute(detailed.time.clock.now)).toBe('10 de maio de 1991, 00:00');
    const fast = runAdvance(sim, req({ kind: 'duration', amount: 1, unit: 'month' }, { policy: 'accelerated' })).sim;
    expect(fast.time.advance?.status).toBe('completed');
    expect(fast.time.timeline.some((e) => e.category === 'birthday' && e.text === 'Aniversário de 31 anos')).toBe(true);
  });
});

describe('Compromissos', () => {
  const appt = (o: Record<string, unknown> = {}) => ({
    type: 'create-appointment', characterId: HERO,
    appointment: { title: 'Consulta no St. Mungus', category: 'appointment', activityId: 'conversation', start: at(8, 22, 15), durationMinutes: 60, locationId: null, priority: 'high', fixed: true, secondary: false, execution: 'auto', interruption: 'routine', intensity: 'light', ...o },
  });

  it('compromisso automático é executado e marcado como realizado', () => {
    let sim = withTime(makeSim(ADULT), tcmd(makeSim(ADULT).time, appt()).time);
    sim = advance(sim, { kind: 'until', at: at(8, 23) });
    expect(sim.time.appointments[0]).toMatchObject({ status: 'done' });
  });

  it('compromisso que pede confirmação interrompe no horário e só acontece se confirmado', () => {
    let sim = withTime(makeSim(ADULT), tcmd(makeSim(ADULT).time, appt({ execution: 'ask' })).time);
    sim = runAdvance(sim, req({ kind: 'until', at: at(8, 24) })).sim;
    expect(sim.time.advance?.interruption?.reason).toMatch(/aguarda confirmação/);
    expect(formatMinute(sim.time.clock.now)).toBe('22 de agosto de 1991, 15:00');
    // Não confirmado: o horário passa e ele é registrado como perdido.
    const skipped = advance(sim, { kind: 'until', at: at(8, 24) });
    expect(skipped.time.appointments[0]?.status).toBe('missed');
    // Confirmado antes do horário: acontece normalmente.
    let ok = withTime(makeSim(ADULT), tcmd(makeSim(ADULT).time, appt({ execution: 'ask' })).time);
    ok = withTime(ok, tcmd(ok.time, { type: 'set-appointment-status', appointmentId: ok.time.appointments[0]?.id, status: 'confirmed' }).time);
    ok = advance(ok, { kind: 'until', at: at(8, 24) });
    expect(ok.time.appointments[0]?.status).toBe('done');
  });

  it('adiar move o horário; cancelado não acontece; local errado bloqueia', () => {
    let sim = withTime(makeSim(ADULT), tcmd(makeSim(ADULT).time, appt()).time);
    const id = sim.time.appointments[0]?.id;
    sim = withTime(sim, tcmd(sim.time, { type: 'set-appointment-status', appointmentId: id, status: 'postponed', newStart: at(8, 25, 10), reason: 'Imprevisto' }).time);
    expect(sim.time.appointments[0]).toMatchObject({ status: 'planned', start: at(8, 25, 10) });
    sim = withTime(sim, tcmd(sim.time, { type: 'set-appointment-status', appointmentId: id, status: 'cancelled' }).time);
    sim = advance(sim, { kind: 'until', at: at(8, 26) });
    expect(sim.time.appointments[0]?.status).toBe('cancelled');
    let far = withTime(makeSim(ADULT), tcmd(makeSim(ADULT).time, appt({ locationId: 'hogwarts' })).time);
    far = advance(far, { kind: 'until', at: at(8, 23) });
    expect(far.time.appointments[0]).toMatchObject({ status: 'blocked' });
    expect(far.time.appointments[0]?.statusReason).toMatch(/fora do local/i);
  });

  it('relata conflitos de agenda ao criar e recusa datas no passado', () => {
    const t = tcmd(makeSim(ADULT).time, appt()).time;
    const second = tcmd(t, appt({ title: 'Reunião', start: at(8, 22, 15, 30) }));
    expect((second.result as { conflicts: string[] }).conflicts).toEqual(['Consulta no St. Mungus']);
    expect(executeTimeCommand(t, { ...appt({ start: t.clock.now - 60 }), operationId: opId() })).toMatchObject({ ok: false, code: 'in-past' });
  });
});

describe('Fila consultável', () => {
  it('lista acontecimentos pendentes no intervalo semiaberto (from, to]', () => {
    let sim = makeSim(ADULT);
    sim = schedule(sim, { title: 'A', at: at(8, 22) }).sim;
    sim = schedule(sim, { title: 'B', at: at(8, 23) }).sim;
    const q = queueBetween(sim.time, profileOf(sim.time, HERO), sim.tc, at(8, 22), at(8, 23));
    expect(q.map((e) => e.title)).toEqual(['B']);
  });
});
