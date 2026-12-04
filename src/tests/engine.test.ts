import { describe, expect, it } from 'vitest';
import { choiceIndexFromText, choiceLabel, formatEstimatedTime, isChoiceSelectable, requiresConfirmation, unavailableReason } from '@/engine/narrative/choices';
import { validateCustomAction } from '@/engine/narrative/customAction';
import { ALL_MODULES, findModule } from '@/data/navigation/modules';
import { ROADMAP } from '@/data/roadmap';
import { formatGameDate, formatHouse, formatMoney, initialsOf, percent } from '@/utils/format';

describe('Regras de escolhas', () => {
  it('gera rótulos A–Z e ciclos', () => {
    expect(choiceLabel(0)).toBe('1');
    expect(choiceLabel(25)).toBe('26');
    expect(choiceIndexFromText('3', 12)).toBe(2);
    expect(choiceIndexFromText('opção 12.', 12)).toBe(11);
    expect(choiceIndexFromText('13', 12)).toBeNull();
    expect(choiceIndexFromText('3 vezes', 12)).toBeNull();
    expect(() => choiceLabel(-1)).toThrow();
  });
  it('avalia disponibilidade e confirmação', () => {
    expect(isChoiceSelectable({ id: 'x', title: 't', available: true })).toBe(true);
    expect(isChoiceSelectable({ id: 'x', title: 't', available: false })).toBe(false);
    expect(unavailableReason({ id: 'x', title: 't', available: false })).toBe('Indisponível no momento');
    expect(requiresConfirmation({ id: 'x', title: 't', available: true, irreversible: true })).toBe(true);
  });
  it('formata tempo estimado', () => {
    expect(formatEstimatedTime(undefined)).toBeNull();
    expect(formatEstimatedTime(45)).toBe('~45 min');
    expect(formatEstimatedTime(120)).toBe('~2 h');
  });
  it('valida ação personalizada', () => {
    expect(validateCustomAction('  ')).toMatchObject({ ok: false });
    expect(validateCustomAction('ab')).toMatchObject({ ok: false });
    expect(validateCustomAction(' Ler o livro ')).toEqual({ ok: true, text: 'Ler o livro' });
    expect(validateCustomAction('x'.repeat(1001))).toMatchObject({ ok: false });
  });
});

describe('Formatação', () => {
  it('formata datas, casas, dinheiro e iniciais', () => {
    expect(formatGameDate({ year: 1991, month: 9, day: 1 })).toBe('1 de setembro de 1991');
    expect(formatGameDate(null)).toBe('—');
    expect(formatGameDate({ year: 1991, month: 13, day: 1 })).toBe('—');
    expect(formatHouse('hufflepuff')).toBe('Lufa-Lufa');
    expect(formatMoney(null)).toBe('—');
    expect(formatMoney({ galleons: 1, sickles: 2, knuts: 3 })).toBe('1 G · 2 S · 3 N');
    expect(initialsOf('  maria  da silva ')).toBe('MS');
    expect(percent(5, 0)).toBe(0);
    expect(percent(150, 100)).toBe(100);
  });
});

describe('Registro de módulos e roadmap', () => {
  it('possui 20 etapas', () => {
    expect(ROADMAP).toHaveLength(20);
    expect(ROADMAP[0]?.status).toBe('done');
  });
  it('todos os módulos têm ids únicos e etapa válida', () => {
    const ids = ALL_MODULES.map((m) => m.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const m of ALL_MODULES) expect(m.stage).toBeGreaterThanOrEqual(1);
    expect(findModule('grimorio')?.status).toBe('planned');
    expect(findModule(undefined)).toBeUndefined();
  });
});
