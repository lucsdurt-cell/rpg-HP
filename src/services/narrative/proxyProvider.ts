/**
 * Provedor narrativo via proxy HTTP (etapa 6, §97–§108). O navegador nunca fala direto com a API
 * do modelo nem conhece a chave: envia o pacote ao proxy configurado, que chama o provedor real.
 * Toda resposta passa por limites, esquema e validação de consistência; qualquer falha mantém a
 * narração local (o jogo continua funcionando sem IA).
 */
import type { NarrationRequest } from '@/engine/narrative/aiContext';
import { aiNarrationSchema, parseLimitedJson, proxyEnvelopeSchema, type AiNarration, type ProviderConfig } from '@/services/validation/aiSchemas';

export type ProxyResult =
  | { ok: true; narration: AiNarration; usage: { inputTokens: number; outputTokens: number } | null; provider: string }
  | { ok: false; error: string; kind: 'timeout' | 'network' | 'http' | 'invalid' | 'refused' | 'aborted' };

export async function requestNarration(cfg: ProviderConfig, req: NarrationRequest, opts: { fetchImpl?: typeof fetch; signal?: AbortSignal } = {}): Promise<ProxyResult> {
  const f = opts.fetchImpl ?? fetch;
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort('timeout'), cfg.timeoutMs);
  const onAbort = () => ctrl.abort('user');
  opts.signal?.addEventListener('abort', onAbort);
  try {
    const res = await f(cfg.endpoint, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ task: 'narrate', instructionsVersion: req.instructionsVersion, system: req.system, instructions: req.task, payload: req.payload }),
      signal: ctrl.signal,
      credentials: 'omit',
    });
    const raw = await res.text();
    if (!res.ok) return { ok: false, kind: 'http', error: `O proxy respondeu ${res.status}.` };
    const env = parseLimitedJson(raw);
    if (!env.ok) return { ok: false, kind: 'invalid', error: env.error };
    const e = proxyEnvelopeSchema.safeParse(env.value);
    if (!e.success) return { ok: false, kind: 'invalid', error: 'Resposta do proxy fora do formato esperado.' };
    if (!e.data.ok) return { ok: false, kind: 'refused', error: e.data.error ?? 'O provedor recusou o pedido.' };
    const n = aiNarrationSchema.safeParse(e.data.data);
    if (!n.success) return { ok: false, kind: 'invalid', error: 'Narração da IA fora do formato esperado.' };
    return { ok: true, narration: n.data, usage: e.data.usage ?? null, provider: e.data.provider ?? 'proxy' };
  } catch {
    if (ctrl.signal.aborted) return ctrl.signal.reason === 'user' ? { ok: false, kind: 'aborted', error: 'Pedido cancelado.' } : { ok: false, kind: 'timeout', error: 'O provedor demorou demais.' };
    return { ok: false, kind: 'network', error: 'Sem conexão com o proxy.' };
  } finally {
    clearTimeout(timer);
    opts.signal?.removeEventListener('abort', onAbort);
  }
}
