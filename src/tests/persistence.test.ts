/**
 * Etapa 5 — persistência em IndexedDB (fake-indexeddb em Node/jsdom): campanhas, revisões,
 * conflitos entre abas, idempotência, checkpoints, restauração, políticas, ramificação, exclusão,
 * retenção, exportação/importação, migração do localStorage e recuperação.
 */
import 'fake-indexeddb/auto';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { WwDatabase } from '@/services/persistence/db';
import { closeDatabase, openDatabase } from '@/services/persistence/database';
import { createCampaign, deleteCampaign, duplicateCampaign, loadCampaign, renameCampaign, saveState, setArchived } from '@/services/persistence/campaignDb';
import { applyRetention, branchCampaign, createCheckpoint, deleteCheckpoint, listCheckpoints, restoreCheckpoint, updateCheckpoint, verifyCheckpoint } from '@/services/persistence/checkpoints';
import { commitImport, exportCampaign, findCredentialKeys, readImportFile, scanStructure } from '@/services/persistence/transfer';
import { diagnose, exportDiagnostic, validateCampaign } from '@/services/persistence/recovery';
import { createIndexedDbRepository } from '@/services/persistence/idbRepository';
import { blobToBytes } from '@/services/persistence/codec';
import { CAMPAIGN_KEY_PREFIX } from '@/services/storage/campaignRepository';
import { CAMPAIGN_SCHEMA_VERSION, type CampaignRecord } from '@/services/validation/creationSchemas';
import { EXPORT_FORMAT_VERSION } from '@/services/validation/persistenceSchemas';
import { campaignFixture } from './timeHelpers';

vi.setConfig({ testTimeout: 30_000 });

let n = 0;
const dbs: WwDatabase[] = [];
async function freshDb(): Promise<WwDatabase> {
  const db = new WwDatabase(`wwrpg-test-${Date.now()}-${++n}`);
  await db.open();
  dbs.push(db);
  return db;
}
afterEach(async () => {
  for (const d of dbs.splice(0)) {
    d.close();
    await d.delete();
  }
  await closeDatabase();
});

const blobText = async (b: Blob) => new TextDecoder().decode(await blobToBytes(b));
const later = (c: CampaignRecord, minutes: number): CampaignRecord => ({
  ...c,
  state: { ...c.state, time: { ...c.state.time, clock: { ...c.state.time.clock, now: c.state.time.clock.now + minutes } } },
});
const withSaving = (c: CampaignRecord, saving: string): CampaignRecord => ({ ...c, settings: { ...c.settings, rules: { ...c.settings.rules, saving } } }) as CampaignRecord;

describe('campanhas e revisões', () => {
  it('cria, abre e salva com revisão crescente e arquivo inicial', async () => {
    const db = await freshDb();
    const c = campaignFixture('PERSIST-1');
    const meta = await createCampaign(db, c);
    expect(meta.revision).toBe(1);
    expect(meta.policy.mode).toBe('free');
    const loaded = await loadCampaign(db, c.id);
    if ('error' in loaded) throw new Error(loaded.error);
    expect(loaded.checksumOk).toBe(true);
    expect(loaded.record).toEqual(c);
    const birth = await db.entries.get([c.id, 'event:campaign-created']);
    expect(birth?.pinned).toBe(true);
    const r = await saveState(db, later(c, 60), { expectedRevision: 1, operationId: 'op-1', type: 'test' });
    expect(r).toEqual({ revision: 2, duplicate: false });
    expect((await db.states.get(c.id))?.data.state.time.clock.now).toBe(c.state.time.clock.now + 60);
    expect((await db.operations.get([c.id, 'op-1']))?.state).toBe('committed');
  });

  it('recusa gravação baseada em revisão antiga (outra aba) sem sobrescrever', async () => {
    const db = await freshDb();
    const c = campaignFixture('PERSIST-2');
    await createCampaign(db, c);
    await saveState(db, later(c, 10), { expectedRevision: 1, operationId: 'aba-a', type: 'test' });
    await expect(saveState(db, later(c, 999), { expectedRevision: 1, operationId: 'aba-b', type: 'test' })).rejects.toMatchObject({ code: 'conflict' });
    expect((await db.states.get(c.id))?.data.state.time.clock.now).toBe(c.state.time.clock.now + 10);
  });

  it('é idempotente por operationId (repetir não duplica)', async () => {
    const db = await freshDb();
    const c = campaignFixture('PERSIST-3');
    await createCampaign(db, c);
    const next = later(c, 30);
    await saveState(db, next, { expectedRevision: 1, operationId: 'same', type: 'test' });
    const again = await saveState(db, next, { expectedRevision: 1, operationId: 'same', type: 'test' });
    expect(again).toEqual({ revision: 2, duplicate: true });
    expect(await db.operations.where('campaignId').equals(c.id).count()).toBe(2);
  });

  it('rejeita estado inválido e preserva o anterior', async () => {
    const db = await freshDb();
    const c = campaignFixture('PERSIST-4');
    await createCampaign(db, c);
    const bad = { ...c, state: { ...c.state, time: { ...c.state.time, clock: { ...c.state.time.clock, now: Number.NaN } } } };
    await expect(saveState(db, bad, { expectedRevision: 1, operationId: 'bad', type: 'test' })).rejects.toBeTruthy();
    expect((await db.states.get(c.id))?.revision).toBe(1);
  });

  it('renomeia, arquiva (somente leitura) e duplica como trajetória independente', async () => {
    const db = await freshDb();
    const c = campaignFixture('PERSIST-5');
    await createCampaign(db, c);
    await renameCampaign(db, c.id, '  Nova jornada  ');
    expect((await db.campaigns.get(c.id))?.name).toBe('Nova jornada');
    expect((await db.states.get(c.id))?.data.name).toBe('Nova jornada');
    await setArchived(db, c.id, true);
    await expect(saveState(db, later(c, 5), { expectedRevision: 2, operationId: 'x', type: 'test' })).rejects.toMatchObject({ code: 'policy' });
    await setArchived(db, c.id, false);
    const copy = await duplicateCampaign(db, c.id, 'Cópia');
    expect(copy.id).not.toBe(c.id);
    const copyEntries = await db.entries.where('campaignId').equals(copy.id).count();
    expect(copyEntries).toBe(await db.entries.where('campaignId').equals(c.id).count());
    await saveState(db, { ...(await db.states.get(copy.id))!.data, name: 'Cópia alterada' }, { expectedRevision: 1, operationId: 'cp', type: 'test' });
    expect((await db.states.get(c.id))?.data.name).toBe('Nova jornada');
  });

  it('exclui todos os registros da campanha sem tocar nas outras', async () => {
    const db = await freshDb();
    const a = campaignFixture('PERSIST-6A');
    const b = { ...campaignFixture('PERSIST-6B'), id: 'camp-outra' };
    await createCampaign(db, a);
    await createCampaign(db, b);
    await createCheckpoint(db, a.id, { kind: 'manual', name: 'Ponto' });
    const before = await db.entries.where('campaignId').equals(b.id).count();
    const { removed } = await deleteCampaign(db, a.id);
    expect(removed.states).toBe(1);
    expect(removed.checkpoints).toBe(1);
    for (const t of ['states', 'checkpoints', 'checkpointBlobs', 'entries', 'operations'] as const) expect(await db.table(t).where('campaignId').equals(a.id).count()).toBe(0);
    expect(await db.campaigns.get(a.id)).toBeUndefined();
    expect(await db.entries.where('campaignId').equals(b.id).count()).toBe(before);
  });
});

describe('checkpoints, restauração, políticas e ramificações', () => {
  it('restaura um checkpoint com backup prévio, sem diminuir a sequência da memória', async () => {
    const db = await freshDb();
    const c = campaignFixture('PERSIST-7');
    await createCampaign(db, c);
    const cp = await createCheckpoint(db, c.id, { kind: 'manual', name: 'Antes da viagem' });
    expect((await verifyCheckpoint(db, c.id, cp.id)).ok).toBe(true);
    await saveState(db, later(c, 5000), { expectedRevision: 1, operationId: 'viagem', type: 'test' });
    const seqBefore = (await db.campaigns.get(c.id))!.memorySeq;
    const r = await restoreCheckpoint(db, c.id, cp.id, { voluntary: true });
    expect(r.backupId).toBeTruthy();
    expect(r.revision).toBeGreaterThan(2);
    expect((await db.states.get(c.id))?.data.state.time.clock.now).toBe(c.state.time.clock.now);
    const meta = (await db.campaigns.get(c.id))!;
    expect(meta.memorySeq).toBeGreaterThanOrEqual(seqBefore);
    expect(meta.policy.restoresUsed).toBe(1);
    const kinds = (await listCheckpoints(db, c.id)).map((x) => x.kind);
    expect(kinds).toContain('pre-restore');
  });

  it('hardcore: sem salvamento manual nem retorno voluntário; recuperação técnica continua possível', async () => {
    const db = await freshDb();
    const c = withSaving(campaignFixture('PERSIST-8'), 'permanent');
    await createCampaign(db, c);
    expect((await db.campaigns.get(c.id))?.policy.mode).toBe('hardcore');
    await expect(createCheckpoint(db, c.id, { kind: 'manual', name: 'x' })).rejects.toMatchObject({ code: 'policy' });
    const auto = await createCheckpoint(db, c.id, { kind: 'period', name: 'Período' });
    await expect(restoreCheckpoint(db, c.id, auto.id, { voluntary: true })).rejects.toMatchObject({ code: 'policy' });
    await expect(restoreCheckpoint(db, c.id, auto.id, { voluntary: false })).resolves.toBeTruthy();
  });

  it('restrito: limite de restaurações', async () => {
    const db = await freshDb();
    const c = withSaving(campaignFixture('PERSIST-9'), 'checkpoints');
    await createCampaign(db, c);
    const cp = await createCheckpoint(db, c.id, { kind: 'manual', name: 'base', pinned: true });
    for (let i = 0; i < 5; i++) await restoreCheckpoint(db, c.id, cp.id, { voluntary: true, backup: false });
    await expect(restoreCheckpoint(db, c.id, cp.id, { voluntary: true, backup: false })).rejects.toMatchObject({ code: 'policy' });
  });

  it('ramificação cria campanha independente com origem registrada', async () => {
    const db = await freshDb();
    const c = campaignFixture('PERSIST-10');
    await createCampaign(db, c);
    const cp = await createCheckpoint(db, c.id, { kind: 'manual', name: 'Encruzilhada' });
    await saveState(db, later(c, 100), { expectedRevision: 1, operationId: 'caminho-a', type: 'test' });
    const branch = await branchCampaign(db, c.id, cp.id, 'Caminho B');
    expect(branch.branch?.fromCampaignId ?? (branch.branch as { campaignId?: string } | null)?.campaignId).toBe(c.id);
    expect((await db.states.get(branch.id))?.data.state.time.clock.now).toBe(c.state.time.clock.now);
    expect((await db.states.get(c.id))?.data.state.time.clock.now).toBe(c.state.time.clock.now + 100);
  });

  it('retenção remove automáticos antigos, mas nunca fixados nem manuais', async () => {
    const db = await freshDb();
    const c = withSaving(campaignFixture('PERSIST-11'), 'permanent'); // limite: 3 automáticos
    await createCampaign(db, c);
    const pinned = await createCheckpoint(db, c.id, { kind: 'period', name: 'fixado', pinned: true });
    for (let i = 0; i < 6; i++) await createCheckpoint(db, c.id, { kind: 'period', name: `p${i}` });
    await applyRetention(db, c.id);
    const list = await listCheckpoints(db, c.id);
    expect(list.filter((x) => !x.pinned && x.kind === 'period').length).toBe(3);
    expect(list.some((x) => x.id === pinned.id)).toBe(true);
    await expect(deleteCheckpoint(db, c.id, pinned.id)).rejects.toBeTruthy();
    await updateCheckpoint(db, c.id, pinned.id, { pinned: false });
    await deleteCheckpoint(db, c.id, pinned.id);
    expect(await db.checkpointBlobs.get([c.id, pinned.id])).toBeUndefined();
  });

  it('checkpoint adulterado é detectado na verificação', async () => {
    const db = await freshDb();
    const c = campaignFixture('PERSIST-12');
    await createCampaign(db, c);
    const cp = await createCheckpoint(db, c.id, { kind: 'manual', name: 'ok' });
    const blob = (await db.checkpointBlobs.get([c.id, cp.id]))!;
    const tampered = typeof blob.payload === 'string' ? blob.payload.replace('"revision":1', '"revision":7') : blob.payload.map((b, i) => (i === 40 ? b ^ 1 : b));
    await db.checkpointBlobs.put({ ...blob, payload: tampered });
    expect((await verifyCheckpoint(db, c.id, cp.id)).ok).toBe(false);
  });
});

describe('exportação e importação', () => {
  it('exporta e importa como cópia (ida e volta íntegra, sem credenciais)', async () => {
    const db = await freshDb();
    const c = campaignFixture('PERSIST-13');
    await createCampaign(db, c);
    await createCheckpoint(db, c.id, { kind: 'manual', name: 'exportado' });
    const file = await exportCampaign(db, c.id, { includeCheckpoints: true, includeAttachments: true, compress: false });
    expect(file.filename).toMatch(/\.json$/);
    const text = await blobText(file.blob);
    expect(findCredentialKeys(JSON.parse(text))).toEqual([]);
    const preview = await readImportFile(db, file.blob);
    expect(preview.existing?.id).toBe(c.id);
    await expect(commitImport(db, preview, 'new')).rejects.toMatchObject({ code: 'conflict' });
    const meta = await commitImport(db, preview, 'copy');
    expect(meta.id).not.toBe(c.id);
    const copied = (await db.states.get(meta.id))!.data;
    expect(copied.state).toEqual(c.state);
    expect(await db.entries.where('campaignId').equals(meta.id).count()).toBe(await db.entries.where('campaignId').equals(c.id).count());
    expect(await db.checkpoints.where('campaignId').equals(meta.id).count()).toBe(1);
  });

  it('substituir cria backup fixado antes', async () => {
    const db = await freshDb();
    const c = campaignFixture('PERSIST-14');
    await createCampaign(db, c);
    const file = await exportCampaign(db, c.id, { includeCheckpoints: false, includeAttachments: false, compress: false });
    await saveState(db, later(c, 777), { expectedRevision: 1, operationId: 'depois', type: 'test' });
    await commitImport(db, await readImportFile(db, file.blob), 'replace');
    expect((await db.states.get(c.id))?.data.state.time.clock.now).toBe(c.state.time.clock.now);
    const backup = (await listCheckpoints(db, c.id)).find((x) => x.kind === 'pre-import');
    expect(backup?.pinned).toBe(true);
  });

  it('recusa arquivo adulterado, de versão futura, não-JSON e estruturas perigosas', async () => {
    const db = await freshDb();
    const c = campaignFixture('PERSIST-15');
    await createCampaign(db, c);
    const file = await exportCampaign(db, c.id, { includeCheckpoints: false, includeAttachments: false, compress: false });
    const obj = JSON.parse(await blobText(file.blob));
    const tampered = structuredClone(obj);
    tampered.data.snapshot.state.name = 'Alterada por fora';
    await expect(readImportFile(db, new Blob([JSON.stringify(tampered)]))).rejects.toThrow(/soma de verificação/);
    await expect(readImportFile(db, new Blob([JSON.stringify({ ...obj, formatVersion: EXPORT_FORMAT_VERSION + 1 })]))).rejects.toThrow(/versão mais nova/);
    await expect(readImportFile(db, new Blob(['{"format": "wwrpg-campaign", '])))
      .rejects.toThrow(/JSON válido/);
    await expect(readImportFile(db, new Blob([JSON.stringify({ format: 'outro' })]))).rejects.toThrow(/não é uma campanha/);
    let deep: unknown = 1;
    for (let i = 0; i < 80; i++) deep = [deep];
    expect(scanStructure(deep)).toMatch(/aninhada demais/);
    expect(findCredentialKeys({ a: { apiKey: 'x' }, b: [{ password: 'y' }] })).toHaveLength(2);
    // Nada foi importado.
    expect(await db.campaigns.count()).toBe(1);
  });

  it('importa arquivo compactado (gzip) quando o ambiente oferece CompressionStream', async () => {
    const db = await freshDb();
    const c = campaignFixture('PERSIST-16');
    await createCampaign(db, c);
    const file = await exportCampaign(db, c.id, { includeCheckpoints: false, includeAttachments: false, compress: true });
    if (!file.compressed) return; // ambiente sem compressão: exporta JSON (coberto acima)
    const preview = await readImportFile(db, file.blob);
    expect(preview.state.state).toEqual(c.state);
  });
});

describe('migração do localStorage (etapas 2–4) e recuperação', () => {
  it('move campanhas antigas para o IndexedDB, guarda o original e só então limpa', async () => {
    const c = campaignFixture('PERSIST-17');
    localStorage.setItem(CAMPAIGN_KEY_PREFIX + c.id, JSON.stringify({ version: CAMPAIGN_SCHEMA_VERSION, savedAt: '2026-01-01', data: c }));
    localStorage.setItem(`${CAMPAIGN_KEY_PREFIX}quebrada`, '{nao e json');
    const name = `wwrpg-legacy-${Date.now()}`;
    const db = await openDatabase(name, localStorage);
    dbs.push(db);
    expect(localStorage.getItem(CAMPAIGN_KEY_PREFIX + c.id)).toBeNull();
    expect(localStorage.getItem(`${CAMPAIGN_KEY_PREFIX}quebrada`)).not.toBeNull();
    expect((await db.states.get(c.id))?.data).toEqual(c);
    expect(await db.attachments.where('campaignId').equals(c.id).count()).toBe(1);
    const migs = await db.migrations.toArray();
    expect(migs.some((m) => m.campaignId === c.id && m.status === 'done')).toBe(true);
    expect(migs.some((m) => m.status === 'failed')).toBe(true);
  });

  it('estado corrompido: abertura marca como danificada e o diagnóstico aponta o último ponto válido', async () => {
    const db = await freshDb();
    const c = campaignFixture('PERSIST-18');
    await createCampaign(db, c);
    const cp = await createCheckpoint(db, c.id, { kind: 'manual', name: 'bom' });
    const row = (await db.states.get(c.id))!;
    await db.states.put({ ...row, data: { ...row.data, state: { broken: true } } as unknown as CampaignRecord });
    const res = await loadCampaign(db, c.id);
    expect('error' in res && res.kind).toBe('schema');
    expect((await db.campaigns.get(c.id))?.lifecycle).toBe('damaged');
    const d = await diagnose(db, c.id);
    expect(d.stateReadable).toBe(false);
    expect(d.lastValid?.cp.id).toBe(cp.id);
    expect(d.report.status).toBe('damaged');
    const diag = await exportDiagnostic(db, c.id);
    expect(diag.filename).toContain(c.id);
    await restoreCheckpoint(db, c.id, cp.id, { voluntary: false });
    const ok = await loadCampaign(db, c.id);
    expect('record' in ok).toBe(true);
    expect((await validateCampaign(db, c.id)).status).not.toBe('damaged');
  });
});

describe('repositório IndexedDB (contrato usado pelo store)', () => {
  it('duas "abas": a segunda gravação baseada no estado antigo é recusada', async () => {
    const name = `wwrpg-repo-${Date.now()}`;
    const tabA = createIndexedDbRepository(name, localStorage);
    const c = campaignFixture('PERSIST-19');
    await tabA.saveCampaign(c);
    dbs.push(await tabA.database());
    const tabB = createIndexedDbRepository(name, localStorage);
    expect((await tabB.openCampaign!(c.id)).campaign?.id).toBe(c.id);
    await tabA.openCampaign!(c.id);
    await tabA.saveCampaign(later(c, 15));
    await expect(tabB.saveCampaign(later(c, 999))).rejects.toMatchObject({ code: 'conflict' });
    const fresh = createIndexedDbRepository(name, localStorage);
    expect((await fresh.getCampaign(c.id))?.state.time.clock.now).toBe(c.state.time.clock.now + 15);
    // Checkpoint de criação automático (fixado).
    const db = await tabA.database();
    expect((await listCheckpoints(db, c.id)).some((x) => x.kind === 'creation' && x.pinned)).toBe(true);
  });

  it('cria checkpoint de período após 30 dias do mundo e registra tempo de jogo', async () => {
    const name = `wwrpg-repo2-${Date.now()}`;
    const repo = createIndexedDbRepository(name, localStorage);
    const c = campaignFixture('PERSIST-20');
    await repo.saveCampaign(c);
    const db = await repo.database();
    dbs.push(db);
    await repo.saveCampaign(later(c, 60));
    expect((await listCheckpoints(db, c.id)).filter((x) => x.kind === 'period')).toHaveLength(0);
    await repo.saveCampaign(later(c, 31 * 1440));
    expect((await listCheckpoints(db, c.id)).filter((x) => x.kind === 'period')).toHaveLength(1);
    await repo.addPlayTime!(c.id, 5_000);
    expect((await db.campaigns.get(c.id))?.playTimeMs).toBe(5_000);
    await repo.beginOperation!(c.id, { id: 'adv:x', type: 'time-advance', worldMinute: 0 });
    // Simula a aba fechada: ao abrir de novo, a operação vira "interrompida".
    const reopened = await createIndexedDbRepository(name, localStorage).openCampaign!(c.id);
    expect(reopened.interrupted).toBe(1);
    expect((await db.operations.get([c.id, 'adv:x']))?.state).toBe('interrupted');
  });
});
