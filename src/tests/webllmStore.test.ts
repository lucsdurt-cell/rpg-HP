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
import { campaignFixture } from './timeHelpers';

vi.setConfig({ testTimeout: 30_000 });

const engine = vi.hoisted(() => ({
  status: { phase: 'idle', lastError: null } as { phase: string; modelId?: string; loadMs?: number; lastError?: string | null },
  generate: vi.fn(),
  load: vi.fn(),
}));
vi.mock('@/services/webllm/engineClient', () => ({
  getEngineClient: () => ({ getStatus: () => engine.status, generate: engine.generate, interrupt: vi.fn(), load: engine.load }),
}));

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
    vi.clearAllMocks();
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
    engine.status = { phase: 'ready', modelId: 'Qwen3-4B-q4f16_1-MLC', loadMs: 1 };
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
});
