/**
 * Executa simulações do laboratório em um Web Worker; se o navegador não suportar ou o Worker
 * falhar ao iniciar, roda na thread principal (o módulo já vem no pacote do laboratório).
 * Nunca toca em campanhas: recebe só identificadores de personagens fictícios.
 */
import { runLabSimulation, type LabSimulationRequest, type LabSimulationSummary } from '@/engine/mechanics/lab';

export type RunResult =
  | { ok: true; summary: LabSimulationSummary; ms: number; via: 'worker' | 'main-thread' }
  | { ok: false; message: string };

let worker: Worker | null = null;
let seq = 0;

function getWorker(): Worker | null {
  if (worker) return worker;
  if (typeof Worker === 'undefined') return null;
  try {
    worker = new Worker(new URL('../../workers/simulation.worker.ts', import.meta.url), { type: 'module' });
    return worker;
  } catch {
    return null;
  }
}

async function runOnMainThread(request: LabSimulationRequest): Promise<RunResult> {
  // Cede a vez ao navegador antes do cálculo (o indicador "Simulando…" aparece primeiro).
  await new Promise((r) => setTimeout(r, 0));
  const t0 = performance.now();
  try {
    return { ok: true, summary: runLabSimulation(request), ms: performance.now() - t0, via: 'main-thread' };
  } catch (e) {
    return { ok: false, message: e instanceof Error ? e.message : 'Falha desconhecida' };
  }
}

export function runSimulation(request: LabSimulationRequest): Promise<RunResult> {
  const w = getWorker();
  if (!w) return runOnMainThread(request);
  const id = ++seq;
  return new Promise((resolve) => {
    const cleanup = () => {
      w.removeEventListener('message', onMessage);
      w.removeEventListener('error', onError);
    };
    const onMessage = (ev: MessageEvent<{ id: number; ok: boolean; summary?: LabSimulationSummary; ms?: number; message?: string }>) => {
      if (ev.data.id !== id) return;
      cleanup();
      resolve(ev.data.ok && ev.data.summary ? { ok: true, summary: ev.data.summary, ms: ev.data.ms ?? 0, via: 'worker' } : { ok: false, message: ev.data.message ?? 'Falha' });
    };
    const onError = () => {
      cleanup();
      w.terminate();
      worker = null;
      void runOnMainThread(request).then(resolve);
    };
    w.addEventListener('message', onMessage);
    w.addEventListener('error', onError);
    w.postMessage({ id, request });
  });
}

/** Cancela simulações em andamento (descarta o Worker). */
export function cancelSimulations() {
  worker?.terminate();
  worker = null;
}
