/**
 * Checkpoints, backups, restauração e ramificações (§13–§17, §29).
 *
 * Estratégia (documentada em docs/SAVE_SYSTEM.md): cada checkpoint é um INSTANTÂNEO COMPLETO da
 * campanha (estado confirmado + memória + textos + histórico de alterações), compactado com gzip
 * nativo quando disponível. Isso garante que restaurar devolve um momento consistente — relógio,
 * atributos, rotinas, projetos, acontecimentos, aleatoriedade, memórias, decisões e consequências
 * juntos. A política de retenção limita a quantidade e o espaço usado.
 */
import { CHECKPOINT_KIND_LABEL } from '@/engine/memory/presentation';
import { cyrb53 } from '@/engine/memory/checksum';
import { indexOf } from '@/engine/memory/records';
import { checksumOf } from '@/engine/memory/checksum';
import { CAMPAIGN_SCHEMA_VERSION, campaignSchema, type CampaignRecord } from '@/services/validation/creationSchemas';
import { changeRecordSchema, chapterBodySchema, memoryEntrySchema, type ChangeRecord, type ChapterBody, type MemoryEntry } from '@/services/validation/memorySchemas';
import { BACKUP_KINDS, type CampaignMeta, type Checkpoint, type CheckpointKind } from '@/services/validation/persistenceSchemas';
import { decodePayload, encodePayload } from './codec';
import { PersistenceError, asPersistenceError, type WwDatabase } from './db';
import { newCampaignId, nowIso, recordOperation, rekeyRecord } from './campaignDb';
import { summaryOf, versionsOf } from './meta';
import { stripIndex } from '@/engine/memory/records';
import { z } from 'zod';

export const SNAPSHOT_FORMAT = 'wwrpg-snapshot';

export interface Snapshot {
  format: typeof SNAPSHOT_FORMAT;
  version: 1;
  revision: number;
  memorySeq: number;
  state: CampaignRecord;
  entries: MemoryEntry[];
  bodies: ChapterBody[];
  changes: ChangeRecord[];
}

const snapshotSchema = z.object({
  format: z.literal(SNAPSHOT_FORMAT),
  version: z.literal(1),
  revision: z.number().int().min(0),
  memorySeq: z.number().int().min(0),
  state: campaignSchema,
  entries: z.array(memoryEntrySchema),
  bodies: z.array(chapterBodySchema),
  changes: z.array(changeRecordSchema),
});

/** Checkpoints de versões anteriores: o estado é migrado na leitura (o checkpoint gravado não muda). */
async function migrateSnapshotState(raw: unknown): Promise<unknown> {
  const r = raw as { state?: { schemaVersion?: unknown } } | null;
  const version = r?.state?.schemaVersion;
  if (!r || typeof version !== 'number' || version >= CAMPAIGN_SCHEMA_VERSION) return raw;
  const { migrateCampaignEnvelope } = await import('@/services/storage/campaignMigrations');
  const res = migrateCampaignEnvelope(version, r.state);
  return res.campaign ? { ...r, state: res.campaign } : raw;
}

/** Rótulos vivem no módulo de apresentação (leve); mantidos aqui por compatibilidade. */
export const KIND_LABEL = CHECKPOINT_KIND_LABEL;

export const isBackupKind = (k: CheckpointKind) => BACKUP_KINDS.includes(k);

/** Lê o estado completo da campanha (somente leitura, consistente). */
export async function readSnapshot(db: WwDatabase, campaignId: string): Promise<Snapshot> {
  return db.transaction('r', [db.campaigns, db.states, db.entries, db.bodies, db.changes], async () => {
    const meta = await db.campaigns.get(campaignId);
    const row = await db.states.get(campaignId);
    if (!meta || !row) throw new PersistenceError('not-found', 'Campanha não encontrada.');
    const entries = (await db.entries.where('campaignId').equals(campaignId).toArray()).map(stripIndex);
    const bodies = await db.bodies.where('campaignId').equals(campaignId).toArray();
    const changes = await db.changes.where('campaignId').equals(campaignId).toArray();
    return { format: SNAPSHOT_FORMAT, version: 1, revision: row.revision, memorySeq: meta.memorySeq, state: row.data, entries, bodies, changes };
  });
}

export interface CreateCheckpointInput {
  kind: CheckpointKind;
  name: string;
  description?: string;
  pinned?: boolean;
  /** Para backups antes de importação/restauração: instantâneo já lido. */
  snapshot?: Snapshot;
}

export async function createCheckpoint(db: WwDatabase, campaignId: string, input: CreateCheckpointInput): Promise<Checkpoint> {
  const meta = await db.campaigns.get(campaignId);
  if (!meta) throw new PersistenceError('not-found', 'Campanha não encontrada.');
  if (input.kind === 'manual' && !meta.policy.manualSaves)
    throw new PersistenceError('policy', 'As regras desta campanha (salvamento permanente) não permitem salvamentos manuais. Backups técnicos continuam sendo feitos.');
  const snap = input.snapshot ?? (await readSnapshot(db, campaignId));
  // A compactação acontece FORA da transação de escrita (o IndexedDB não espera operações externas).
  const text = JSON.stringify(snap);
  const checksum = `c53-${cyrb53(text)}`;
  const { payload, encoding } = await encodePayload(snap);
  const s = summaryOf(snap.state);
  const cp: Checkpoint = {
    campaignId,
    id: `cp-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`,
    kind: input.kind,
    name: (input.name.trim() || KIND_LABEL[input.kind]).slice(0, 120),
    description: (input.description ?? '').slice(0, 600),
    pinned: input.pinned ?? false,
    createdAt: nowIso(),
    worldDate: snap.state.world.currentDate,
    worldMinute: snap.state.state.time.clock.now,
    chapter: meta.chapters,
    protagonistName: s.protagonistName,
    rank: s.rank,
    location: s.location.slice(0, 160),
    versions: versionsOf(snap.state),
    revision: snap.revision,
    memorySeq: snap.memorySeq,
    checksum,
    encoding,
    sizeBytes: typeof payload === 'string' ? payload.length : payload.byteLength,
    counts: { entries: snap.entries.length, bodies: snap.bodies.length, changes: snap.changes.length },
  };
  try {
    await db.transaction('rw', [db.checkpoints, db.checkpointBlobs], async () => {
      await db.checkpoints.put(cp);
      await db.checkpointBlobs.put({ campaignId, id: cp.id, payload: encoding === 'json' ? text : payload });
    });
  } catch (e) {
    throw asPersistenceError(e);
  }
  await applyRetention(db, campaignId);
  return cp;
}

export async function listCheckpoints(db: WwDatabase, campaignId: string): Promise<Checkpoint[]> {
  const list = await db.checkpoints.where('campaignId').equals(campaignId).toArray();
  return list.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

/** Lê e verifica o conteúdo de um checkpoint (soma + esquemas). */
export async function loadSnapshot(db: WwDatabase, campaignId: string, cpId: string): Promise<{ cp: Checkpoint; snap: Snapshot }> {
  const cp = await db.checkpoints.get([campaignId, cpId]);
  const blob = await db.checkpointBlobs.get([campaignId, cpId]);
  if (!cp || !blob) throw new PersistenceError('not-found', 'Checkpoint ausente ou incompleto.');
  let text: string;
  try {
    text = typeof blob.payload === 'string' ? blob.payload : JSON.stringify(await decodePayload(blob.payload));
  } catch {
    throw new PersistenceError('invalid', 'O conteúdo do checkpoint está danificado (não pôde ser lido).');
  }
  if (typeof blob.payload === 'string' && `c53-${cyrb53(text)}` !== cp.checksum) throw new PersistenceError('invalid', 'O checkpoint está danificado (soma de verificação não confere).');
  const raw: unknown = JSON.parse(text);
  if (typeof blob.payload !== 'string' && `c53-${cyrb53(JSON.stringify(raw))}` !== cp.checksum) throw new PersistenceError('invalid', 'O checkpoint está danificado (soma de verificação não confere).');
  const parsed = snapshotSchema.safeParse(await migrateSnapshotState(raw));
  if (!parsed.success) {
    const i = parsed.error.issues[0];
    throw new PersistenceError('invalid', `O checkpoint não é compatível com esta versão (${i?.path.slice(0, 4).join('.')}: ${i?.message}).`);
  }
  return { cp, snap: parsed.data as Snapshot };
}

export async function verifyCheckpoint(db: WwDatabase, campaignId: string, cpId: string): Promise<{ ok: boolean; message: string }> {
  try {
    await loadSnapshot(db, campaignId, cpId);
    return { ok: true, message: 'Íntegro.' };
  } catch (e) {
    return { ok: false, message: e instanceof Error ? e.message : 'Falha desconhecida.' };
  }
}

/** Substitui todo o conteúdo da campanha pelo instantâneo (uma transação, nada parcial). */
async function writeSnapshot(db: WwDatabase, campaignId: string, snap: Snapshot, meta: CampaignMeta, patch: Partial<CampaignMeta>): Promise<number> {
  return db.transaction('rw', [db.campaigns, db.states, db.entries, db.bodies, db.changes], async () => {
    const row = await db.states.get(campaignId);
    const revision = Math.max(row?.revision ?? 0, meta.revision, snap.revision) + 1;
    const state: CampaignRecord = { ...snap.state, id: campaignId };
    await db.entries.where('campaignId').equals(campaignId).delete();
    await db.bodies.where('campaignId').equals(campaignId).delete();
    await db.changes.where('campaignId').equals(campaignId).delete();
    await db.entries.bulkPut(snap.entries.map((e) => {
      const x = { ...e, campaignId };
      return { ...x, ...indexOf(x) };
    }));
    await db.bodies.bulkPut(snap.bodies.map((b) => ({ ...b, campaignId })));
    await db.changes.bulkPut(snap.changes.map((c) => ({ ...c, campaignId })));
    await db.states.put({ campaignId, revision, savedAt: nowIso(), checksum: checksumOf(state), data: state });
    const s = summaryOf(state);
    await db.campaigns.put({
      ...meta,
      ...patch,
      revision,
      // A sequência nunca volta: registros futuros nunca reutilizam números já usados.
      memorySeq: Math.max(meta.memorySeq, snap.memorySeq),
      currentDate: s.currentDate,
      age: s.age,
      rank: s.rank,
      attributeTotal: s.attributeTotal,
      updatedAt: nowIso(),
      lastSavedAt: nowIso(),
      versions: versionsOf(state),
    });
    return revision;
  });
}

export interface RestoreOptions {
  /** Retorno voluntário (conta no limite da política). Recuperação técnica = false. */
  voluntary: boolean;
  /** Cria backup do estado atual antes (padrão: sim). */
  backup?: boolean;
}

export async function restoreCheckpoint(db: WwDatabase, campaignId: string, cpId: string, o: RestoreOptions): Promise<{ revision: number; backupId: string | null }> {
  const meta = await db.campaigns.get(campaignId);
  if (!meta) throw new PersistenceError('not-found', 'Campanha não encontrada.');
  const p = meta.policy;
  if (o.voluntary && p.restoreLimit !== null && p.restoresUsed >= p.restoreLimit)
    throw new PersistenceError('policy', p.restoreLimit === 0
      ? 'As regras desta campanha não permitem voltar a um ponto anterior por escolha. Restauração só é possível como recuperação técnica de uma campanha danificada.'
      : `Limite de restaurações desta campanha atingido (${p.restoreLimit}).`);
  const { cp, snap } = await loadSnapshot(db, campaignId, cpId);
  let backupId: string | null = null;
  if (o.backup !== false) {
    try {
      const current = await readSnapshot(db, campaignId);
      backupId = (await createCheckpoint(db, campaignId, { kind: 'pre-restore', name: `Antes de restaurar "${cp.name}"`, snapshot: current })).id;
    } catch (e) {
      // Estado atual ilegível (campanha danificada): restaura mesmo assim, mas registra.
      if (!(e instanceof PersistenceError) || e.code !== 'not-found') backupId = null;
    }
  }
  const revision = await writeSnapshot(db, campaignId, snap, meta, {
    lifecycle: meta.lifecycle === 'damaged' ? 'active' : meta.lifecycle,
    integrity: { status: 'ok', checkedAt: nowIso(), summary: `Restaurada de "${cp.name}".` },
    policy: { ...p, restoresUsed: p.restoresUsed + (o.voluntary ? 1 : 0) },
  });
  const updated = (await db.campaigns.get(campaignId))!;
  await recordOperation(db, updated, { id: `restore:${cpId}:${revision}`, type: 'restore-checkpoint', state: 'committed', worldMinute: snap.state.state.time.clock.now, revisionAfter: revision, refs: [cpId, backupId ?? ''], result: o.voluntary ? 'Restauração voluntária.' : 'Recuperação técnica.' });
  await applyRetention(db, campaignId);
  return { revision, backupId };
}

/** Nova trajetória a partir de um checkpoint (§17): campanha independente com origem registrada. */
export async function branchCampaign(db: WwDatabase, campaignId: string, cpId: string, name: string): Promise<CampaignMeta> {
  const meta = await db.campaigns.get(campaignId);
  if (!meta) throw new PersistenceError('not-found', 'Campanha não encontrada.');
  if (!meta.policy.branches) throw new PersistenceError('policy', 'As regras desta campanha não permitem ramificações.');
  const { cp, snap } = await loadSnapshot(db, campaignId, cpId);
  const newId = newCampaignId();
  const state: CampaignRecord = { ...snap.state, id: newId, name: name.trim().slice(0, 120) || `${meta.name} — ramificação` };
  const branchMeta: CampaignMeta = {
    ...meta,
    id: newId,
    name: state.name,
    lifecycle: 'active',
    revision: 0,
    createdAt: nowIso(),
    playTimeMs: 0,
    policy: { ...meta.policy, restoresUsed: 0 },
    branch: { fromCampaignId: campaignId, fromCheckpointId: cpId, fromName: `${meta.name} · ${cp.name}`.slice(0, 160), at: nowIso() },
  };
  await db.campaigns.put(branchMeta);
  const reSnap: Snapshot = {
    ...snap,
    state,
    entries: snap.entries.map((e) => rekeyRecord(e, newId)),
    bodies: snap.bodies.map((b) => rekeyRecord(b, newId)),
    changes: snap.changes.map((c) => rekeyRecord(c, newId)),
  };
  try {
    await writeSnapshot(db, newId, reSnap, branchMeta, {});
  } catch (e) {
    await db.campaigns.delete(newId);
    throw asPersistenceError(e);
  }
  const m = (await db.campaigns.get(newId))!;
  await recordOperation(db, m, { id: `branch:${campaignId}:${cpId}`, type: 'branch-campaign', state: 'committed', worldMinute: state.state.time.clock.now, revisionAfter: m.revision, refs: [campaignId, cpId], result: 'Ramificação criada.' });
  return m;
}

export async function updateCheckpoint(db: WwDatabase, campaignId: string, cpId: string, patch: Partial<Pick<Checkpoint, 'name' | 'description' | 'pinned'>>): Promise<void> {
  await db.transaction('rw', db.checkpoints, async () => {
    const cp = await db.checkpoints.get([campaignId, cpId]);
    if (!cp) throw new PersistenceError('not-found', 'Checkpoint não encontrado.');
    await db.checkpoints.put({ ...cp, ...patch, name: (patch.name ?? cp.name).trim().slice(0, 120) || cp.name });
  });
}

export async function deleteCheckpoint(db: WwDatabase, campaignId: string, cpId: string): Promise<void> {
  const cp = await db.checkpoints.get([campaignId, cpId]);
  if (!cp) return;
  if (cp.pinned) throw new PersistenceError('policy', 'Desafixe o checkpoint antes de excluí-lo.');
  const meta = await db.campaigns.get(campaignId);
  if (meta?.lifecycle === 'damaged') {
    const all = await listCheckpoints(db, campaignId);
    if (all.length <= 1) throw new PersistenceError('policy', 'Este é o único ponto de recuperação de uma campanha danificada e não pode ser excluído.');
  }
  await db.transaction('rw', [db.checkpoints, db.checkpointBlobs], async () => {
    await db.checkpoints.delete([campaignId, cpId]);
    await db.checkpointBlobs.delete([campaignId, cpId]);
  });
}

/**
 * Retenção (§15, §29): mantém os N automáticos e N backups mais recentes e respeita o orçamento.
 * Nunca remove fixados, salvamentos manuais nem o único ponto de uma campanha danificada.
 */
export async function applyRetention(db: WwDatabase, campaignId: string): Promise<string[]> {
  const meta = await db.campaigns.get(campaignId);
  if (!meta || meta.lifecycle === 'damaged') return [];
  const r = meta.policy.retention;
  const all = await listCheckpoints(db, campaignId);
  const removable = all.filter((c) => !c.pinned && c.kind !== 'manual');
  const autos = removable.filter((c) => !isBackupKind(c.kind));
  const backups = removable.filter((c) => isBackupKind(c.kind));
  const drop = new Set<string>([...autos.slice(r.autoCheckpoints), ...backups.slice(r.backups)].map((c) => c.id));
  let budget = removable.filter((c) => !drop.has(c.id)).reduce((n, c) => n + c.sizeBytes, 0);
  for (const c of [...autos].reverse()) {
    if (budget <= r.budgetBytes) break;
    if (drop.has(c.id) || autos.filter((a) => !drop.has(a.id)).length <= 1) continue;
    drop.add(c.id);
    budget -= c.sizeBytes;
  }
  if (drop.size === 0) return [];
  await db.transaction('rw', [db.checkpoints, db.checkpointBlobs], async () => {
    for (const id of drop) {
      await db.checkpoints.delete([campaignId, id]);
      await db.checkpointBlobs.delete([campaignId, id]);
    }
  });
  return [...drop];
}
