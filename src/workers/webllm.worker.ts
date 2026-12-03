/**
 * Worker de inferência WebLLM (etapa 7.1). Mantém o modelo fora da thread principal.
 * Só é criado quando o usuário pede para carregar um modelo; nunca no menu principal.
 */
import { WebWorkerMLCEngineHandler } from '@mlc-ai/web-llm';

const handler = new WebWorkerMLCEngineHandler();
self.onmessage = (msg: MessageEvent) => {
  handler.onmessage(msg);
};
