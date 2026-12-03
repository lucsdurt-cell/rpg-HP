/**
 * Executa um avanço do tempo já iniciado: em um Web Worker para avanços longos, ou na thread
 * principal (com pausas entre os passos) quando o worker não existir ou falhar. Os dois caminhos
 * usam o mesmo laço (`driveAdvance`) sobre o motor puro e determinístico: o resultado é idêntico.
 */
import type { TimeSim } from '@/engine/time/advance';
import { driveAdvance, type Checkpoint } from './advanceLoop';

export type { Checkpoint } from './advanceLoop';

export type RunVia = 'worker' | 'main-thread';

export interface RunHandle {
  cancel: () => void;
  /** Caminho em uso no momento (muda para a thread principal se o worker falhar). */
  via: () => RunVia;
  finished: Promise<{ ok: boolean; message: string; via: RunVia }>;
}

const yieldToBrowser = () => new Promise<void>((r) => setTimeout(r, 0));

export function runOnMainThread(start: TimeSim, onCheckpoint: (c: Checkpoint) => void): RunHandle {
  let cancelled = false;
  const finished = (async () => {
    await yieldToBrowser();
    try {
      const res = await driveAdvance(start, { emit: onCheckpoint, isCancelled: () => cancelled, pause: yieldToBrowser });
      return { ...res, via: 'main-thread' as const };
    } catch (e) {
      return { ok: false, message: e instanceof Error ? e.message : 'Falha desconhecida', via: 'main-thread' as const };
    }
  })();
  return { cancel: () => (cancelled = true), via: () => 'main-thread', finished };
}

let seq = 0;

export function runAdvanceInBackground(start: TimeSim, onCheckpoint: (c: Checkpoint) => void, preferWorker: boolean): RunHandle {
  if (!preferWorker || typeof Worker === 'undefined') return runOnMainThread(start, onCheckpoint);
  let worker: Worker;
  try {
    worker = new Worker(new URL('../../workers/timeAdvance.worker.ts', import.meta.url), { type: 'module' });
  } catch {
    return runOnMainThread(start, onCheckpoint);
  }
  const id = ++seq;
  let fallback: RunHandle | null = null;
  let cancelRequested = false;
  let last: TimeSim = start;
  const finished = new Promise<{ ok: boolean; message: string; via: RunVia }>((resolve) => {
    worker.onmessage = (ev: MessageEvent<({ type: 'checkpoint' } & Checkpoint & { id: number }) | { type: 'failed'; id: number; message: string }>) => {
      const d = ev.data;
      if (d.id !== id) return;
      if (d.type === 'failed') {
        worker.terminate();
        resolve({ ok: false, message: d.message, via: 'worker' });
        return;
      }
      last = { ...last, time: d.time, char: { ...last.char, mechanics: d.mechanics } };
      onCheckpoint(d);
      if (d.done) {
        worker.terminate();
        resolve({ ok: !d.error, message: d.error ?? '', via: 'worker' });
      }
    };
    worker.onerror = () => {
      // Worker indisponível: continua na thread principal a partir do último ponto de controle.
      worker.terminate();
      fallback = runOnMainThread(last, onCheckpoint);
      if (cancelRequested) fallback.cancel();
      void fallback.finished.then(resolve);
    };
  });
  worker.postMessage({ type: 'run', id, sim: start });
  return {
    cancel: () => {
      cancelRequested = true;
      if (fallback) fallback.cancel();
      else worker.postMessage({ type: 'cancel' });
    },
    via: () => (fallback ? 'main-thread' : 'worker'),
    finished,
  };
}
