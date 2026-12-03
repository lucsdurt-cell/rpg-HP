/**
 * Utilidades de texto do narrador local (etapa 6). Puras.
 *
 * - Variação de texto derivada de hash (operação + lote + chave): repetível, sem estado e SEM consumir
 *   os fluxos aleatórios persistidos (§49). Regenerar narrativa só muda o lote, nunca o resultado.
 * - Perspectiva (§68) e concordância de gênero por marcadores nos modelos de texto:
 *     ⟨segunda|terceira|primeira⟩  → escolhido pela perspectiva; `{n}` = nome do protagonista;
 *     ⟪masculino|feminino|neutro⟫ → escolhido pelos pronomes do protagonista.
 */
import { hashSeed } from '@/engine/creation/rng';
import type { NarrativePrefs } from '@/services/validation/narrativeSchemas';

export type Perspective = NarrativePrefs['perspective'];
export type Gender = 'm' | 'f' | 'n';

export interface Voice {
  perspective: Perspective;
  name: string;
  gender: Gender;
}

/** Escolhe uma variante de forma repetível para a mesma chave. */
export function pick<T>(items: readonly T[], key: string): T {
  if (items.length === 0) throw new RangeError('Lista vazia');
  return items[hashSeed(key) % items.length] as T;
}

/** Número em [0,1) derivado de uma chave (somente apresentação; nunca resultado mecânico). */
export function unitFrom(key: string): number {
  return (hashSeed(key) % 1_000_000) / 1_000_000;
}

/** Embaralhamento repetível (ordenação visual das escolhas, §30). */
export function shuffled<T>(items: readonly T[], key: string): T[] {
  const out = [...items];
  for (let i = out.length - 1; i > 0; i--) {
    const j = hashSeed(`${key}:${i}`) % (i + 1);
    [out[i], out[j]] = [out[j] as T, out[i] as T];
  }
  return out;
}

const PERSP_INDEX: Record<Perspective, number> = { second: 0, third: 1, first: 2 };
const GENDER_INDEX: Record<Gender, number> = { m: 0, f: 1, n: 2 };

/** Aplica perspectiva, gênero e nome a um modelo de texto. */
export function voice(template: string, v: Voice): string {
  return template
    .replace(/⟨([^⟩]*)⟩/g, (_, body: string) => {
      const parts = body.split('|');
      return parts[PERSP_INDEX[v.perspective]] ?? parts[0] ?? '';
    })
    .replace(/⟪([^⟫]*)⟫/g, (_, body: string) => {
      const parts = body.split('|');
      return parts[GENDER_INDEX[v.gender]] ?? parts[2] ?? parts[0] ?? '';
    })
    .replace(/\{n\}/g, v.name)
    .replace(/\s{2,}/g, ' ')
    .trim();
}

/** Primeira letra maiúscula (frases montadas a partir de partes). */
export const capitalize = (s: string): string => (s ? s.charAt(0).toLocaleUpperCase('pt-BR') + s.slice(1) : s);

/** Corta texto em limite de caracteres preservando palavras. */
export function clip(s: string, max: number): string {
  if (s.length <= max) return s;
  const cut = s.slice(0, max - 1);
  const sp = cut.lastIndexOf(' ');
  return `${(sp > max * 0.6 ? cut.slice(0, sp) : cut).trimEnd()}…`;
}

/** Gênero gramatical a partir dos pronomes da criação (nunca inferido do nome). */
export function genderFromPronouns(pronouns: string): Gender {
  if (pronouns === 'ele') return 'm';
  if (pronouns === 'ela') return 'f';
  return 'n';
}
