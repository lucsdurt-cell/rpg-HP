/**
 * Etapa 4C — integração do calendário com o motor de progressão (etapa 3): treino, recuperação,
 * sono, dívida de sono, alimentação abstrata, ações diretas e ferimentos — sem duplicar tempo.
 */
import { describe, expect, it } from 'vitest';
import { ATTRIBUTE_IDS } from '@/types/creationEnums';
import { NeedsRules } from '@/data/rules/timeRules';
import { busyWith, occupyNow, profileOf, type TimeSim } from '@/engine/time/advance';
import { minuteOfDate, toWorldMinute } from '@/engine/time/calendar';
import { addRoutines, advance, BIRTH_ADULT, HERO, makeSim, spec, tcmd, withTime } from './timeHelpers';

const H = 60;
const ADULT = { birthDate: BIRTH_ADULT, school: false } as const;
const lastReport = (sim: TimeSim) => {
  const r = sim.time.reports.at(-1);
  if (!r) throw new Error('sem relatório');
  return r;
};
const withVitals = (sim: TimeSim, fatigue: { physical: number; mental: number; magical: number }): TimeSim => ({
  ...sim, char: { ...sim.char, mechanics: { ...sim.char.mechanics, vitals: { ...sim.char.mechanics.vitals, fatigue } } },
});

describe('Tempo contado uma única vez', () => {
  it('cada dia completo soma exatamente 24 h por categoria — inclusive com refeição dentro da viagem', () => {
    const sim = advance(makeSim({ template: 'balanced-student' }), { kind: 'until', at: minuteOfDate({ year: 1991, month: 9, day: 4 }) });
    const days = sim.time.summaries.filter((s) => s.scale === 'day' && s.start >= minuteOfDate({ year: 1991, month: 8, day: 21 }));
    expect(days.length).toBe(14);
    for (const d of days) expect(Object.values(d.minutesByBucket).reduce((a, b) => a + (b ?? 0), 0)).toBe(24 * H);
    const sep1 = days.find((d) => d.start === minuteOfDate({ year: 1991, month: 9, day: 1 }));
    expect(sep1?.minutesByBucket.travel).toBe(9 * H);
  });

  it('os ganhos do relatório vêm do motor e somam exatamente a variação real dos atributos', () => {
    const sim = advance(makeSim({ ...ADULT, template: 'multidisciplinary' }), { kind: 'duration', amount: 5, unit: 'day' });
    const rep = lastReport(sim);
    ATTRIBUTE_IDS.forEach((a, i) => {
      const sum = Object.values(rep.contributions[a] ?? {}).reduce((x, y) => x + y, 0);
      expect(sum).toBe((rep.attrEnd[i] ?? 0) - (rep.attrStart[i] ?? 0));
    });
    // Refeições, higiene e deslocamentos nunca geram atributo; sono e descanso só CONSOLIDAM
    // o que foi treinado (motor da etapa 3).
    const producers = new Set(Object.values(rep.contributions).flatMap((row) => Object.keys(row ?? {})));
    for (const id of ['meal', 'hygiene', 'travel']) expect(producers.has(id)).toBe(false);
    expect(producers.has('concentration')).toBe(true);
  });

  it('sem treino, sono e descanso não criam atributos do nada', () => {
    const sim = makeSim(ADULT);
    const out = advance(sim, { kind: 'duration', amount: 10, unit: 'day' });
    expect(out.char.mechanics.attributes).toEqual(sim.char.mechanics.attributes);
  });
});

describe('Sono e recuperação', () => {
  it('o sono recupera a fadiga acumulada', () => {
    const tired = withVitals(makeSim(ADULT), { physical: 6000, mental: 6000, magical: 3000 });
    const out = advance(tired, { kind: 'duration', amount: 1, unit: 'day' });
    const f = out.char.mechanics.vitals.fatigue;
    expect(f.physical).toBeLessThan(6000);
    expect(f.mental).toBeLessThan(6000);
  });

  it('dívida de sono cresce gradualmente, impõe efeitos graduais e é paga com sono de recuperação', () => {
    // Trabalho obrigatório até 3h da manhã: o sono (23h–7h) é encurtado para 4 h.
    let sim = addRoutines(makeSim(ADULT), [spec({ name: 'Plantão', activityId: 'work', category: 'work', priority: 'mandatory', timing: { kind: 'fixed', start: 13 * H }, durationMinutes: 14 * H })]);
    const noon = (day: number) => toWorldMinute({ year: 1991, month: 8, day, hour: 12, minute: 0 });
    sim = advance(sim, { kind: 'until', at: noon(21) });
    expect(profileOf(sim.time, HERO).sleepDebtMinutes).toBe(4 * H); // 1ª noite curta
    expect(sim.char.mechanics.modifiers.some((m) => m.id === 'need:sleep-debt')).toBe(false); // efeito só no fechamento do dia
    sim = advance(sim, { kind: 'until', at: noon(22) });
    expect(profileOf(sim.time, HERO).sleepDebtMinutes).toBe(8 * H);
    const mod = sim.char.mechanics.modifiers.find((m) => m.id === 'need:sleep-debt');
    expect(mod).toMatchObject({ target: 'learning', value: NeedsRules.sleepDebt.learningMultiplier.mild });
    sim = advance(sim, { kind: 'until', at: noon(25) });
    expect(profileOf(sim.time, HERO).sleepDebtMinutes).toBe(20 * H);
    expect(sim.char.mechanics.modifiers.find((m) => m.id === 'need:sleep-debt')?.value).toBe(NeedsRules.sleepDebt.learningMultiplier.serious);
    // Fim do plantão: sono de recuperação (+2 h por noite) abate a dívida.
    sim = withTime(sim, tcmd(sim.time, { type: 'set-routine-status', routineId: 'x-1', status: 'paused' }).time);
    sim = advance(sim, { kind: 'until', at: noon(29) });
    expect(profileOf(sim.time, HERO).sleepDebtMinutes).toBe(12 * H);
    sim = advance(sim, { kind: 'duration', amount: 2, unit: 'week' });
    expect(profileOf(sim.time, HERO).sleepDebtMinutes).toBe(0);
    expect(sim.char.mechanics.modifiers.some((m) => m.id === 'need:sleep-debt')).toBe(false);
  });
});

describe('Alimentação abstrata', () => {
  it('refeições perdidas pioram o estado gradualmente; refeições completas recuperam', () => {
    // Trabalho obrigatório das 7h às 23h, sem espaço para refeições (trabalho não hospeda multitarefa
    // e, por não ser treino, não é trocado por descanso quando a fadiga sobe).
    let sim = addRoutines(makeSim(ADULT), [spec({ name: 'Jornada dupla', activityId: 'work', category: 'work', priority: 'mandatory', timing: { kind: 'fixed', start: 7 * H }, durationMinutes: 16 * H })]);
    sim = advance(sim, { kind: 'until', at: minuteOfDate({ year: 1991, month: 8, day: 22 }) });
    expect(profileOf(sim.time, HERO)).toMatchObject({ nutrition: 'underfed' });
    sim = advance(sim, { kind: 'until', at: minuteOfDate({ year: 1991, month: 8, day: 25 }) });
    expect(profileOf(sim.time, HERO)).toMatchObject({ nutrition: 'starving' });
    expect(sim.char.mechanics.modifiers.find((m) => m.id === 'need:nutrition')).toMatchObject({ value: NeedsRules.nutrition.learningMultiplier.starving });
    sim = withTime(sim, tcmd(sim.time, { type: 'set-routine-status', routineId: 'x-1', status: 'paused' }).time);
    sim = advance(sim, { kind: 'duration', amount: 1, unit: 'week' });
    expect(profileOf(sim.time, HERO)).toMatchObject({ nutrition: 'fed', missedMeals: 0 });
    expect(sim.char.mechanics.modifiers.some((m) => m.id === 'need:nutrition')).toBe(false);
  });
});

describe('Ações diretas ocupam o relógio (sem aplicar o efeito duas vezes)', () => {
  it('um treino direto de 2 h avança o relógio e fica registrado na agenda', () => {
    const sim = makeSim(ADULT);
    const out = occupyNow(sim, 120, 'training', 'Treino direto');
    expect(out.time.clock.now - sim.time.clock.now).toBe(120);
    const appt = out.time.appointments.at(-1);
    expect(appt).toMatchObject({ activityId: 'direct-training', status: 'done', origin: 'engine' });
    expect(out.time.dayLog.executed).toContain(`a:${appt?.id ?? ''}`);
    // O calendário não aplica o treino de novo (atividade de motor "none").
    expect(out.char.mechanics.attributes).toEqual(sim.char.mechanics.attributes);
  });

  it('indica quando o personagem está ocupado com uma atividade em andamento', () => {
    let sim = addRoutines(makeSim(ADULT), [spec({ name: 'Concentração', timing: { kind: 'fixed', start: 9 * H }, durationMinutes: 120 })]);
    sim = advance(sim, { kind: 'until', at: toWorldMinute({ year: 1991, month: 8, day: 20, hour: 10, minute: 0 }) });
    expect(busyWith(sim)).toMatch(/Prática de concentração até .*11:00/);
  });
});

describe('Ferimentos graves', () => {
  it('suspendem rotinas com essa política e elas retomam quando o ferimento sara', () => {
    let sim = addRoutines(makeSim(ADULT), [spec({ name: 'Treino físico', activityId: 'physical-training', category: 'physical' })]);
    const hurt = { id: 'inj-1', severity: 'severe' as const, description: 'Braço quebrado (teste)', sourceId: 'teste' };
    sim = { ...sim, char: { ...sim.char, mechanics: { ...sim.char.mechanics, vitals: { ...sim.char.mechanics.vitals, injuries: [hurt] } } } };
    sim = advance(sim, { kind: 'duration', amount: 3, unit: 'day' });
    const r = sim.time.routines.find((x) => x.id === 'x-1');
    expect(r).toMatchObject({ status: 'suspended', statusBy: 'engine' });
    expect(r?.statusReason).toMatch(/Ferimento grave/);
    // Cura (sistema médico: etapas futuras) — aqui simulada removendo o ferimento da ficha de teste.
    sim = { ...sim, char: { ...sim.char, mechanics: { ...sim.char.mechanics, vitals: { ...sim.char.mechanics.vitals, injuries: [] } } } };
    sim = advance(sim, { kind: 'duration', amount: 2, unit: 'day' });
    expect(sim.time.routines.find((x) => x.id === 'x-1')?.status).toBe('active');
  });
});
