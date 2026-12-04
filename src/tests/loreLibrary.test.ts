import { describe, expect, it } from 'vitest';
import { CHARACTERS, LORE_ENTITIES, LORE_MODULES } from '@/data/lore';
import { SOURCE_BY_ID } from '@/data/lore/sources';
import { loreEntityBaseSchema, loreIdSchema } from '@/services/validation/loreSchemas';

const ID_RE = /^(char|loc|inst|org|fam|event|disc|spell|potion|ingredient|plant|creature|ind|art|broom|sport|transport|law|concept)\.[a-z0-9][a-z0-9.-]*$/;

function strings(v: unknown, out: string[] = []): string[] {
  if (typeof v === 'string') out.push(v);
  else if (Array.isArray(v)) v.forEach((x) => strings(x, out));
  else if (v && typeof v === 'object') Object.values(v).forEach((x) => strings(x, out));
  return out;
}

describe('Biblioteca de lore (etapa 7)', () => {
  const ids = new Set(LORE_ENTITIES.map((e) => e.id));

  it('tem os módulos esperados e ids únicos', () => {
    expect(LORE_MODULES.map((m) => m.id)).toEqual(['characters', 'world', 'magic']);
    expect(ids.size).toBe(LORE_ENTITIES.length);
    expect(LORE_ENTITIES.length).toBeGreaterThan(300);
  });

  it('toda entidade passa pelo esquema comum', () => {
    for (const e of LORE_ENTITIES) {
      const r = loreEntityBaseSchema.safeParse(e);
      if (!r.success) throw new Error(`${e.id}: ${r.error.issues[0]?.path.join('.')} ${r.error.issues[0]?.message}`);
    }
  });

  it('toda referência a outra entidade existe', () => {
    const missing: string[] = [];
    for (const e of LORE_ENTITIES) {
      const rest: Record<string, unknown> = { ...e };
      delete rest.id;
      delete rest.facts;
      for (const s of strings(rest)) if (ID_RE.test(s) && !ids.has(s)) missing.push(`${e.id} → ${s}`);
    }
    expect(missing).toEqual([]);
  });

  it('afirmações têm ids únicos e quem conhece um segredo existe', () => {
    const seen = new Set<string>();
    for (const e of LORE_ENTITIES)
      for (const f of e.facts) {
        expect(seen.has(f.id), f.id).toBe(false);
        seen.add(f.id);
        for (const k of f.knownBy) {
          expect(loreIdSchema.safeParse(k).success).toBe(true);
          expect(ids.has(k), `${f.id} → ${k}`).toBe(true);
        }
      }
  });

  it('fontes citadas estão registradas', () => {
    for (const e of LORE_ENTITIES) for (const s of e.provenance.sources) expect(SOURCE_BY_ID.has(s.sourceId), `${e.id}: ${s.sourceId}`).toBe(true);
  });

  it('famílias recebem os membros a partir dos personagens', () => {
    const weasley = LORE_ENTITIES.find((e) => e.id === 'fam.weasley');
    expect(weasley && 'members' in weasley ? weasley.members : []).toContain('char.ron-weasley');
    expect(CHARACTERS.length).toBeGreaterThan(100);
  });

  it('resumos são curtos e originais (sem trechos longos entre aspas)', () => {
    for (const e of LORE_ENTITIES) {
      expect(e.summary.length).toBeLessThanOrEqual(600);
      expect(/[“"][^”"]{80,}[”"]/.test(e.summary), e.id).toBe(false);
    }
  });
});
