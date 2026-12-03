/**
 * Serviço de campanhas sobre IndexedDB (§9–§12, §19–§21, §24).
 *
 * Toda gravação do estado é UMA transação: estado confirmado + metadados + arquivo histórico
 * derivado + histórico de alterações + diário técnico. Se qualquer parte falhar, nada é gravado
 * (o IndexedDB desfaz a transação). A revisão do estado impede que uma aba com dados antigos
 * sobrescreva silenciosamente um estado mais recente (§23).
 */
import { deriveArchive, type ChangeInput, type FactChange } from '@/engine/memory/archive';
import { checksumOf } from '@/engine/memory/checksum';
import { indexOf, makeEntry, stripIndex, type EntryInput } from '@/engine/memory/records';
import { minuteOfDate } from '@/engine/time/calendar';
import { CAMPAIGN_SCHEMA_VERSION, campaignSchema, type CampaignRecord } from '@/services/validation/creationSchemas';
import { chapterBodySchema, memoryEntrySchema, type ChapterBody, type MemoryEntry } from '@/services/validation/memorySchemas';
import type { CampaignMeta, OperationRecord, OperationState } from '@/services/validation/persistenceSchemas';
import { CAMPAIGN_TABLES, PersistenceError, asPersistenceError, type EntryRow, type StateRow, type WwDatabase } from './db';
import { newMeta, refreshMeta, versionsOf } from './meta';

export const nowIso = () => new Date().toISOString();
const sizeOfRecord = (c: CampaignRecord) => JSON.stringify(c).length;

/* ---------------- Entradas de memória (dentro de transações) ---------------- */

/** Grava/atualiza registros preservando criação e sequência; devolve a próxima sequência. */
export async function putEntries(db: WwDatabase, campaignId: string, inputs: readonly EntryInput[], seqStart: number, iso: string): Promise<{ seq: number; written: MemoryEntry[] }> {
  let seq = seqStart;
  const written: MemoryEntry[] = [];
  if (inputs.length === 0) return { seq, written };
  const existing = await db.entries.bulkGet(inputs.map((i) => [campaignId, i.id] as [string, string]));
  const rows: EntryRow[] = [];
  inputs.forEach((input, i) => {
    const prev = existing[i];
    const fresh = makeEntry(campaignId, input, prev ? prev.seq : seq++, iso);
    const entry: MemoryEntry = prev
      ? { ...fresh, createdAt: prev.createdAt, rev: prev.rev + 1, pinned: prev.pinned || fresh.pinned, importance: prev.pinned ? prev.importance : fresh.importance }
      : fresh;
    rows.push({ ...entry, ...indexOf(entry) });
    written.push(entry);
  });
  await db.entries.bulkPut(rows);
  return { seq, written };
}

/** Substitui fatos exclusivos preservando o anterior como histórico (validade fechada). */
async function applyFacts(db: WwDatabase, campaignId: string, changes: readonly FactChange[], seqStart: number, iso: string, opId: string): Promise<number> {
  let seq = seqStart;
  for (const fc of changes) {
    const rows = await db.entries.where('_ents').equals(`${campaignId}|${fc.entityId}`).toArray();
    const current = rows.filter((r) => r.campaignId === campaignId && r.data.kind === 'fact' && r.data.property === fc.property && r.data.state === 'current');
    if (current.some((r) => r.data.kind === 'fact' && String(r.data.value) === fc.value)) continue;
    for (const r of current) {
      if (r.data.kind !== 'fact') continue;
      const upd: MemoryEntry = { ...stripIndex(r), updatedAt: iso, rev: r.rev + 1, data: { ...r.data, state: 'superseded', validTo: fc.at } };
      await db.entries.put({ ...upd, ...indexOf(upd) });
    }
    const input: EntryInput = {
      id: `fact:${fc.entityId}:${fc.property}:${fc.at}:${seq}`,
      at: fc.at,
      title: `${fc.title}: ${fc.value}`,
      importance: fc.importance,
      tags: ['fato', ...fc.tags],
      entities: [fc.entityId],
      source: { kind: 'engine', ref: opId },
      refs: current.map((r) => ({ kind: 'fact' as const, id: r.id, rel: 'supersedes' as const })),
      data: { kind: 'fact', entityId: fc.entityId, property: fc.property, value: fc.value, validFrom: fc.at, validTo: null, state: 'current', exclusive: true },
    };
    seq = (await putEntries(db, campaignId, [input], seq, iso)).seq;
  }
  return seq;
}

async function putChanges(db: WwDatabase, campaignId: string, list: readonly ChangeInput[], seqStart: number): Promise<number> {
  let seq = seqStart;
  if (list.length) await db.changes.bulkPut(list.map((c) => ({ ...c, campaignId, seq: seq++ })));
  return seq;
}

/* ---------------- Diário técnico ---------------- */

export async function recordOperation(
  db: WwDatabase,
  meta: Pick<CampaignMeta, 'id' | 'revision' | 'versions'>,
  op: { id: string; type: string; state: OperationState; worldMinute: number | null; result?: string; refs?: string[]; revisionAfter?: number | null },
): Promise<void> {
  const iso = nowIso();
  const prev = await db.operations.get([meta.id, op.id]);
  const rec: OperationRecord = {
    campaignId: meta.id,
    id: op.id,
    type: op.type,
    state: op.state,
    worldMinute: op.worldMinute,
    realAt: prev?.realAt ?? iso,
    updatedAt: iso,
    versions: meta.versions,
    revisionBefore: prev?.revisionBefore ?? meta.revision,
    revisionAfter: op.revisionAfter ?? null,
    refs: (op.refs ?? []).slice(0, 40),
    result: (op.result ?? '').slice(0, 400),
    idempotencyKey: op.id,
  };
  await db.operations.put(rec);
}

/** Operações deixadas "em processamento" (aba fechada, falha) viram "interrompidas" ao abrir. */
export async function markInterrupted(db: WwDatabase, campaignId: string): Promise<OperationRecord[]> {
  const open = await db.operations.where('[campaignId+state]').anyOf([[campaignId, 'processing'], [campaignId, 'prepared']]).toArray();
  const iso = nowIso();
  for (const o of open) await db.operations.put({ ...o, state: 'interrupted', updatedAt: iso, result: o.result || 'Interrompida (aplicativo fechado antes da confirmação).' });
  return open;
}

/* ---------------- Campanhas ---------------- */

export async function listCampaigns(db: WwDatabase, opts: { includeArchived?: boolean } = {}): Promise<CampaignMeta[]> {
  const all = await db.campaigns.toArray();
  return all.filter((m) => opts.includeArchived || m.lifecycle !== 'archived').sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
}

export const getMeta = (db: WwDatabase, id: string) => db.campaigns.get(id);

/** Cria a campanha: metadados + estado + arquivo inicial, numa transação. */
export async function createCampaign(db: WwDatabase, record: CampaignRecord, extra: Partial<Pick<CampaignMeta, 'branch' | 'name'>> = {}): Promise<CampaignMeta> {
  const data = campaignSchema.parse(record);
  const iso = nowIso();
  try {
    return await db.transaction('rw', [db.campaigns, db.states, db.entries, db.changes, db.operations], async () => {
      if (await db.campaigns.get(data.id)) throw new PersistenceError('conflict', 'Já existe uma campanha com este identificador.');
      let meta: CampaignMeta = { ...newMeta(data, iso, sizeOfRecord(data)), ...extra, revision: 1 };
      const delta = deriveArchive(null, data, { nowIso: iso, operationId: `create:${data.id}`, toMinute: (d) => minuteOfDate(d) });
      const birth: EntryInput = {
        id: 'event:campaign-created',
        at: data.state.time.clock.now,
        title: `Início da campanha "${data.name}"`,
        importance: 'fundamental',
        pinned: true,
        entities: [data.protagonistId],
        tags: ['campanha', 'marco'],
        source: { kind: 'engine', ref: `create:${data.id}` },
        data: { kind: 'event', category: 'personal', until: null, count: 1, milestone: true, rulesVersion: data.rulesVersion },
      };
      let seq = (await putEntries(db, data.id, [birth, ...delta.entries], 0, iso)).seq;
      seq = await applyFacts(db, data.id, delta.facts, seq, iso, `create:${data.id}`);
      seq = await putChanges(db, data.id, delta.changes, seq);
      meta = { ...meta, memorySeq: seq };
      await db.states.put({ campaignId: data.id, revision: 1, savedAt: iso, checksum: checksumOf(data), data });
      await db.campaigns.put(meta);
      await recordOperation(db, meta, { id: `create:${data.id}`, type: 'create-campaign', state: 'committed', worldMinute: data.state.time.clock.now, revisionAfter: 1, result: 'Campanha criada.' });
      return meta;
    });
  } catch (e) {
    throw asPersistenceError(e);
  }
}

export interface LoadedCampaign {
  record: CampaignRecord;
  meta: CampaignMeta;
  revision: number;
  interrupted: OperationRecord[];
  checksumOk: boolean;
}

/**
 * Estado salvo numa versão anterior do esquema: migra ao abrir, guardando o original intacto como
 * anexo e registrando a migração (nunca perde o salvamento antigo). Devolve `true` se migrou.
 * Falha de migração não altera nada: a validação abaixo marca o problema e o modo de recuperação
 * oferece "tentar a migração de novo".
 */
async function migrateOnLoad(db: WwDatabase, id: string, row: StateRow): Promise<boolean> {
  const version = (row.data as { schemaVersion?: unknown } | null)?.schemaVersion;
  if (typeof version !== 'number' || version >= CAMPAIGN_SCHEMA_VERSION) return false;
  const { migrateCampaignEnvelope } = await import('@/services/storage/campaignMigrations');
  const res = migrateCampaignEnvelope(version, row.data);
  if (!res.campaign) return false;
  const migrated = res.campaign;
  const iso = nowIso();
  await db.transaction('rw', [db.campaigns, db.states, db.migrations, db.attachments], async () => {
    await db.attachments.put({ campaignId: id, id: `original-v${version}-${iso}`, type: 'application/json', blob: new Blob([JSON.stringify(row.data)], { type: 'application/json' }) });
    await db.states.put({ ...row, revision: row.revision + 1, savedAt: iso, data: migrated, checksum: checksumOf(migrated) });
    await db.migrations.put({ id: `mig:${id}:${iso}`, campaignId: id, kind: 'campaign-schema', from: String(version), to: String(CAMPAIGN_SCHEMA_VERSION), at: iso, status: 'done', backupId: null, message: `Migração automática ao abrir (original guardado como anexo original-v${version}).` });
    const meta = await db.campaigns.get(id);
    if (meta) await db.campaigns.put({ ...meta, revision: row.revision + 1, versions: versionsOf(migrated) });
  });
  return true;
}

/** Carrega só o essencial (metadados + estado atual). Histórico e memórias ficam sob demanda. */
export async function loadCampaign(db: WwDatabase, id: string): Promise<LoadedCampaign | { error: string; kind: 'not-found' | 'schema' | 'checksum' }> {
  const meta = await db.campaigns.get(id);
  const row = await db.states.get(id);
  if (!meta || !row) return { error: 'Campanha não encontrada no armazenamento local.', kind: 'not-found' };
  const migrated = await migrateOnLoad(db, id, row);
  if (migrated) return loadCampaign(db, id);
  const parsed = campaignSchema.safeParse(row.data);
  if (!parsed.success) {
    const issue = parsed.error.issues[0];
    await db.campaigns.put({ ...meta, lifecycle: 'damaged', integrity: { status: 'damaged', checkedAt: nowIso(), summary: `Estado inválido: ${issue?.path.join('.')}: ${issue?.message}` } });
    return { error: 'O estado salvo não passou na validação.', kind: 'schema' };
  }
  const checksumOk = checksumOf(parsed.data) === row.checksum;
  const interrupted = await markInterrupted(db, id);
  return { record: parsed.data, meta, revision: row.revision, interrupted, checksumOk };
}

export interface SaveOptions {
  expectedRevision: number;
  operationId: string;
  type: string;
  /** Registros extras (decisões/memórias registradas junto com a mudança de estado). */
  entries?: EntryInput[];
  /** Corpos integrais de capítulos concluídos (etapa 6), na mesma transação. */
  bodies?: Omit<ChapterBody, 'campaignId'>[];
}

/**
 * Grava o novo estado confirmado. Falha com `conflict` se outra aba gravou antes (revisão
 * diferente); nunca grava metade. Idempotente por `operationId`: repetir não duplica nada.
 */
export async function saveState(db: WwDatabase, next: CampaignRecord, o: SaveOptions): Promise<{ revision: number; duplicate: boolean }> {
  const data = campaignSchema.parse(next);
  const iso = nowIso();
  try {
    return await db.transaction('rw', [db.campaigns, db.states, db.entries, db.bodies, db.changes, db.operations], async () => {
      const meta = await db.campaigns.get(data.id);
      const row = await db.states.get(data.id);
      if (!meta || !row) throw new PersistenceError('not-found', 'A campanha não existe mais no armazenamento local.');
      if (meta.lifecycle === 'archived') throw new PersistenceError('policy', 'Campanha arquivada: restaure-a à lista ativa antes de jogar.');
      const done = await db.operations.get([data.id, o.operationId]);
      if (done?.state === 'committed' && done.type === o.type && done.revisionAfter === row.revision) return { revision: row.revision, duplicate: true };
      if (row.revision !== o.expectedRevision)
        throw new PersistenceError('conflict', 'Esta campanha foi alterada em outra aba ou janela. Recarregue para continuar com o estado mais recente (nada foi sobrescrito).');
      const delta = deriveArchive(row.data, data, { nowIso: iso, operationId: o.operationId, toMinute: (d) => minuteOfDate(d) });
      let seq = (await putEntries(db, data.id, [...delta.entries, ...(o.entries ?? [])], meta.memorySeq, iso)).seq;
      seq = await applyFacts(db, data.id, delta.facts, seq, iso, o.operationId);
      seq = await putChanges(db, data.id, delta.changes, seq);
      if (o.bodies?.length) await db.bodies.bulkPut(o.bodies.map((b) => chapterBodySchema.parse({ ...b, campaignId: data.id })));
      const revision = row.revision + 1;
      await db.states.put({ campaignId: data.id, revision, savedAt: iso, checksum: checksumOf(data), data });
      const updated: CampaignMeta = { ...refreshMeta(meta, data, iso, sizeOfRecord(data)), revision, memorySeq: seq };
      await db.campaigns.put(updated);
      await recordOperation(db, updated, { id: o.operationId, type: o.type, state: 'committed', worldMinute: data.state.time.clock.now, revisionAfter: revision, result: 'Confirmada.' });
      return { revision, duplicate: false };
    });
  } catch (e) {
    throw asPersistenceError(e);
  }
}

export async function updateMeta(db: WwDatabase, id: string, patch: (m: CampaignMeta) => CampaignMeta): Promise<CampaignMeta> {
  return db.transaction('rw', db.campaigns, async () => {
    const m = await db.campaigns.get(id);
    if (!m) throw new PersistenceError('not-found', 'Campanha não encontrada.');
    const next = patch(m);
    await db.campaigns.put(next);
    return next;
  });
}

/** Renomeia campanha (metadados + estado, mesma transação). Ids nunca mudam. */
export async function renameCampaign(db: WwDatabase, id: string, name: string): Promise<void> {
  const clean = name.trim().slice(0, 120);
  if (!clean) throw new PersistenceError('invalid', 'Informe um nome.');
  await db.transaction('rw', [db.campaigns, db.states], async () => {
    const m = await db.campaigns.get(id);
    const row = await db.states.get(id);
    if (!m || !row) throw new PersistenceError('not-found', 'Campanha não encontrada.');
    const data = { ...row.data, name: clean };
    await db.states.put({ ...row, revision: row.revision + 1, data, checksum: checksumOf(data) });
    await db.campaigns.put({ ...m, name: clean, revision: row.revision + 1, updatedAt: nowIso() });
  });
}

export async function setArchived(db: WwDatabase, id: string, archived: boolean): Promise<void> {
  await updateMeta(db, id, (m) => ({ ...m, lifecycle: archived ? 'archived' : m.integrity.status === 'damaged' ? 'damaged' : 'active', updatedAt: nowIso() }));
}

/** Exclui a campanha e TODOS os seus registros (sem órfãos, sem tocar em outras campanhas). */
export async function deleteCampaign(db: WwDatabase, id: string): Promise<{ removed: Record<string, number> }> {
  const removed: Record<string, number> = {};
  await db.transaction('rw', [db.campaigns, ...CAMPAIGN_TABLES.map((t) => db.table(t)), db.migrations], async () => {
    for (const t of CAMPAIGN_TABLES) removed[t] = await db.table(t).where('campaignId').equals(id).delete();
    removed.migrations = await db.migrations.where('campaignId').equals(id).delete();
    await db.campaigns.delete(id);
  });
  return { removed };
}

/** Copia todos os registros de uma campanha trocando o id da campanha (cópia/duplicação/ramificação). */
export function rekeyRecord<T extends { campaignId: string }>(row: T, newId: string): T {
  const out = { ...row, campaignId: newId } as T & Partial<{ _terms: string[]; _ents: string[]; _tags: string[] }>;
  const fix = (list?: string[]) => list?.map((x) => newId + x.slice(x.indexOf('|')));
  if (out._terms) out._terms = fix(out._terms);
  if (out._ents) out._ents = fix(out._ents);
  if (out._tags) out._tags = fix(out._tags);
  return out;
}

export function newCampaignId(): string {
  const rnd = typeof crypto !== 'undefined' && 'randomUUID' in crypto ? crypto.randomUUID().replace(/-/g, '').slice(0, 12) : Math.random().toString(36).slice(2, 14);
  return `camp-${Date.now().toString(36)}-${rnd}`;
}

/** Duplica a campanha inteira (estado, memória, checkpoints) como trajetória independente. */
export async function duplicateCampaign(db: WwDatabase, id: string, name: string): Promise<CampaignMeta> {
  const newId = newCampaignId();
  await db.transaction('rw', [db.campaigns, ...CAMPAIGN_TABLES.map((t) => db.table(t))], async () => {
    const m = await db.campaigns.get(id);
    const row = await db.states.get(id);
    if (!m || !row) throw new PersistenceError('not-found', 'Campanha não encontrada.');
    const data: CampaignRecord = { ...row.data, id: newId, name: name.trim().slice(0, 120) || `${m.name} (cópia)` };
    for (const t of CAMPAIGN_TABLES) {
      if (t === 'states' || t === 'operations') continue;
      const rows = await db.table(t).where('campaignId').equals(id).toArray();
      if (rows.length) await db.table(t).bulkPut(rows.map((r: { campaignId: string }) => rekeyRecord(r, newId)));
    }
    await db.states.put({ campaignId: newId, revision: 1, savedAt: nowIso(), checksum: checksumOf(data), data });
    await db.campaigns.put({ ...m, id: newId, name: data.name, revision: 1, createdAt: nowIso(), updatedAt: nowIso(), lifecycle: 'active', branch: null, versions: versionsOf(data) });
  });
  const meta = await db.campaigns.get(newId);
  if (!meta) throw new PersistenceError('write-failed', 'A cópia não foi criada.');
  return meta;
}

export async function getState(db: WwDatabase, id: string): Promise<CampaignRecord | null> {
  return (await db.states.get(id))?.data ?? null;
}

/** Valida e grava registros avulsos (comandos da memória), na mesma transação dos metadados. */
export async function recordEntries(db: WwDatabase, campaignId: string, inputs: readonly EntryInput[], changes: readonly ChangeInput[] = []): Promise<MemoryEntry[]> {
  const iso = nowIso();
  return db.transaction('rw', [db.campaigns, db.entries, db.changes], async () => {
    const m = await db.campaigns.get(campaignId);
    if (!m) throw new PersistenceError('not-found', 'Campanha não encontrada.');
    if (m.lifecycle === 'archived') throw new PersistenceError('policy', 'Campanha arquivada: somente leitura.');
    const { seq, written } = await putEntries(db, campaignId, inputs, m.memorySeq, iso);
    const seq2 = await putChanges(db, campaignId, changes, seq);
    await db.campaigns.put({ ...m, memorySeq: seq2, updatedAt: iso });
    return written;
  });
}

export async function updateEntry(db: WwDatabase, campaignId: string, id: string, fn: (e: MemoryEntry) => MemoryEntry, change?: ChangeInput): Promise<MemoryEntry> {
  const iso = nowIso();
  return db.transaction('rw', [db.campaigns, db.entries, db.changes], async () => {
    const m = await db.campaigns.get(campaignId);
    const row = await db.entries.get([campaignId, id]);
    if (!m || !row) throw new PersistenceError('not-found', 'Registro não encontrado.');
    if (m.lifecycle === 'archived') throw new PersistenceError('policy', 'Campanha arquivada: somente leitura.');
    const next = memoryEntrySchema.parse({ ...fn(stripIndex(row)), campaignId, id, updatedAt: iso });
    await db.entries.put({ ...next, ...indexOf(next) });
    let seq = m.memorySeq;
    if (change) seq = await putChanges(db, campaignId, [change], seq);
    await db.campaigns.put({ ...m, memorySeq: seq, updatedAt: iso });
    return next;
  });
}
