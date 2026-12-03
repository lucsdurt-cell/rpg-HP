/**
 * Etapa 7.1 — WebLLM na loja da campanha. O motor WebLLM é simulado (sem GPU e sem rede).
 */
import 'fake-indexeddb/auto';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { saveProviderConfig } from '@/services/narrative/providerConfig';
import { DEFAULT_PROVIDER_CONFIG } from '@/services/validation/aiSchemas';
import { closeDatabase } from '@/services/persistence/database';
import { createIndexedDbRepository, type IndexedDbRepository } from '@/services/persistence/idbRepository';
import { setCampaignRepository } from '@/services/storage/campaignRepository';
import { useCampaignStore } from '@/stores/campaignStore';
import { getEngineClient, type EngineStatus } from '@/services/webllm/engineClient';
import { campaignFixture } from './timeHelpers';

vi.setConfig({ testTimeout: 30_000 });

// O singleton real é usado, com métodos espionados (o módulo já foi carregado pela configuração dos testes).
const engine = {
  status: { phase: 'idle', lastError: null } as EngineStatus,
  generate: vi.fn(),
  load: vi.fn(),
};
const client = getEngineClient();
vi.spyOn(client, 'getStatus').mockImplementation(() => engine.status);
vi.spyOn(client, 'generate').mockImplementation((...a) => engine.generate(...a));
vi.spyOn(client, 'load').mockImplementation((...a) => engine.load(...a));

describe('loja da campanha com WebLLM', () => {
  let repo: IndexedDbRepository | null = null;
  afterEach(async () => {
    await useCampaignStore.getState().close();
    if (repo) {
      const db = await repo.database();
      db.close();
      await db.delete();
      repo = null;
    }
    await closeDatabase();
    localStorage.clear();
    engine.generate.mockReset();
    engine.load.mockReset();
  });

  async function setup(seed: string) {
    repo = createIndexedDbRepository(`wwrpg-webllm-${seed}-${Date.now()}`, localStorage);
    setCampaignRepository(repo);
    await useCampaignStore.getState().start(campaignFixture(seed));
    expect(saveProviderConfig(DEFAULT_PROVIDER_CONFIG).ok).toBe(true);
    await useCampaignStore.getState().narrate({ kind: 'start' });
  }

  it('sem modelo carregado: narra localmente e nunca carrega nem baixa nada', async () => {
    engine.status = { phase: 'idle', lastError: null };
    await setup('WL-IDLE');
    const r = await useCampaignStore.getState().narrate({ kind: 'turn', input: { id: 'wl-1', mode: 'auto', text: 'Observo a sala', choiceId: null } });
    expect(r.ok).toBe(true);
    expect(engine.generate).not.toHaveBeenCalled();
    expect(engine.load).not.toHaveBeenCalled();
    const it1 = useCampaignStore.getState().campaign!.state.narrative!.scene!.interactions.at(-1)!;
    expect(it1.narration?.blocks.length).toBeGreaterThan(0);
    expect(useCampaignStore.getState().campaign!.state.narrative!.usage.calls).toBe(0);
  });

  it('modelo carregado com resposta inválida: turno confirmado, narração local mantida e registrada', async () => {
    engine.status = { phase: 'ready', modelId: 'Qwen3-4B-q4f16_1-MLC', loadMs: 1 } as EngineStatus;
    engine.generate.mockResolvedValue({ ok: true, result: { text: 'não é json', interrupted: false, metrics: { promptTokens: 10, completionTokens: 5, wallMs: 1, firstTokenMs: 1, prefillTokensPerSec: null, decodeTokensPerSec: null, finishReason: 'stop' } } });
    await setup('WL-BAD');
    const r = await useCampaignStore.getState().narrate({ kind: 'turn', input: { id: 'wl-2', mode: 'auto', text: 'Observo a sala', choiceId: null } });
    expect(r.ok).toBe(true);
    expect(r.message).toMatch(/narração local mantida/);
    const st = useCampaignStore.getState().campaign!.state;
    expect(st.narrative!.scene!.interactions.at(-1)!.narration?.source).toBe('safe-local');
    expect(st.narrative!.usage.failures).toBe(1);
    expect(engine.generate).toHaveBeenCalledTimes(2); // 1 tentativa + 1 reparo
  });

  it('com a opção de memória: promessa ativa entra no contexto como DADOS; sem a opção, não entra', async () => {
    engine.status = { phase: 'idle', lastError: null };
    await setup('WL-MEM');
    await useCampaignStore.getState().narrate({ kind: 'turn', input: { id: 'wl-p', mode: 'auto', text: 'Prometo ajudar em casa "Eu prometo"', choiceId: null } });
    await useCampaignStore.getState().flush();
    engine.status = { phase: 'ready', modelId: 'Qwen3-4B-q4f16_1-MLC', loadMs: 1 } as EngineStatus;
    engine.generate.mockResolvedValue({ ok: false, error: 'simulado' });
    await useCampaignStore.getState().narrate({ kind: 'turn', input: { id: 'wl-3', mode: 'auto', text: 'Observo a sala', choiceId: null } });
    const sent = JSON.stringify(engine.generate.mock.calls[0]?.[0] ?? []);
    expect(sent).toMatch(/memorias\\":\[\\"[^\]]*[Pp]rom/);
    engine.generate.mockClear();
    expect(saveProviderConfig({ ...DEFAULT_PROVIDER_CONFIG, webllm: { ...DEFAULT_PROVIDER_CONFIG.webllm, useMemory: false } }).ok).toBe(true);
    await useCampaignStore.getState().narrate({ kind: 'turn', input: { id: 'wl-4', mode: 'auto', text: 'Observo a sala de novo', choiceId: null } });
    expect(JSON.stringify(engine.generate.mock.calls[0]?.[0] ?? [])).toContain('memorias\\":[]');
  });
});
