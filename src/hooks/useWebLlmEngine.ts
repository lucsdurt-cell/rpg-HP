import { useSyncExternalStore } from 'react';
import { getEngineClient, type EngineStatus } from '@/services/webllm/engineClient';

/** Estado do motor WebLLM. Não carrega o pacote nem cria o worker: só observa. */
export function useWebLlmEngine(): EngineStatus {
  const client = getEngineClient();
  return useSyncExternalStore(
    (cb) => client.subscribe(() => cb()),
    () => client.getStatus(),
    () => client.getStatus(),
  );
}
