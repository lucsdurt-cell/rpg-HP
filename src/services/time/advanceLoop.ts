/**
 * Laço de execução de um avanço do tempo, COMUM ao Web Worker e à thread principal: passos do
 * motor (até o orçamento de dias de cada passo), um ponto de controle consistente por passo e
 * cancelamento atendido no próximo ponto seguro. Como os dois caminhos usam esta mesma função
 * e o motor é puro, o resultado é idêntico em qualquer um deles.
 */
import { cancelAdvance, committedExecutor, stepAdvance, type TimeSim } from '@/engine/time/advance';
import type { CharacterMechanics } from '@/services/validation/mechanicsSchemas';
import type { TimeState } from '@/services/validation/timeSchemas';

export interface Checkpoint {
  time: TimeState;
  mechanics: CharacterMechanics;
  /** 0–1: fração do intervalo pedido já processada. */
  progress: number;
  done: boolean;
  error: string | null;
}

export interface LoopHooks {
  /** Recebe cada ponto de controle (estado consistente que pode ser salvo). */
  emit: (c: Checkpoint) => void;
  /** Consultado após cada passo (ponto seguro). */
  isCancelled: () => boolean;
  /** Pausa entre passos (cede a vez à interface ou às mensagens do worker). */
  pause: () => Promise<void>;
}

export async function driveAdvance(start: TimeSim, hooks: LoopHooks): Promise<{ ok: boolean; message: string }> {
  let sim = start;
  for (;;) {
    const out = stepAdvance(sim, committedExecutor);
    sim = out.sim;
    const done = out.done || sim.time.advance?.status !== 'running';
    hooks.emit({ time: sim.time, mechanics: sim.char.mechanics, progress: out.progress, done, error: out.error });
    if (done) return { ok: !out.error, message: out.error ?? '' };
    await hooks.pause();
    if (hooks.isCancelled()) {
      sim = cancelAdvance(sim);
      hooks.emit({ time: sim.time, mechanics: sim.char.mechanics, progress: out.progress, done: true, error: null });
      return { ok: true, message: 'cancelled' };
    }
  }
}
