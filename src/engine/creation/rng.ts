/**
 * Gerador pseudoaleatório reproduzível (mulberry32 + hash FNV-1a da semente).
 * Mesma semente + mesma versão do gerador + mesmas configurações = mesmo resultado.
 * Cada seção usa uma sub-sequência própria (`seed:secao`), então bloquear uma
 * seção não altera o sorteio das demais.
 */
export const GENERATOR_VERSION = 1;

export function hashSeed(seed: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < seed.length; i += 1) {
    h ^= seed.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return h >>> 0;
}

export interface Rng {
  next: () => number;
  int: (min: number, max: number) => number;
  pick: <T>(items: readonly T[]) => T;
  chance: (p: number) => boolean;
  shuffle: <T>(items: readonly T[]) => T[];
}

export function createRng(seed: string): Rng {
  let a = hashSeed(seed);
  const next = () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  const int = (min: number, max: number) => min + Math.floor(next() * (max - min + 1));
  const pick = <T,>(items: readonly T[]): T => {
    if (items.length === 0) throw new RangeError('Lista vazia');
    return items[int(0, items.length - 1)] as T;
  };
  const shuffle = <T,>(items: readonly T[]): T[] => {
    const copy = [...items];
    for (let i = copy.length - 1; i > 0; i -= 1) {
      const j = int(0, i);
      [copy[i], copy[j]] = [copy[j] as T, copy[i] as T];
    }
    return copy;
  };
  return { next, int, pick, chance: (p) => next() < p, shuffle };
}

export const sectionRng = (seed: string, section: string): Rng => createRng(`${seed}:${section}`);

/** Semente nova legível (não criptográfica). */
export function newSeed(): string {
  const bytes = new Uint32Array(2);
  if (globalThis.crypto?.getRandomValues) globalThis.crypto.getRandomValues(bytes);
  else {
    bytes[0] = Math.floor(Math.random() * 2 ** 32);
    bytes[1] = Math.floor(Math.random() * 2 ** 32);
  }
  return `${(bytes[0] ?? 0).toString(36)}${(bytes[1] ?? 0).toString(36)}`.slice(0, 12).toUpperCase();
}

/** Identificador único estável (não usa nomes). */
export function newId(prefix: string): string {
  const uuid = globalThis.crypto?.randomUUID?.();
  return `${prefix}-${(uuid ?? `${Date.now().toString(36)}${Math.random().toString(36).slice(2)}`).replace(/-/g, '').slice(0, 20)}`;
}
