/**
 * Cliente do motor WebLLM (etapa 7.1). Um único worker e um único modelo por vez.
 *
 * - Carga só por pedido explícito do usuário (nunca automática), com progresso real do WebLLM.
 * - Cancelar a carga encerra o worker: o download para e os arquivos já completos ficam no
 *   cache para a próxima tentativa (o WebLLM só grava arquivos inteiros).
 * - Gerações entram numa fila (uma de cada vez); `interrupt()` interrompe a atual.
 * - Perda do dispositivo WebGPU ou falha do worker: encerra tudo com segurança e volta a
 *   "ocioso" com a mensagem do erro; o jogo segue com o narrador local.
 */
import type { ChatCompletionMessageParam, MLCEngineInterface, ResponseFormat } from '@mlc-ai/web-llm';
import { findCandidate } from '@/data/ai/webllmModels';
import { appConfig } from './cache';
import { registerEngineClient } from './engineRegistry';

/** Onde o modelo roda: no worker (padrão) ou na página, quando o navegador não inicia o worker. */
export type EngineMode = 'worker' | 'main-thread';

export class WorkerStartError extends Error {
  override name = 'WorkerStartError';
}

export type EngineStatus =
  | { phase: 'idle'; lastError: string | null }
  | { phase: 'loading'; modelId: string; progress: number; text: string; startedAt: number }
  | { phase: 'ready'; modelId: string; loadMs: number; mode: EngineMode }
  | { phase: 'generating'; modelId: string };

export interface GenerateOptions {
  maxTokens: number;
  temperature?: number;
  /** JSON estruturado: `{ type: 'json_object', schema }` (schema em texto JSON Schema). */
  responseFormat?: ResponseFormat;
  onDelta?: (text: string) => void;
}

export interface GenerateMetrics {
  promptTokens: number | null;
  completionTokens: number | null;
  /** Medido no navegador (relógio de parede). */
  wallMs: number;
  /** Medido no navegador: tempo até o primeiro trecho. */
  firstTokenMs: number | null;
  /** Fornecidos pelo WebLLM em `usage.extra`, quando existirem. */
  prefillTokensPerSec: number | null;
  decodeTokensPerSec: number | null;
  finishReason: string | null;
}

export interface GenerateResult {
  text: string;
  metrics: GenerateMetrics;
  interrupted: boolean;
}

type Listener = (s: EngineStatus) => void;

const num = (v: unknown) => (typeof v === 'number' && Number.isFinite(v) ? v : null);

export function describeEngineError(e: unknown): { message: string; deviceLost: boolean } {
  const name = e instanceof Error ? e.name : '';
  const raw = e instanceof Error ? e.message : String(e);
  const deviceLost = /DeviceLost|device (was )?lost/i.test(`${name} ${raw}`);
  // mapAsync abortado: o buffer foi destruído antes da leitura, o que acontece quando o dispositivo
  // WebGPU é perdido (memória de vídeo insuficiente ou o driver reiniciou a placa, por exemplo o TDR do Windows).
  // O WebLLM descarrega o modelo sozinho quando perde a placa de vídeo; a próxima chamada recebe
  // ModelNotLoadedError. Tratado como perda do dispositivo: o cliente volta a "nenhum modelo".
  if (/ModelNotLoaded|Model not loaded/i.test(`${name} ${raw}`))
    return {
      deviceLost: true,
      message:
        'O modelo saiu da memória sem o jogo pedir: a biblioteca WebLLM o descarrega quando perde a placa de vídeo (falta de memória de vídeo ou driver reiniciado). Os arquivos continuam no cache; carregue de novo ou use um modelo menor (Qwen3 1,7B ou 0,6B).',
    };
  if (/mapAsync|unmapped before mapping/i.test(raw))
    return {
      deviceLost: true,
      message:
        'A placa de vídeo interrompeu o modelo no meio de uma operação (WebGPU: buffer liberado antes da leitura). Isso costuma ser falta de memória de vídeo ou o driver reiniciando a placa. O modelo foi liberado; os arquivos baixados continuam no cache. Feche outras abas e programas que usem a placa e tente de novo, ou use um modelo menor (Qwen3 1,7B ou 0,6B).',
    };
  if (deviceLost) return { deviceLost, message: 'A placa de vídeo foi reiniciada ou ficou sem memória (dispositivo WebGPU perdido). O modelo foi liberado; tente um modelo menor ou recarregue.' };
  if (/WebGPUNotAvailable|WebGPUNotFound|navigator\.gpu/i.test(`${name} ${raw}`)) return { deviceLost, message: 'WebGPU indisponível neste navegador ou aparelho.' };
  if (/ShaderF16/i.test(`${name} ${raw}`)) return { deviceLost, message: 'Este adaptador não suporta shader-f16, exigido por este modelo.' };
  if (/QuotaExceeded|quota/i.test(`${name} ${raw}`)) return { deviceLost, message: 'Espaço de armazenamento insuficiente para o modelo.' };
  if (/Content Security Policy|violates the document/i.test(raw)) return { deviceLost, message: 'A política de segurança desta página bloqueou o download (CSP connect-src). Rode o jogo localmente ou num endereço HTTPS próprio.' };
  if (/\b404\b/.test(raw)) return { deviceLost, message: 'Arquivo do modelo não encontrado no servidor (HTTP 404).' };
  if (/\b403\b/.test(raw)) return { deviceLost, message: 'O servidor recusou o acesso aos arquivos do modelo (HTTP 403).' };
  if (/WorkerStartError/.test(name)) return { deviceLost, message: `O navegador não iniciou o worker de inferência: ${raw.slice(0, 160)}` };
  if (/on 'Cache'.*Request failed|Cache\.add/i.test(raw)) return { deviceLost, message: 'Um arquivo do modelo não pôde ser baixado: o servidor respondeu com erro (por exemplo HTTP 404 ou 5xx) ou a conexão caiu no meio do download. Os arquivos já completos ficam no cache; use "Tentar novamente".' };
  if (/fetch|network|Failed to fetch|NetworkError/i.test(raw)) return { deviceLost, message: 'Falha de rede ao baixar o modelo. Os arquivos já completos ficam no cache; tente de novo.' };
  return { deviceLost, message: `Falha do WebLLM: ${raw.slice(0, 240)}` };
}

export class WebLlmEngineClient {
  private worker: Worker | null = null;
  private engine: MLCEngineInterface | null = null;
  private status: EngineStatus = { phase: 'idle', lastError: null };
  private listeners = new Set<Listener>();
  private queue: Promise<unknown> = Promise.resolve();
  private loadToken = 0;
  private interrupted = false;
  private loadMs = 0;
  private mode: EngineMode = 'worker';
  private mainEngine: MLCEngineInterface | null = null;

  constructor(private readonly createWorker: () => Worker = () => new Worker(new URL('../../workers/webllm.worker.ts', import.meta.url), { type: 'module' })) {}

  getStatus() {
    return this.status;
  }

  subscribe(fn: Listener) {
    this.listeners.add(fn);
    fn(this.status);
    return () => {
      this.listeners.delete(fn);
    };
  }

  private set(s: EngineStatus) {
    this.status = s;
    for (const l of this.listeners) l(s);
  }

  /** Carrega (e baixa, se preciso) um modelo. Só chame após autorização explícita do usuário. */
  async load(modelId: string): Promise<{ ok: true; loadMs: number } | { ok: false; error: string }> {
    if (!findCandidate(modelId)) return { ok: false, error: 'Modelo fora da lista avaliada.' };
    if (this.status.phase === 'generating') return { ok: false, error: 'Aguarde a geração atual terminar.' };
    await this.release(); // nunca dois modelos ao mesmo tempo
    const token = ++this.loadToken;
    const startedAt = performance.now();
    this.set({ phase: 'loading', modelId, progress: 0, text: 'Preparando…', startedAt });
    const onProgress = (r: { progress: number; text: string }) => {
      if (token === this.loadToken) this.set({ phase: 'loading', modelId, progress: Math.max(0, Math.min(1, r.progress)), text: r.text.slice(0, 200), startedAt });
    };
    let mode: EngineMode = 'worker';
    try {
      const lib = await import('@mlc-ai/web-llm');
      const engineConfig = { appConfig: await appConfig(), initProgressCallback: onProgress };
      let engine: MLCEngineInterface;
      try {
        engine = await this.loadInWorker(lib.CreateWebWorkerMLCEngine, modelId, engineConfig);
      } catch (e) {
        if (!(e instanceof WorkerStartError) || token !== this.loadToken) throw e;
        // O navegador não iniciou o worker: carrega pela API oficial na thread principal.
        mode = 'main-thread';
        this.worker?.terminate();
        this.worker = null;
        onProgress({ progress: 0, text: 'Worker indisponível neste navegador; carregando na página…' });
        const main = new lib.MLCEngine(engineConfig);
        this.mainEngine = main;
        await main.reload(modelId);
        engine = main;
      }
      if (token !== this.loadToken) {
        await engine.unload().catch(() => undefined);
        return { ok: false, error: 'Carga cancelada.' };
      }
      this.engine = engine;
      const loadMs = Math.round(performance.now() - startedAt);
      this.loadMs = loadMs;
      this.mode = mode;
      this.set({ phase: 'ready', modelId, loadMs, mode });
      return { ok: true, loadMs };
    } catch (e) {
      if (token !== this.loadToken) return { ok: false, error: 'Carga cancelada.' };
      const d = describeEngineError(e);
      this.teardown(d.message);
      return { ok: false, error: d.message };
    }
  }

  /** Cria o worker e o motor; rejeita com WorkerStartError se o worker não iniciar. */
  private loadInWorker(
    create: (w: Worker, id: string, cfg: object) => Promise<MLCEngineInterface>,
    modelId: string,
    cfg: object,
  ): Promise<MLCEngineInterface> {
    let worker: Worker;
    try {
      worker = this.createWorker();
    } catch (e) {
      return Promise.reject(new WorkerStartError(e instanceof Error ? e.message : 'falha ao criar o worker'));
    }
    this.worker = worker;
    return new Promise((resolve, reject) => {
      let settled = false;
      worker.onerror = (ev) => {
        ev.preventDefault?.();
        if (!settled) {
          settled = true;
          reject(new WorkerStartError((ev as ErrorEvent).message || 'o worker não iniciou'));
        } else this.fail(new Error('O worker de inferência parou inesperadamente.'));
      };
      create(worker, modelId, cfg).then(
        (eng) => {
          settled = true;
          resolve(eng);
        },
        (err) => {
          settled = true;
          reject(err);
        },
      );
    });
  }

  /** Cancela uma carga em andamento encerrando o worker. */
  cancelLoad() {
    if (this.status.phase !== 'loading') return;
    this.loadToken++;
    void this.mainEngine?.unload().catch(() => undefined); // interrompe o download na thread principal
    this.teardown(null);
  }

  /** Enfileira uma geração. Nunca altera estado do jogo: devolve só texto e métricas. */
  generate(messages: ChatCompletionMessageParam[], opts: GenerateOptions): Promise<{ ok: true; result: GenerateResult } | { ok: false; error: string }> {
    const run = async () => {
      const engine = this.engine;
      if (!engine || this.status.phase !== 'ready') return { ok: false as const, error: 'Nenhum modelo carregado.' };
      const modelId = this.status.modelId;
      const candidate = findCandidate(modelId);
      this.interrupted = false;
      this.set({ phase: 'generating', modelId });
      const t0 = performance.now();
      let first: number | null = null;
      let text = '';
      let finishReason: string | null = null;
      let usage: Record<string, unknown> | null = null;
      try {
        const stream = await engine.chat.completions.create({
          messages,
          stream: true,
          stream_options: { include_usage: true },
          max_tokens: opts.maxTokens,
          temperature: opts.temperature ?? 0.8,
          response_format: opts.responseFormat,
          ...(candidate?.supportsThinkingToggle ? { extra_body: { enable_thinking: false } } : {}),
        });
        for await (const chunk of stream) {
          const delta = chunk.choices[0]?.delta?.content ?? '';
          if (delta) {
            if (first === null) first = performance.now() - t0;
            text += delta;
            opts.onDelta?.(text);
          }
          finishReason = chunk.choices[0]?.finish_reason ?? finishReason;
          if (chunk.usage) usage = chunk.usage as unknown as Record<string, unknown>;
        }
        const extra = (usage?.extra ?? {}) as Record<string, unknown>;
        this.set({ phase: 'ready', modelId, loadMs: this.loadMs, mode: this.mode });
        return {
          ok: true as const,
          result: {
            text,
            interrupted: this.interrupted,
            metrics: {
              promptTokens: num(usage?.prompt_tokens),
              completionTokens: num(usage?.completion_tokens),
              wallMs: Math.round(performance.now() - t0),
              firstTokenMs: first === null ? null : Math.round(first),
              prefillTokensPerSec: num(extra.prefill_tokens_per_s),
              decodeTokensPerSec: num(extra.decode_tokens_per_s),
              finishReason,
            },
          },
        };
      } catch (e) {
        const d = describeEngineError(e);
        if (d.deviceLost) this.teardown(d.message);
        else this.set({ phase: 'ready', modelId, loadMs: this.loadMs, mode: this.mode });
        return { ok: false as const, error: d.message };
      }
    };
    const p = this.queue.then(run, run);
    this.queue = p.catch(() => undefined);
    return p;
  }

  /** Interrompe a geração atual (o texto parcial é devolvido e marcado como interrompido). */
  async interrupt() {
    if (this.status.phase !== 'generating' || !this.engine) return;
    this.interrupted = true;
    await this.engine.interruptGenerate();
  }

  /** Libera o modelo da memória de vídeo. O cache em disco continua (use cache.ts para excluir). */
  async release() {
    this.loadToken++;
    const engine = this.engine;
    this.engine = null;
    if (engine) await engine.unload().catch(() => undefined);
    this.teardown(null);
  }

  private fail(e: unknown) {
    this.loadToken++;
    this.teardown(describeEngineError(e).message);
  }

  private teardown(lastError: string | null) {
    this.engine = null;
    this.mainEngine = null;
    this.worker?.terminate();
    this.worker = null;
    this.set({ phase: 'idle', lastError });
  }
}

let shared: WebLlmEngineClient | null = null;
/** Instância única: garante um só modelo na memória por padrão. */
export function getEngineClient() {
  if (!shared) {
    shared = new WebLlmEngineClient();
    registerEngineClient(shared);
  }
  return shared;
}
