/**
 * Fatos do mundo com validade temporal (§54–§56) e detecção de contradições estruturais.
 * O motor nunca "resolve" contradições inventando explicações: registra o conflito e prioriza o
 * estado confirmado.
 */
import type { MemoryEntry, MemoryEntryOf } from '@/services/validation/memorySchemas';

export type FactEntry = MemoryEntryOf<'fact'>;
export const isFact = (e: MemoryEntry): e is FactEntry => e.data.kind === 'fact';

/** Fato vigente num instante (validade [validFrom, validTo) ; null = aberto). */
export function validAt(f: FactEntry, minute: number): boolean {
  const d = f.data;
  if (d.state === 'invalidated' || d.state === 'unknown') return false;
  if (d.validFrom !== null && minute < d.validFrom) return false;
  if (d.validTo !== null && minute >= d.validTo) return false;
  return true;
}

/** Situação de uma entidade numa época (quando há dados suficientes). */
export function factsAt(facts: readonly FactEntry[], entityId: string, minute: number): Map<string, FactEntry> {
  const out = new Map<string, FactEntry>();
  for (const f of facts) {
    if (f.data.entityId !== entityId || !validAt(f, minute)) continue;
    const prev = out.get(f.data.property);
    if (!prev || (f.data.validFrom ?? -Infinity) >= (prev.data.validFrom ?? -Infinity)) out.set(f.data.property, f);
  }
  return out;
}

export const currentFacts = (facts: readonly FactEntry[]) => facts.filter((f) => f.data.state === 'current');

/**
 * Substitui um fato exclusivo: o anterior vira "superseded" com validade fechada no instante da
 * mudança; o novo começa nesse instante. Nunca apaga o anterior.
 */
export function supersede(prev: FactEntry, at: number): FactEntry {
  return { ...prev, data: { ...prev.data, state: 'superseded', validTo: at } };
}

export interface Contradiction {
  kind: 'exclusive-property' | 'chronology' | 'abandoned-active' | 'narrative-vs-fact' | 'status-conflict';
  message: string;
  refs: string[];
}

/** Contradições entre fatos (valores exclusivos simultâneos), sem resolver nada automaticamente. */
export function factContradictions(facts: readonly FactEntry[]): Contradiction[] {
  const out: Contradiction[] = [];
  const groups = new Map<string, FactEntry[]>();
  for (const f of facts) {
    if (!f.data.exclusive || f.data.state === 'invalidated' || f.data.state === 'unknown') continue;
    const k = `${f.data.entityId}|${f.data.property}`;
    (groups.get(k) ?? groups.set(k, []).get(k)!).push(f);
  }
  for (const [k, list] of groups) {
    const sorted = [...list].sort((a, b) => (a.data.validFrom ?? -1) - (b.data.validFrom ?? -1));
    for (let i = 0; i < sorted.length; i++) {
      for (let j = i + 1; j < sorted.length; j++) {
        const a = sorted[i]!;
        const b = sorted[j]!;
        if (String(a.data.value) === String(b.data.value)) continue;
        const aEnd = a.data.validTo ?? Infinity;
        const bStart = b.data.validFrom ?? -Infinity;
        if (bStart < aEnd) {
          out.push({ kind: 'exclusive-property', message: `Valores incompatíveis ao mesmo tempo para ${k.split('|')[1]}: "${String(a.data.value)}" e "${String(b.data.value)}".`, refs: [a.id, b.id] });
        }
      }
    }
  }
  return out;
}

/**
 * Memória narrativa que afirma algo contrário a um fato confirmado: a memória é marcada como
 * contraditória (o fato prevalece). Só compara afirmações estruturadas (`about` → fato).
 */
export function narrativeContradictions(entries: readonly MemoryEntry[], facts: readonly FactEntry[]): Contradiction[] {
  const byId = new Map(facts.map((f) => [f.id, f]));
  const out: Contradiction[] = [];
  for (const e of entries) {
    if (e.data.kind !== 'memory' || e.data.truth !== 'confirmed') continue;
    for (const r of e.refs) {
      if (r.kind !== 'fact' || r.rel !== 'about') continue;
      const f = byId.get(r.id);
      if (f && (f.data.state === 'invalidated' || f.data.state === 'superseded') && e.at !== null && (f.data.validTo ?? Infinity) <= e.at) {
        out.push({ kind: 'narrative-vs-fact', message: `"${e.title}" trata como confirmado um fato que já não vigorava. Prevalece o fato registrado.`, refs: [e.id, f.id] });
      }
    }
  }
  return out;
}

/** Causa registrada depois do efeito (ordem impossível). */
export function chronologyContradictions(entries: readonly MemoryEntry[]): Contradiction[] {
  const byId = new Map(entries.map((e) => [e.id, e]));
  const out: Contradiction[] = [];
  for (const e of entries) {
    if (e.at === null) continue;
    for (const r of e.refs) {
      if (r.rel !== 'cause') continue;
      const c = byId.get(r.id);
      if (c && c.at !== null && c.at > e.at) out.push({ kind: 'chronology', message: `"${e.title}" ocorre antes da própria causa "${c.title}".`, refs: [e.id, c.id] });
    }
  }
  return out;
}
