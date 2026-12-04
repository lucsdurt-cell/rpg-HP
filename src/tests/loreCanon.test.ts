/**
 * Etapa 7E — a lore dos livros chega ao narrador sem spoilers nem segredos.
 */
import { describe, expect, it } from 'vitest';
import { nico } from './nicoFixture';
import { LORE_ENTITIES } from '@/data/lore';
import { canonCast, epochFor, historyBefore, hogwartsStaffAt, staffFor, validAt } from '@/engine/lore/canon';
import { continuePassage } from '@/engine/narrative/passage';
import { d, span } from '@/data/lore/build';
import type { CampaignRecord } from '@/services/validation/creationSchemas';

const at = (year: number, month: number, day = 15) => ({ year, month, day });
const sandbox = (c: CampaignRecord): CampaignRecord => ({ ...c, settings: { ...c.settings, rules: { ...c.settings.rules, canonFidelity: 'sandbox' } } });

describe('Lore canônica no narrador (etapa 7E)', () => {
  it('validade por data considera dia, mês e limites abertos', () => {
    const v = span(d(1991, 9, 1), d(1992, 6));
    expect(validAt(v, at(1991, 9, 1))).toBe(true);
    expect(validAt(v, at(1992, 6, 30))).toBe(true);
    expect(validAt(v, at(1991, 8, 31))).toBe(false);
    expect(validAt(span(null, null), at(1500, 1))).toBe(true);
  });

  it('a equipe de Hogwarts muda com os anos, como nos livros', () => {
    const y91 = hogwartsStaffAt(LORE_ENTITIES, at(1991, 10));
    expect(staffFor(y91, /^Diretor(a)? de Hogwarts/)?.name).toBe('Alvo Dumbledore');
    expect(staffFor(y91, /Defesa Contra as Artes das Trevas/)?.name).toMatch(/Quirrell/);
    const y95 = hogwartsStaffAt(LORE_ENTITIES, at(1995, 10));
    expect(staffFor(y95, /Professora de Defesa/)?.name).toMatch(/Umbridge/);
    const y97 = hogwartsStaffAt(LORE_ENTITIES, at(1997, 10));
    expect(staffFor(y97, /^Diretor(a)? de Hogwarts/)?.name).toMatch(/Snape/);
    expect(y97.some((s) => s.name === 'Alvo Dumbledore')).toBe(false);
  });

  it('cargos sem data não valem fora do período dos livros', () => {
    expect(hogwartsStaffAt(LORE_ENTITIES, at(1890, 10)).some((s) => /Herbologia/.test(s.post))).toBe(false);
  });

  it('história só inclui acontecimentos públicos anteriores ao início da campanha', () => {
    const h = historyBefore(LORE_ENTITIES, at(1991, 9, 1), 20).map((e) => e.id);
    expect(h).toContain('event.potters-killed');
    expect(h).not.toContain('event.voldemort-returns');
    expect(h).not.toContain('event.prophecy');
    for (const e of historyBefore(LORE_ENTITIES, at(1999, 1), 50)) expect(e.visibility).toBe('public');
  });

  it('o contexto da época não revela segredos e some no modo sandbox', () => {
    const c = nico();
    const lines = epochFor(LORE_ENTITIES, c, 10);
    expect(lines.some((l) => /Dumbledore/.test(l))).toBe(true);
    const all = lines.join(' ');
    expect(all).not.toMatch(/Horcrux|forjou|Riddle|Ordem da Fênix|1995|1996/);
    expect(epochFor(LORE_ENTITIES, sandbox(c))).toEqual([]);
  });

  it('em 1991 a professora que recebe os alunos novos é McGonagall; no sandbox, genérica', () => {
    const c = nico();
    expect(canonCast(LORE_ENTITIES, c, c.state.time.clock.now).guia?.name).toBe('Professora Minerva McGonagall');
    expect(canonCast(LORE_ENTITIES, sandbox(c), c.state.time.clock.now)).toEqual({});

    let run = c;
    const names = new Set<string>();
    for (let i = 0; i < 4; i++) {
      const r = continuePassage(run, { id: `lore-${i}`, stateRevision: run.state.narrative?.scene?.refs.stateRevision ?? 0, maxBeats: 1 });
      if (!r.ok) break;
      run = r.campaign;
      for (const p of run.state.narrative?.scene?.present ?? []) names.add(p.name);
    }
    expect([...names].some((n) => /McGonagall|Hagrid/.test(n))).toBe(true);
  });
});
