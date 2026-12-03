import { describe, expect, it, vi, beforeEach } from 'vitest';
import { prebuiltAppConfig } from '@mlc-ai/web-llm';
import type * as WebLlm from '@mlc-ai/web-llm';
import { DEFAULT_PROFILE_CANDIDATE, WEBLLM_CANDIDATES, WEBLLM_PACKAGE_VERSION } from '@/data/ai/webllmModels';
import { BATTERY, INTENT_JSON_SCHEMA, NARRATION_JSON_SCHEMA } from '@/data/ai/webllmBattery';
import { assessModel, assessPlatform, formatBytes, type CompatReport } from '@/engine/ai/webllmAssess';
import { checkPortuguese, missingGroups, repetitionRatio, similarity, stats } from '@/engine/ai/batteryScoring';
import { parseModelJson } from '@/services/webllm/battery';
import { sumManifestBytes } from '@/services/webllm/cache';
import pkg from '../../package.json';

const good: CompatReport = {
  secureContext: true, hasWebGpuApi: true, adapterFound: true, adapterError: null, vendor: 'nvidia', architecture: 'ampere', description: null,
  isFallbackAdapter: false, shaderF16: true, maxBufferSize: 2 ** 31, maxStorageBufferBindingSize: 2 ** 31, deviceMemoryGB: 8,
  storageQuotaBytes: 50 * 2 ** 30, storageUsageBytes: 0, storagePersisted: true, crossOriginIsolated: false, userAgent: 'teste',
};

describe('catálogo WebLLM', () => {
  it('a versão fixada no package.json é a documentada', () => {
    expect(pkg.dependencies['@mlc-ai/web-llm']).toBe(WEBLLM_PACKAGE_VERSION);
  });
  it.each(WEBLLM_CANDIDATES.map((c) => [c.id, c] as const))('%s existe no catálogo oficial com os mesmos requisitos', (_id, c) => {
    const rec = prebuiltAppConfig.model_list.find((m) => m.model_id === c.id);
    expect(rec).toBeDefined();
    expect(rec!.vram_required_MB).toBe(c.vramMB);
    expect(rec!.low_resource_required ?? false).toBe(c.lowResource);
    expect(rec!.overrides?.context_window_size).toBe(c.contextWindow);
    expect((rec!.required_features ?? []).includes('shader-f16')).toBe(c.needsShaderF16);
  });
  it('cada perfil tem candidato padrão existente e licenças marcadas como não verificadas', () => {
    for (const id of Object.values(DEFAULT_PROFILE_CANDIDATE)) expect(WEBLLM_CANDIDATES.some((c) => c.id === id)).toBe(true);
    expect(WEBLLM_CANDIDATES.every((c) => c.licenseVerified === false && c.license.includes('verificar'))).toBe(true);
  });
});

describe('avaliação de compatibilidade', () => {
  it('sem contexto seguro ou sem WebGPU é improvável', () => {
    expect(assessPlatform({ ...good, secureContext: false }).verdict).toBe('unlikely');
    expect(assessPlatform({ ...good, hasWebGpuApi: false, adapterFound: false }).verdict).toBe('unlikely');
  });
  it('adaptador de software ou sem f16 fica incerto', () => {
    expect(assessPlatform({ ...good, isFallbackAdapter: true }).verdict).toBe('uncertain');
    expect(assessPlatform({ ...good, shaderF16: false }).verdict).toBe('uncertain');
  });
  it('nunca afirma certeza absoluta sobre a VRAM', () => {
    const a = assessModel(good, { id: 'x', vramMB: 1400, lowResource: true, needsShaderF16: false, downloadBytes: null });
    expect(a.verdict).toBe('likely');
    expect(a.reasons.join(' ')).toMatch(/não permite confirmar/);
  });
  it('memória não informada → incerto; espaço insuficiente → improvável; f16 exigido sem suporte → improvável', () => {
    expect(assessModel({ ...good, deviceMemoryGB: null }, { id: 'x', vramMB: 1400, lowResource: true, needsShaderF16: false, downloadBytes: null }).verdict).toBe('uncertain');
    expect(assessModel({ ...good, storageQuotaBytes: 2 ** 30 }, { id: 'x', vramMB: 1400, lowResource: true, needsShaderF16: false, downloadBytes: 2 * 2 ** 30 }).verdict).toBe('unlikely');
    expect(assessModel({ ...good, shaderF16: false }, { id: 'x', vramMB: 1400, lowResource: true, needsShaderF16: true, downloadBytes: null }).verdict).toBe('unlikely');
  });
  it('formata bytes em português', () => {
    expect(formatBytes(1.5 * 2 ** 30)).toBe('1,5 GB');
    expect(formatBytes(null)).toBe('—');
  });
});

describe('heurísticas da bateria', () => {
  it('distingue português de inglês', () => {
    expect(checkPortuguese('O salão estava iluminado por velas que flutuavam sobre as mesas, e você sentiu o cheiro do banquete.').ok).toBe(true);
    expect(checkPortuguese('The hall was lit by candles that floated above the tables and you smelled the feast.').ok).toBe(false);
    expect(checkPortuguese('Ela estava a correr para a casa de banho da escola com a rapariga nova.').europeanMarkers.length).toBeGreaterThan(0);
  });
  it('detecta repetição e semelhança', () => {
    expect(repetitionRatio('a porta range a porta range a porta range a porta range')).toBeGreaterThan(0.15);
    expect(repetitionRatio('O vento frio entrava pelas frestas da janela antiga.')).toBe(0);
    expect(similarity('o gato subiu no telhado', 'o gato subiu no telhado')).toBe(1);
  });
  it('grupos de termos ignoram acentos e caixa', () => {
    expect(missingGroups('Bartolomeu pousou; você deve TRÊS galeões a Fred', [['bartolomeu'], ['3', 'tres'], ['fred']])).toEqual([]);
    expect(missingGroups('nada', [['fred']])).toEqual([['fred']]);
  });
  it('estatística sem amostras devolve null (nunca inventa)', () => {
    expect(stats([null, null])).toEqual({ n: 0, mean: null, min: null, max: null });
    expect(stats([10, 20, null]).mean).toBe(15);
  });
  it('JSON: direto, recuperado de cercas e inválido', () => {
    expect(parseModelJson('{"a":1}')).toMatchObject({ ok: true, recovered: false });
    expect(parseModelJson('Aqui está:\n```json\n{"a":1}\n```')).toMatchObject({ ok: true, recovered: true });
    expect(parseModelJson('{"blocks": [').ok).toBe(false);
  });
  it('esquemas JSON são válidos e a bateria cobre os sete critérios', () => {
    expect(() => JSON.parse(NARRATION_JSON_SCHEMA)).not.toThrow();
    expect(() => JSON.parse(INTENT_JSON_SCHEMA)).not.toThrow();
    expect(BATTERY.map((b) => b.id).sort()).toEqual(['dialogue', 'free-action', 'json', 'long-session', 'narrative', 'recall', 'rules']);
  });
  it('soma o manifesto de pesos e rejeita formatos estranhos', () => {
    expect(sumManifestBytes({ records: [{ nbytes: 10 }, { nbytes: 5 }] })).toBe(15);
    expect(sumManifestBytes({ records: [{ nbytes: -1 }] })).toBeNull();
    expect(sumManifestBytes(null)).toBeNull();
  });
});

// ---- Cliente do motor com WebLLM simulado (sem GPU, sem rede) ----
const fake = vi.hoisted(() => ({ create: vi.fn(), unload: vi.fn(async () => undefined), interrupt: vi.fn(async () => undefined), completions: vi.fn() }));
vi.mock('@mlc-ai/web-llm', async (orig) => {
  const real = await orig<typeof WebLlm>();
  return { ...real, CreateWebWorkerMLCEngine: fake.create };
});

const { WebLlmEngineClient, describeEngineError } = await import('@/services/webllm/engineClient');
const fakeWorker = () => ({ terminate: vi.fn(), onerror: null }) as unknown as Worker;
async function* chunks(parts: string[], usage: object | null = { prompt_tokens: 10, completion_tokens: 3, extra: { decode_tokens_per_s: 12.5 } }) {
  for (const p of parts) yield { choices: [{ delta: { content: p }, finish_reason: null }] };
  yield { choices: [{ delta: {}, finish_reason: 'stop' }], usage };
}
const engine = () => ({ unload: fake.unload, interruptGenerate: fake.interrupt, chat: { completions: { create: fake.completions } } });

describe('cliente do motor WebLLM (simulado)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });
  it('recusa modelos fora da lista avaliada', async () => {
    const c = new WebLlmEngineClient(fakeWorker);
    expect(await c.load('modelo-inventado')).toEqual({ ok: false, error: 'Modelo fora da lista avaliada.' });
    expect(fake.create).not.toHaveBeenCalled();
  });
  it('carrega com progresso, gera em streaming e libera', async () => {
    const seen: string[] = [];
    fake.create.mockImplementation(async (_w: unknown, _id: string, cfg: { initProgressCallback: (r: object) => void; appConfig: { cacheBackend: string } }) => {
      expect(cfg.appConfig.cacheBackend).toBe('cache');
      cfg.initProgressCallback({ progress: 0.5, text: 'baixando', timeElapsed: 1 });
      return engine();
    });
    fake.completions.mockImplementation(async (req: { extra_body?: { enable_thinking: boolean } }) => {
      expect(req.extra_body?.enable_thinking).toBe(false); // Qwen3: raciocínio desligado
      return chunks(['Olá', ', mundo']);
    });
    const c = new WebLlmEngineClient(fakeWorker);
    c.subscribe((s) => seen.push(s.phase));
    const l = await c.load('Qwen3-0.6B-q4f16_1-MLC');
    expect(l.ok).toBe(true);
    expect(seen).toContain('loading');
    const deltas: string[] = [];
    const g = await c.generate([{ role: 'user', content: 'oi' }], { maxTokens: 20, onDelta: (t) => deltas.push(t) });
    expect(g.ok && g.result.text).toBe('Olá, mundo');
    expect(g.ok && g.result.metrics.decodeTokensPerSec).toBe(12.5);
    expect(g.ok && g.result.metrics.finishReason).toBe('stop');
    expect(deltas).toEqual(['Olá', 'Olá, mundo']);
    await c.release();
    expect(fake.unload).toHaveBeenCalled();
    expect(c.getStatus().phase).toBe('idle');
  });
  it('enfileira gerações (uma de cada vez)', async () => {
    fake.create.mockResolvedValue(engine());
    let active = 0;
    let maxActive = 0;
    fake.completions.mockImplementation(async () => {
      active++;
      maxActive = Math.max(maxActive, active);
      await new Promise((r) => setTimeout(r, 5));
      active--;
      return chunks(['x']);
    });
    const c = new WebLlmEngineClient(fakeWorker);
    await c.load('Llama-3.2-1B-Instruct-q4f16_1-MLC');
    const rs = await Promise.all([1, 2, 3].map(() => c.generate([{ role: 'user', content: 'a' }], { maxTokens: 5 })));
    expect(rs.every((r) => r.ok)).toBe(true);
    expect(maxActive).toBe(1);
  });
  it('cancelar a carga encerra o worker e volta a ocioso', async () => {
    const w = fakeWorker();
    let resolve!: (v: unknown) => void;
    fake.create.mockImplementation(() => new Promise((r) => (resolve = r)));
    const c = new WebLlmEngineClient(() => w);
    const p = c.load('Qwen3-0.6B-q4f16_1-MLC');
    await vi.waitFor(() => expect(fake.create).toHaveBeenCalled());
    c.cancelLoad();
    expect(w.terminate).toHaveBeenCalled();
    resolve(engine());
    expect(await p).toEqual({ ok: false, error: 'Carga cancelada.' });
    expect(c.getStatus().phase).toBe('idle');
  });
  it('perda do dispositivo WebGPU libera tudo com mensagem clara', async () => {
    fake.create.mockResolvedValue(engine());
    fake.completions.mockRejectedValue(Object.assign(new Error('GPU device was lost'), { name: 'DeviceLostError' }));
    const w = fakeWorker();
    const c = new WebLlmEngineClient(() => w);
    await c.load('Qwen3-0.6B-q4f16_1-MLC');
    const g = await c.generate([{ role: 'user', content: 'a' }], { maxTokens: 5 });
    expect(g.ok).toBe(false);
    expect(w.terminate).toHaveBeenCalled();
    const s = c.getStatus();
    expect(s.phase === 'idle' && s.lastError).toMatch(/dispositivo WebGPU perdido/);
  });
  it('traduz erros comuns', () => {
    expect(describeEngineError(new Error('QuotaExceededError')).message).toMatch(/armazenamento/);
    expect(describeEngineError(new Error('Failed to fetch')).message).toMatch(/rede/);
  });
});
