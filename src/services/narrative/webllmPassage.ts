/**
 * Narração de passagens pelo WebLLM (etapa 7.2 §38–§41): texto corrido, com streaming.
 *
 * - Só usa um modelo já carregado pelo jogador (nunca baixa nem carrega sozinho; nunca pago).
 * - Uma cena por geração (a janela dos modelos locais é de 4096 tokens).
 * - O texto parcial mostrado durante o streaming já vem limpo: raciocínio `<think>` nunca aparece.
 * - Cancelável (interrompe a geração; nada é gravado de um texto interrompido).
 * - A validação final é `checkPassageText`; qualquer falha mantém o texto do narrador local.
 */
import type { ChatCompletionMessageParam } from '@mlc-ai/web-llm';
import { findCandidate } from '@/data/ai/webllmModels';
import { WEBLLM_CONTEXT_SAFETY, WEBLLM_TEMPERATURE } from '@/data/rules/webllmRules';
import { cleanModelText, type PassagePrompt } from '@/engine/narrative/passageText';
import type { WebLlmEngineClient } from '@/services/webllm/engineClient';

export type PassageGeneration =
  | { ok: true; text: string; usage: { inputTokens: number; outputTokens: number }; provider: string }
  | { ok: false; kind: 'refused' | 'aborted' | 'failed' | 'cut'; error: string };

/** Tokens de saída para uma cena: o alvo em palavras (~1,6 token/palavra em português), dentro da janela. */
export function passageOutputTokens(prompt: PassagePrompt, contextWindow: number): number {
  const promptTokens = Math.ceil((prompt.system.length + prompt.user.length) / 4);
  const room = Math.floor(contextWindow * WEBLLM_CONTEXT_SAFETY) - promptTokens;
  return Math.max(0, Math.min(Math.ceil(prompt.targetWords.max * 1.6) + 40, room));
}

export async function narratePassageWebLlm(client: WebLlmEngineClient, prompt: PassagePrompt, opts: { signal?: AbortSignal; onText?: (cleanPartial: string) => void } = {}): Promise<PassageGeneration> {
  const status = client.getStatus();
  if (status.phase !== 'ready') return { ok: false, kind: 'refused', error: 'Nenhum modelo WebLLM carregado; texto local mantido.' };
  const window = findCandidate(status.modelId)?.contextWindow ?? 4096;
  const maxTokens = passageOutputTokens(prompt, window);
  if (maxTokens < 120) return { ok: false, kind: 'refused', error: 'O pedido não cabe na janela do modelo local.' };
  if (opts.signal?.aborted) return { ok: false, kind: 'aborted', error: 'Cancelado.' };
  const onAbort = () => void client.interrupt();
  opts.signal?.addEventListener('abort', onAbort);
  try {
    const messages: ChatCompletionMessageParam[] = [
      { role: 'system', content: prompt.system },
      { role: 'user', content: prompt.user },
    ];
    const r = await client.generate(messages, { maxTokens, temperature: WEBLLM_TEMPERATURE.narrate, onDelta: (t) => opts.onText?.(cleanModelText(t)) });
    if (opts.signal?.aborted || (r.ok && r.result.interrupted)) return { ok: false, kind: 'aborted', error: 'Geração interrompida; texto local mantido.' };
    if (!r.ok) return { ok: false, kind: 'failed', error: r.error };
    if (r.result.metrics.finishReason === 'length') return { ok: false, kind: 'cut', error: 'Texto cortado pelo limite do modelo; texto local mantido.' };
    return {
      ok: true,
      text: cleanModelText(r.result.text),
      usage: { inputTokens: r.result.metrics.promptTokens ?? 0, outputTokens: r.result.metrics.completionTokens ?? 0 },
      provider: `webllm:${status.modelId}`,
    };
  } finally {
    opts.signal?.removeEventListener('abort', onAbort);
  }
}
