/**
 * Aleatoriedade determinística por fluxo (etapa 3).
 * - mecânico: treino, falhas, ações; persistido no estado do personagem;
 * - narrativo: reservado para o mestre (etapa 6); persistido;
 * - visual: nunca persistido e nunca consome os fluxos acima (a interface usa o seu próprio).
 * Mesma semente + mesmo estado + mesma versão das regras = mesmo resultado. Não usa Math.random.
 */
import { hashSeed } from '@/engine/creation/rng';

export type RandomStream = 'mechanical' | 'narrative';
export interface RngState {
  mechanical: number;
  narrative: number;
}

export const initialRngState = (seed: string, characterId: string): RngState => ({
  mechanical: hashSeed(`${seed}:${characterId}:mechanical`),
  narrative: hashSeed(`${seed}:${characterId}:narrative`),
});

/** Um passo do mulberry32: devolve [valor em [0,1), novo estado]. Puro. */
export function nextRandom(state: number): [number, number] {
  const a = (state + 0x6d2b79f5) >>> 0;
  let t = a;
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return [((t ^ (t >>> 14)) >>> 0) / 4294967296, a];
}

/** Sorteador que acumula consumo e devolve o novo estado ao final (para transações). */
export function drawer(rng: RngState, stream: RandomStream) {
  let s = rng[stream];
  return {
    next() {
      const [v, n] = nextRandom(s);
      s = n;
      return v;
    },
    commit(): RngState {
      return { ...rng, [stream]: s };
    },
  };
}
