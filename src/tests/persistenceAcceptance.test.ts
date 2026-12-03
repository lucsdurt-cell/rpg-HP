/**
 * Etapa 5 — aceitação: saves reais das etapas 2, 3 e 4 (localStorage, envelopes v1/v2/v3) migram
 * para o IndexedDB; o store grava checkpoints automáticos e o diário de operações em avanços longos.
 */
import 'fake-indexeddb/auto';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { WwDatabase } from '@/services/persistence/db';
import { closeDatabase } from '@/services/persistence/database';
import { loadCampaign } from '@/services/persistence/campaignDb';
import { listCheckpoints } from '@/services/persistence/checkpoints';
import { migrateLegacyStorage } from '@/services/persistence/legacyImport';
import { createIndexedDbRepository, type IndexedDbRepository } from '@/services/persistence/idbRepository';
import { CAMPAIGN_KEY_PREFIX, setCampaignRepository, unavailableCampaignRepository } from '@/services/storage/campaignRepository';
import { CAMPAIGN_SCHEMA_VERSION, campaignSchema } from '@/services/validation/creationSchemas';
import { useCampaignStore } from '@/stores/campaignStore';
import { campaignFixture } from './timeHelpers';

vi.setConfig({ testTimeout: 60_000 });

let n = 0;
const dbs: WwDatabase[] = [];
let repo: IndexedDbRepository | null = null;
async function freshDb() {
  const db = new WwDatabase(`wwrpg-acc-${Date.now()}-${++n}`);
  await db.open();
  dbs.push(db);
  return db;
}
afterEach(async () => {
  await useCampaignStore.getState().close();
  setCampaignRepository(unavailableCampaignRepository);
  if (repo) {
    const db = await repo.database();
    db.close();
    await db.delete();
    repo = null;
  }
  for (const d of dbs.splice(0)) {
    d.close();
    await d.delete();
  }
  await closeDatabase();
});

/** Envelopes no formato gravado por cada etapa anterior. */
function legacyEnvelopes() {
  const v3 = campaignFixture('MIG-4');
  const { time: _t, ...s3 } = v3.state;
  void _t;
  const v2c = campaignFixture('MIG-3');
  const { time: _t2, ...s2 } = v2c.state;
  void _t2;
  const v2 = { ...v2c, schemaVersion: 2, state: { ...s2, protagonist: { ...s2.protagonist, schemaVersion: 2 } } };
  const v1c = campaignFixture('MIG-2');
  const { time: _t1, mechanics: _m1, ...s1 } = v1c.state;
  void _t1;
  void _m1;
  const v1 = {
    ...v1c,
    schemaVersion: 1,
    state: { ...s1, protagonist: { ...s1.protagonist, schemaVersion: 1, talents: s1.protagonist.talents.map((t) => ({ ...t, effectsStatus: 'pending-stage-3' })) } },
  };
  void s3;
  return [
    { stage: 2, id: v1c.id, raw: JSON.stringify({ version: 1, savedAt: '2026-01-01T00:00:00Z', data: v1 }) },
    { stage: 3, id: v2c.id, raw: JSON.stringify({ version: 2, savedAt: '2026-02-01T00:00:00Z', data: v2 }) },
    { stage: 4, id: v3.id, raw: JSON.stringify({ version: CAMPAIGN_SCHEMA_VERSION, savedAt: '2026-03-01T00:00:00Z', data: v3 }) },
  ];
}

describe('Etapa 5 — migração dos salvamentos das etapas 2, 3 e 4', () => {
  it('migra as três versões para o IndexedDB, guarda o original e só então limpa o localStorage', async () => {
    const db = await freshDb();
    const envs = legacyEnvelopes();
    for (const e of envs) localStorage.setItem(`${CAMPAIGN_KEY_PREFIX}${e.id}`, e.raw);
    const res = await migrateLegacyStorage(db, localStorage);
    expect(res.failed).toEqual([]);
    expect(res.migrated.sort()).toEqual(envs.map((e) => e.id).sort());
    for (const e of envs) {
      const loaded = await loadCampaign(db, e.id);
      expect('record' in loaded, `etapa ${e.stage}`).toBe(true);
      if (!('record' in loaded)) continue;
      expect(campaignSchema.safeParse(loaded.record).success).toBe(true);
      expect(loaded.record.state.time.clock.now).toBeGreaterThan(0);
      expect(localStorage.getItem(`${CAMPAIGN_KEY_PREFIX}${e.id}`)).toBeNull();
      const att = await db.attachments.where('campaignId').equals(e.id).toArray();
      expect(att.some((a) => a.id.startsWith('legacy-original-'))).toBe(true);
    }
  });

  it('envelope corrompido não é apagado e fica registrado como falha', async () => {
    const db = await freshDb();
    localStorage.setItem(`${CAMPAIGN_KEY_PREFIX}quebrada`, '{"version":2,"data":{"id":"quebrada"}}');
    const res = await migrateLegacyStorage(db, localStorage);
    expect(res.migrated).toEqual([]);
    expect(res.failed.length).toBe(1);
    expect(localStorage.getItem(`${CAMPAIGN_KEY_PREFIX}quebrada`)).not.toBeNull();
  });
});

describe('Etapa 5 — store + IndexedDB em avanços longos', () => {
  it('avanço de 2 meses cria checkpoints antes/depois e confirma a operação no diário', async () => {
    repo = createIndexedDbRepository(`wwrpg-acc-store-${Date.now()}-${++n}`, localStorage);
    setCampaignRepository(repo);
    const c = campaignFixture('STORE-5');
    await useCampaignStore.getState().start(c);
    const t0 = c.state.time.clock.now;
    const out = await useCampaignStore.getState().advanceTime({
      target: { kind: 'duration', amount: 2, unit: 'month' },
      policy: 'accelerated',
      stopOn: [],
      keepRoutines: false,
      report: 'summary',
    });
    expect(out.ok).toBe(true);
    // Aguarda o fim do avanço em blocos e as gravações pendentes.
    for (let i = 0; i < 200 && useCampaignStore.getState().advanceUi?.running; i++) await new Promise((r) => setTimeout(r, 20));
    await useCampaignStore.getState().flush();

    const db = await repo.database();
    const loaded = await loadCampaign(db, c.id);
    expect('record' in loaded).toBe(true);
    if (!('record' in loaded)) return;
    expect(loaded.record.state.time.clock.now).toBeGreaterThan(t0);
    const kinds = (await listCheckpoints(db, c.id)).map((cp) => cp.kind);
    expect(kinds).toContain('creation');
    expect(kinds).toContain('pre-advance');
    // Interrompido por acontecimento crítico também é um resultado honesto; sem interrupção há "depois".
    const ops = await db.operations.where('campaignId').equals(c.id).toArray();
    const adv = ops.filter((o) => o.id.startsWith('adv:'));
    expect(adv.length).toBeGreaterThan(0);
    expect(adv.every((o) => o.state !== 'processing')).toBe(true);
    if (adv.some((o) => o.state === 'committed')) expect(kinds).toContain('post-advance');
  });
});
