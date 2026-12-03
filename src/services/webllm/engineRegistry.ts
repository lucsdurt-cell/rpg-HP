/**
 * Registro mínimo do cliente WebLLM (etapa 7.1). A loja da campanha consulta só este módulo
 * (alguns bytes), sem puxar o cliente nem a biblioteca para o pacote inicial: se nenhum
 * cliente foi criado nesta aba, não há modelo carregado e a narração continua local.
 */
import type { WebLlmEngineClient } from './engineClient';

let current: WebLlmEngineClient | null = null;

export function registerEngineClient(c: WebLlmEngineClient) {
  current = c;
}

/** Cliente com modelo pronto nesta aba, ou null. Nunca cria cliente nem carrega modelo. */
export function readyEngineClient(): WebLlmEngineClient | null {
  return current && current.getStatus().phase === 'ready' ? current : null;
}
