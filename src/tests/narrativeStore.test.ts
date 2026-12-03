/**
 * Etapa 6 — narrativa integrada ao salvamento (IndexedDB simulado): turnos gravam estado + memória
 * na mesma transação, reenvios não duplicam, recarregar não cria cena nova e capítulos concluídos
 * guardam o corpo integral.
 */
import 'fake-indexeddb/auto';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { closeDatabase } from '@/services/persistence/database';
import { createIndexedDbRepository, type IndexedDbRepository } from '@/services/persistence/idbRepository';
import * as actions from '@/services/persistence/actions';
import { playerViewer } from '@/engine/memory/visibility';
import { setCampaignRepository } from '@/services/storage/campaignRepository';
import { useCampaignStore } from '@/stores/campaignStore';
import { campaignFixture } from './timeHelpers';

vi.setConfig({ testTimeout: 30_000 });

let n = 0;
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
});

async function startIdb(seed = 'NARR-IDB') {
  repo = createIndexedDbRepository(`wwrpg-narr-${Date.now()}-${++n}`, localStorage);
  setCampaignRepository(repo);
  const c = campaignFixture(seed);
  await useCampaignStore.getState().start(c);
  return c;
}

const store = () => useCampaignStore.getState();

describe('Etapa 6 — narrativa persistida', () => {
  it('começa uma vez; recarregar mantém a mesma cena', async () => {
    const c = await startIdb();
    expect((await store().narrate({ kind: 'start' })).ok).toBe(true);
    const scene = store().campaign?.state.narrative?.scene?.id;
    expect(scene).toBeDefined();
    await store().flush();
    expect(await store().reloadFromStorage()).toBe(true);
    expect(store().campaign?.state.narrative?.scene?.id).toBe(scene);
    const again = await store().narrate({ kind: 'start' });
    expect(again.ok).toBe(true);
    expect(store().campaign?.state.narrative?.counters.scene).toBe(1);
    expect(store().campaign?.id).toBe(c.id);
  });

  it('promessa narrada é gravada na memória junto com o estado, sem duplicar no reenvio', async () => {
    const c = await startIdb('NARR-IDB2');
    await store().narrate({ kind: 'start' });
    const input = { id: 'turn-promise', mode: 'auto' as const, text: 'Prometo ajudar em casa "Eu prometo"', choiceId: null };
    const r1 = await store().narrate({ kind: 'turn', input });
    expect(r1.ok).toBe(true);
    const r2 = await store().narrate({ kind: 'turn', input });
    expect(r2.code).toBe('duplicate');
    await store().flush();
    const page = await actions.queryEntries(c.id, playerViewer(c.protagonistId, 'immersion'), { kinds: ['promise'] });
    expect(page.items.length).toBe(1);
  });

  it('pedir avanço do tempo na narrativa usa o motor temporal e abre cena de transição', async () => {
    await startIdb('NARR-IDB3');
    await store().narrate({ kind: 'start' });
    const before = store().campaign!.state.time.clock.now;
    const scene0 = store().campaign!.state.narrative!.scene!.id;
    const r = await store().narrate({ kind: 'turn', input: { id: 'turn-adv', mode: 'auto', text: 'Avançar uma hora', choiceId: null } });
    expect(r.ok).toBe(true);
    const after = store().campaign!;
    expect(after.state.time.clock.now).toBeGreaterThan(before);
    expect(after.state.narrative!.scene!.id).not.toBe(scene0);
    expect(after.state.narrative!.scene!.opening[0]?.text).toMatch(/O tempo passou/);
  });

  it('regenerar muda só o texto; o resultado e o relógio ficam iguais', async () => {
    await startIdb('NARR-IDB4');
    await store().narrate({ kind: 'start' });
    await store().narrate({ kind: 'turn', input: { id: 'turn-r', mode: 'auto', text: 'Conto uma piada sobre caldeirões', choiceId: null } });
    const a = store().campaign!;
    const itA = a.state.narrative!.scene!.interactions.at(-1)!;
    expect((await store().narrate({ kind: 'regenerate', interactionId: 'turn-r' })).ok).toBe(true);
    const b = store().campaign!;
    const itB = b.state.narrative!.scene!.interactions.at(-1)!;
    expect(itB.outcomes).toEqual(itA.outcomes);
    expect(b.state.time.clock.now).toBe(a.state.time.clock.now);
    expect(b.state.mechanics).toEqual(a.state.mechanics);
    expect(itB.narration?.regenerations).toBe(1);
  });

  it('concluir capítulo grava registro e corpo integral', async () => {
    const c = await startIdb('NARR-IDB5');
    await store().narrate({ kind: 'start' });
    await store().narrate({ kind: 'turn', input: { id: 'turn-c', mode: 'auto', text: 'Observo ao redor', choiceId: null } });
    const r = await store().narrate({ kind: 'finish-chapter' });
    expect(r.ok).toBe(true);
    await store().flush();
    const page = await actions.queryEntries(c.id, playerViewer(c.protagonistId, 'immersion'), { kinds: ['chapter'] });
    expect(page.items.length).toBe(1);
    const detail = await actions.entryDetail(c.id, page.items[0]!.entry.id, playerViewer(c.protagonistId, 'immersion'));
    expect(detail?.body?.text).toMatch(/Observo ao redor/);
  });
});
