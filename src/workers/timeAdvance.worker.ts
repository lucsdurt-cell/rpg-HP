/// <reference lib="webworker" />
/**
 * Worker de avanços longos do tempo (etapa 4): executa os passos do motor fora da thread
 * principal com o MESMO laço da thread principal (`driveAdvance`) e envia um ponto de controle
 * (estado consistente) a cada passo. O cancelamento é atendido no próximo ponto seguro; todo o
 * tempo já processado é preservado.
 */
import type { TimeSim } from '@/engine/time/advance';
import { driveAdvance } from '@/services/time/advanceLoop';

let cancelled = false;

self.onmessage = async (ev: MessageEvent<{ type: 'run'; id: number; sim: TimeSim } | { type: 'cancel' }>) => {
  const msg = ev.data;
  if (msg.type === 'cancel') {
    cancelled = true;
    return;
  }
  cancelled = false;
  try {
    await driveAdvance(msg.sim, {
      emit: (c) => self.postMessage({ type: 'checkpoint', id: msg.id, ...c }),
      isCancelled: () => cancelled,
      // Cede a vez para receber um pedido de cancelamento.
      pause: () => new Promise((r) => setTimeout(r, 0)),
    });
  } catch (e) {
    self.postMessage({ type: 'failed', id: msg.id, message: e instanceof Error ? e.message : 'Falha desconhecida' });
  }
};
