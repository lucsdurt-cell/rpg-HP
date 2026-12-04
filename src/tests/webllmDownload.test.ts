/**
 * Etapa 7.1 — correção do download WebLLM: diagnóstico de acesso, worker com alternativa na
 * thread principal e variantes q4f32_1. Sem rede e sem GPU: tudo simulado.
 */
import { describe, expect, it, vi } from 'vitest';
import { prebuiltAppConfig } from '@mlc-ai/web-llm';
import type * as WebLlm from '@mlc-ai/web-llm';
import { f32Alternative, findCandidate, WEBLLM_CANDIDATES } from '@/data/ai/webllmModels';
import { explainAccess, modelFileUrls, probeModelAccess, type AccessCheck } from '@/services/webllm/diagnostics';
import { describeEngineError } from '@/services/webllm/engineClient';

const rec = prebuiltAppConfig.model_list.find((m) => m.model_id === 'Qwen3-4B-q4f16_1-MLC')!;

describe('arquivos oficiais do Qwen3 4B', () => {
  it('o catálogo da versão instalada tem o id exato e os endereços oficiais', () => {
    expect(rec).toBeDefined();
    const u = modelFileUrls(rec);
    expect(u.manifest).toBe('https://huggingface.co/mlc-ai/Qwen3-4B-q4f16_1-MLC/resolve/main/tensor-cache.json');
    expect(u.config).toBe('https://huggingface.co/mlc-ai/Qwen3-4B-q4f16_1-MLC/resolve/main/mlc-chat-config.json');
    expect(u.wasm).toMatch(/^https:\/\/raw\.githubusercontent\.com\/mlc-ai\/binary-mlc-llm-libs\/.+Qwen3-4B-q4f16_1.+\.wasm$/);
  });
  it('variantes q4f32_1 existem no catálogo e são sugeridas como alternativa', () => {
    expect(f32Alternative('Qwen3-4B-q4f16_1-MLC')?.id).toBe('Qwen3-4B-q4f32_1-MLC');
    expect(f32Alternative('Phi-4-mini-instruct-q4f16_1-MLC')).toBeNull();
    for (const c of WEBLLM_CANDIDATES.filter((x) => x.quantization === 'q4f32_1')) {
      expect(prebuiltAppConfig.model_list.some((m) => m.model_id === c.id)).toBe(true);
      expect(c.needsShaderF16).toBe(false);
    }
    expect(findCandidate('Qwen3-4B-q4f16_1-MLC')?.quantization).toBe('q4f16_1');
  });
});

const res = (status: number, body: unknown = {}) => ({ ok: status >= 200 && status < 300, status, json: async () => body }) as Response;

describe('diagnóstico de acesso', () => {
  it('tudo acessível: sem causa, manifesto guardado para o tamanho', async () => {
    const manifest = { records: [{ nbytes: 10 }, { nbytes: 20 }] };
    const f = vi.fn(async (url: string, _init?: RequestInit) => res(200, url.endsWith('tensor-cache.json') ? manifest : {}));
    const r = await probeModelAccess('Qwen3-4B-q4f16_1-MLC', { fetchImpl: f as unknown as typeof fetch, listenCsp: () => () => undefined });
    expect(r.ok).toBe(true);
    expect(r.cause).toBeNull();
    expect(r.manifest).toEqual(manifest);
    expect(f).toHaveBeenCalledTimes(3);
    expect(f.mock.calls[2]?.[1]).toMatchObject({ method: 'HEAD' }); // a biblioteca .wasm não é baixada no teste
  });
  it('bloqueio por CSP (como no artifact do claude.ai) é identificado e explicado', async () => {
    let emit: (u: string) => void = () => undefined;
    const f = vi.fn(async (url: string) => {
      emit(url);
      throw new TypeError('Failed to fetch');
    });
    const r = await probeModelAccess('Qwen3-4B-q4f16_1-MLC', { fetchImpl: f as unknown as typeof fetch, listenCsp: (on) => ((emit = on), () => undefined) });
    expect(r.ok).toBe(false);
    expect(r.checks.every((c) => c.kind === 'csp')).toBe(true);
    expect(r.cause).toMatch(/Content-Security-Policy/);
    expect(r.cause).toMatch(/huggingface\.co e raw\.githubusercontent\.com/);
    expect(r.cause).toMatch(/npm run dev/);
  });
  it('rede/CORS sem CSP, 403 e 404 têm mensagens diferentes', () => {
    const c = (kind: AccessCheck['kind'], status: number | null = null): AccessCheck => ({ label: 'x', url: 'https://huggingface.co/a', kind, status, detail: '' });
    expect(explainAccess([c('network')])).toMatch(/Sem conexão com huggingface\.co/);
    expect(explainAccess([c('http-403', 403)])).toMatch(/HTTP 403/);
    expect(explainAccess([c('http-404', 404)])).toMatch(/HTTP 404/);
    expect(explainAccess([c('http', 503)])).toMatch(/503/);
    expect(explainAccess([c('ok', 200)])).toBeNull();
  });
  it('falha de rede sem evento de CSP é classificada como rede', async () => {
    const f = vi.fn(async () => {
      throw new TypeError('Failed to fetch');
    });
    const r = await probeModelAccess('Qwen3-0.6B-q4f16_1-MLC', { fetchImpl: f as unknown as typeof fetch, listenCsp: () => () => undefined });
    expect(r.checks.every((c) => c.kind === 'network')).toBe(true);
  });
  it('erros do motor viram mensagens precisas', () => {
    expect(describeEngineError(new Error("Refused to connect because it violates the document's Content Security Policy")).message).toMatch(/CSP/);
    expect(describeEngineError(new Error('Cannot fetch ... status 404')).message).toMatch(/404/);
    expect(describeEngineError(new Error('HTTP 403 Forbidden')).message).toMatch(/403/);
    expect(describeEngineError(new TypeError("Failed to execute 'add' on 'Cache': Request failed")).message).toMatch(/não pôde ser baixado/);
    const abort = Object.assign(new Error("Failed to execute 'mapAsync' on 'GPUBuffer': Buffer was unmapped before mapping was resolved."), { name: 'AbortError' });
    expect(describeEngineError(abort)).toMatchObject({ deviceLost: true });
    expect(describeEngineError(abort).message).toMatch(/memória de vídeo/);
    const notLoaded = Object.assign(new Error('Model not loaded before trying to complete ChatCompletionRequest.'), { name: 'ModelNotLoadedError' });
    expect(describeEngineError(notLoaded)).toMatchObject({ deviceLost: true });
  });
});

// ---- worker que não inicia → API oficial na thread principal ----
const fake = vi.hoisted(() => ({ createWorker: vi.fn(), reload: vi.fn(), unload: vi.fn(async () => undefined) }));
vi.mock('@mlc-ai/web-llm', async (orig) => {
  const real = await orig<typeof WebLlm>();
  class MLCEngine {
    constructor(public cfg: { initProgressCallback: (r: object) => void }) {}
    reload = async (id: string) => {
      this.cfg.initProgressCallback({ progress: 1, text: 'pronto', timeElapsed: 0 });
      return fake.reload(id);
    };
    unload = fake.unload;
    interruptGenerate = vi.fn();
  }
  return { ...real, CreateWebWorkerMLCEngine: fake.createWorker, MLCEngine };
});

describe('inicialização do worker', () => {
  it('worker que falha ao iniciar: carrega pela thread principal e informa o modo', async () => {
    const { WebLlmEngineClient } = await import('@/services/webllm/engineClient');
    const worker = { terminate: vi.fn(), onerror: null as null | ((e: unknown) => void) } as unknown as Worker & { onerror: (e: unknown) => void };
    fake.createWorker.mockImplementation(() => {
      setTimeout(() => worker.onerror({ message: 'script do worker bloqueado', preventDefault: () => undefined }), 0);
      return new Promise(() => undefined); // nunca responde: o worker não subiu
    });
    const c = new WebLlmEngineClient(() => worker);
    const r = await c.load('Qwen3-0.6B-q4f16_1-MLC');
    expect(r.ok).toBe(true);
    expect(fake.reload).toHaveBeenCalledWith('Qwen3-0.6B-q4f16_1-MLC');
    expect(worker.terminate).toHaveBeenCalled();
    expect(c.getStatus()).toMatchObject({ phase: 'ready', mode: 'main-thread' });
  });
  it('erro do próprio WebLLM (não do worker) não troca de modo: mostra o erro e permite tentar de novo', async () => {
    const { WebLlmEngineClient } = await import('@/services/webllm/engineClient');
    fake.reload.mockClear();
    fake.createWorker.mockRejectedValueOnce(new Error('Failed to fetch'));
    const c = new WebLlmEngineClient(() => ({ terminate: vi.fn(), onerror: null }) as unknown as Worker);
    const r = await c.load('Qwen3-0.6B-q4f16_1-MLC');
    expect(r.ok).toBe(false);
    expect(fake.reload).not.toHaveBeenCalled();
    expect(c.getStatus().phase).toBe('idle');
    fake.createWorker.mockResolvedValueOnce({ unload: vi.fn(), interruptGenerate: vi.fn(), chat: { completions: { create: vi.fn() } } });
    expect((await c.load('Qwen3-0.6B-q4f16_1-MLC')).ok).toBe(true); // nova tentativa funciona
  });
});
