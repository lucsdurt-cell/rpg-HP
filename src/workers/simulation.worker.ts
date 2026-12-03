/// <reference lib="webworker" />
/** Worker do laboratório: roda simulações longas fora da thread principal (§54, §57). */
import { runLabSimulation, type LabSimulationRequest } from '@/engine/mechanics/lab';

self.onmessage = (ev: MessageEvent<{ id: number; request: LabSimulationRequest }>) => {
  const { id, request } = ev.data;
  const t0 = performance.now();
  try {
    const summary = runLabSimulation(request);
    self.postMessage({ id, ok: true, summary, ms: performance.now() - t0 });
  } catch (e) {
    self.postMessage({ id, ok: false, message: e instanceof Error ? e.message : 'Falha desconhecida' });
  }
};
