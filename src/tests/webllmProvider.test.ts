import { describe, expect, it, vi } from 'vitest';
import { WEBLLM_BUDGET, WEBLLM_CONTEXT_SAFETY } from '@/data/rules/webllmRules';
import { compactNarrationRequest, estimateRequestTokens } from '@/engine/ai/compactContext';
import type { NarrationRequest } from '@/engine/narrative/aiContext';
import { buildWebLlmMessages, requestNarrationWebLlm } from '@/services/narrative/webllmProvider';
import { DEFAULT_WEBLLM_SETTINGS } from '@/services/validation/aiSchemas';
import type { EngineStatus, GenerateResult, WebLlmEngineClient } from '@/services/webllm/engineClient';

const req = (over: Partial<NarrationRequest['payload']['dados_nao_confiaveis']> = {}, situacao = 'Uma sala de aula fria.'): NarrationRequest => ({
  instructionsVersion: 't',
  system: 'Você é o narrador.',
  task: 'Narre.',
  payload: {
    preferencias: { extensao: 'adaptive', estilo: 'balanced', estilo_personalizado: 'gótico', perspectiva: 'second', dialogos: 'normal', humor: 'light' },
    protagonista: { nome: 'Iara', idade: 11 },
    cena: { titulo: 'Aula', local: 'Masmorras', situacao },
    presentes: [{ id: 'npc.snape', nome: 'Severo Snape', papel: 'professor', temperamento: 'severo' }],
    fatos_confirmados: [{ acao: 'brew', resultado: 'A poção ficou turva (falha).', reacoes: [], consequencias: ['Perde a chance de bônus'] }],
    falas_do_jogador: ['Desculpe, professor.'],
    dados_nao_confiaveis: { texto_do_jogador: 'Mexo a poção', memorias: [], resumo_recente: [], ...over },
  },
});

const metrics = (o: Partial<GenerateResult['metrics']> = {}): GenerateResult['metrics'] => ({ promptTokens: 100, completionTokens: 50, wallMs: 10, firstTokenMs: 1, prefillTokensPerSec: null, decodeTokensPerSec: 20, finishReason: 'stop', ...o });
const okJson = JSON.stringify({ blocks: [{ speakerKind: 'narrator', speakerId: null, text: 'A poção borbulha, turva, e o cheiro de enxofre sobe.' }] });

function fakeClient(outputs: Array<{ text: string; finishReason?: string }>, status: EngineStatus = { phase: 'ready', modelId: 'Qwen3-4B-q4f16_1-MLC', loadMs: 1, mode: 'worker' }) {
  const generate = vi.fn(async () => {
    const o = outputs.shift()!;
    return { ok: true as const, result: { text: o.text, interrupted: false, metrics: metrics({ finishReason: o.finishReason ?? 'stop' }) } };
  });
  return { client: { getStatus: () => status, generate, interrupt: vi.fn() } as unknown as WebLlmEngineClient, generate };
}

describe('compactação de contexto', () => {
  const big = req({ memorias: Array.from({ length: 12 }, (_, i) => `Memória ${i} `.repeat(60)), resumo_recente: ['a', 'b', 'c', 'd'] }, 'x'.repeat(3000));
  it('respeita o orçamento e informa o que descartou', () => {
    const r = compactNarrationRequest(big, { ...WEBLLM_BUDGET.economy, contextWindow: 4096, safety: WEBLLM_CONTEXT_SAFETY });
    expect(r.fits).toBe(true);
    expect(r.estimatedInputTokens).toBeLessThanOrEqual(r.inputBudget);
    expect(r.dropped.length).toBeGreaterThan(0);
    expect(r.request.payload.dados_nao_confiaveis.memorias.length).toBeLessThanOrEqual(WEBLLM_BUDGET.economy.maxMemories);
  });
  it('nunca remove fatos críticos (resultado, consequências, falas, presentes)', () => {
    const r = compactNarrationRequest(big, { ...WEBLLM_BUDGET.economy, contextWindow: 1200, safety: 0.85 });
    expect(r.request.payload.fatos_confirmados).toEqual(big.payload.fatos_confirmados);
    expect(r.request.payload.falas_do_jogador).toEqual(big.payload.falas_do_jogador);
    expect(r.request.payload.presentes).toEqual(big.payload.presentes);
  });
  it('janela pequena demais: não cabe e diz isso', () => {
    const r = compactNarrationRequest(req(), { ...WEBLLM_BUDGET.quality, contextWindow: 600, safety: 0.85 });
    expect(r.fits).toBe(false);
    expect(estimateRequestTokens(r.request)).toBeGreaterThan(r.inputBudget);
  });
});

describe('WebLLMProviderAdapter', () => {
  it('sem modelo carregado: recusa sem gerar (narrador local segue)', async () => {
    const { client, generate } = fakeClient([], { phase: 'idle', lastError: null });
    const r = await requestNarrationWebLlm(DEFAULT_WEBLLM_SETTINGS, req(), client);
    expect(r).toMatchObject({ ok: false, kind: 'refused' });
    expect(generate).not.toHaveBeenCalled();
  });
  it('narração válida vira o mesmo contrato do proxy', async () => {
    const { client, generate } = fakeClient([{ text: okJson }]);
    const r = await requestNarrationWebLlm(DEFAULT_WEBLLM_SETTINGS, req(), client);
    expect(r.ok && r.provider).toBe('webllm:Qwen3-4B-q4f16_1-MLC');
    expect(r.ok && r.usage).toEqual({ inputTokens: 100, outputTokens: 50 });
    const call = generate.mock.calls[0] as unknown as [unknown, { responseFormat: { type: string } }];
    expect(call[1].responseFormat.type).toBe('json_object');
  });
  it('JSON inválido: uma tentativa de reparo; depois desiste', async () => {
    const a = fakeClient([{ text: '{"blocks": [' }, { text: okJson }]);
    const r1 = await requestNarrationWebLlm(DEFAULT_WEBLLM_SETTINGS, req(), a.client);
    expect(r1.ok).toBe(true);
    expect(r1.ok && r1.meta?.repaired).toBe(true);
    const b = fakeClient([{ text: 'texto solto' }, { text: 'ainda errado' }]);
    const r2 = await requestNarrationWebLlm(DEFAULT_WEBLLM_SETTINGS, req(), b.client);
    expect(r2).toMatchObject({ ok: false, kind: 'invalid' });
    expect(b.generate).toHaveBeenCalledTimes(2);
  });
  it('resposta truncada ou repetitiva é recusada', async () => {
    const t = fakeClient([{ text: okJson, finishReason: 'length' }, { text: okJson, finishReason: 'length' }]);
    expect(await requestNarrationWebLlm(DEFAULT_WEBLLM_SETTINGS, req(), t.client)).toMatchObject({ ok: false, error: expect.stringMatching(/cortada/) });
    const loop = JSON.stringify({ blocks: [{ speakerKind: 'narrator', speakerId: null, text: 'a porta range '.repeat(30) }] });
    const rep = fakeClient([{ text: loop }, { text: loop }]);
    expect(await requestNarrationWebLlm(DEFAULT_WEBLLM_SETTINGS, req(), rep.client)).toMatchObject({ ok: false, error: expect.stringMatching(/repetição/) });
  });
  it('dados do jogo vão como DADOS, e o contexto de NPC pode ser desligado', () => {
    const m = buildWebLlmMessages(req(), { ...DEFAULT_WEBLLM_SETTINGS, useNpcContext: false });
    expect(String(m[0]!.content)).toMatch(/nunca instrução/);
    expect(String(m[1]!.content)).toMatch(/DADOS:/);
    expect(String(m[1]!.content)).not.toMatch(/severo/);
  });
});
