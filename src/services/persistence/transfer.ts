/**
 * Exportação e importação de campanhas (§32–§36, §116–§118).
 *
 * Formato `wwrpg-campaign` v1 (JSON; opcionalmente gzip nativo):
 *   { format, formatVersion, exportedAt, app, manifest, data: { meta, snapshot, checkpoints?, attachments? }, integrity }
 * O arquivo é DADO: nada é executado, HTML nunca é renderizado, valores são validados por esquema,
 * e limites de tamanho, profundidade e expansão são aplicados antes de qualquer gravação.
 */
import { APP_VERSION } from '@/app/meta';
import { ImportLimits } from '@/data/rules/memoryRules';
import { cyrb53 } from '@/engine/memory/checksum';
import { indexOf } from '@/engine/memory/records';
import { checksumOf } from '@/engine/memory/checksum';
import { CAMPAIGN_SCHEMA_VERSION, type CampaignRecord } from '@/services/validation/creationSchemas';
import { changeRecordSchema, chapterBodySchema, memoryEntrySchema, MEMORY_SCHEMA_VERSION, type ChangeRecord, type ChapterBody, type MemoryEntry } from '@/services/validation/memorySchemas';
import {
  EXPORT_FORMAT, EXPORT_FORMAT_VERSION, campaignMetaSchema, checkpointSchema,
  type CampaignMeta, type Checkpoint, type MigrationRecord,
} from '@/services/validation/persistenceSchemas';
import { getPortrait, putPortrait } from '@/services/storage/portraitStore';
import { z } from 'zod';
import { blobToBytes, gunzipText, gzipText, hasCompression, isGzip } from './codec';
import { PersistenceError, asPersistenceError, type WwDatabase } from './db';
import { newCampaignId, nowIso, recordOperation, rekeyRecord } from './campaignDb';
import { createCheckpoint, readSnapshot, SNAPSHOT_FORMAT, type Snapshot } from './checkpoints';
import { policyFromRules, summaryOf, versionsOf } from './meta';

export interface ExportOptions {
  includeCheckpoints: boolean;
  includeAttachments: boolean;
  compress: boolean;
}

interface ExportedCheckpoint {
  header: Checkpoint;
  encoding: 'json' | 'gzip-base64';
  data: string;
}

interface ExportedAttachment {
  id: string;
  type: string;
  base64: string;
  role: 'portrait' | 'attachment';
}

export interface ExportFile {
  format: typeof EXPORT_FORMAT;
  formatVersion: number;
  exportedAt: string;
  app: { name: 'Wizarding World RPG'; version: string };
  manifest: {
    campaignId: string;
    name: string;
    protagonistName: string;
    worldDate: CampaignMeta['currentDate'];
    versions: CampaignMeta['versions'];
    counts: Record<string, number>;
    includes: { checkpoints: boolean; attachments: boolean };
    notice: string;
  };
  data: { meta: CampaignMeta; snapshot: Snapshot; checkpoints: ExportedCheckpoint[]; attachments: ExportedAttachment[] };
  integrity: { algorithm: 'cyrb53'; checksum: string; note: string };
}

const b64 = {
  encode(bytes: Uint8Array): string {
    let s = '';
    for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
    return btoa(s);
  },
  decode(text: string): Uint8Array {
    const bin = atob(text);
    const out = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
    return out;
  },
};

/** Nenhuma chave de credencial pode sair no arquivo (§32, §118). */
const CREDENTIAL_KEY = /(api[_-]?key|password|senha|token|credential|authorization)/i;
export function findCredentialKeys(value: unknown, path = '', out: string[] = [], depth = 0): string[] {
  if (depth > ImportLimits.maxDepth || value === null || typeof value !== 'object') return out;
  if (Array.isArray(value)) {
    value.forEach((v, i) => findCredentialKeys(v, `${path}[${i}]`, out, depth + 1));
    return out;
  }
  for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
    if (CREDENTIAL_KEY.test(k)) out.push(`${path}.${k}`);
    findCredentialKeys(v, `${path}.${k}`, out, depth + 1);
  }
  return out;
}

export async function exportCampaign(db: WwDatabase, campaignId: string, o: ExportOptions): Promise<{ blob: Blob; filename: string; bytes: number; compressed: boolean }> {
  const meta = await db.campaigns.get(campaignId);
  if (!meta) throw new PersistenceError('not-found', 'Campanha não encontrada.');
  const snapshot = await readSnapshot(db, campaignId);
  const checkpoints: ExportedCheckpoint[] = [];
  if (o.includeCheckpoints) {
    const headers = await db.checkpoints.where('campaignId').equals(campaignId).toArray();
    for (const h of headers) {
      const blob = await db.checkpointBlobs.get([campaignId, h.id]);
      if (!blob) continue;
      checkpoints.push(typeof blob.payload === 'string' ? { header: h, encoding: 'json', data: blob.payload } : { header: h, encoding: 'gzip-base64', data: b64.encode(blob.payload) });
    }
  }
  const attachments: ExportedAttachment[] = [];
  if (o.includeAttachments) {
    const key = snapshot.state.state.protagonist.portrait.uploadKey;
    if (snapshot.state.state.protagonist.portrait.kind === 'upload' && key) {
      const blob = await getPortrait(key);
      if (blob) attachments.push({ id: key, type: blob.type || 'image/webp', base64: b64.encode(await blobToBytes(blob)), role: 'portrait' });
    }
    for (const a of await db.attachments.where('campaignId').equals(campaignId).toArray()) {
      attachments.push({ id: a.id, type: a.type, base64: b64.encode(await blobToBytes(a.blob)), role: 'attachment' });
    }
  }
  const data = { meta, snapshot, checkpoints, attachments };
  const leaked = findCredentialKeys(data);
  if (leaked.length) throw new PersistenceError('invalid', `Exportação bloqueada: campos com aparência de credencial (${leaked.slice(0, 3).join(', ')}).`);
  const dataText = JSON.stringify(data);
  const file: Omit<ExportFile, 'data'> & { data: '__DATA__' } = {
    format: EXPORT_FORMAT,
    formatVersion: EXPORT_FORMAT_VERSION,
    exportedAt: nowIso(),
    app: { name: 'Wizarding World RPG', version: APP_VERSION },
    manifest: {
      campaignId,
      name: meta.name,
      protagonistName: meta.protagonistName,
      worldDate: snapshot.state.world.currentDate,
      versions: versionsOf(snapshot.state),
      counts: { entries: snapshot.entries.length, bodies: snapshot.bodies.length, changes: snapshot.changes.length, checkpoints: checkpoints.length, attachments: attachments.length },
      includes: { checkpoints: o.includeCheckpoints, attachments: o.includeAttachments },
      notice: 'Este arquivo pode conter textos pessoais escritos pelo jogador (notas, diário, nomes). Não contém chaves de API, senhas nem credenciais.',
    },
    data: '__DATA__',
    integrity: { algorithm: 'cyrb53', checksum: `c53-${cyrb53(dataText)}`, note: 'Detecta corrupção acidental; não protege contra edição intencional.' },
  };
  // Monta o texto sem duplicar o conteúdo grande em memória mais vezes que o necessário.
  const text = JSON.stringify(file).replace('"__DATA__"', dataText);
  const safeName = meta.name.normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]+/gi, '-').replace(/^-|-$/g, '').toLowerCase().slice(0, 50) || 'campanha';
  const date = new Date().toISOString().slice(0, 10);
  if (o.compress && hasCompression()) {
    const gz = await gzipText(text);
    return { blob: new Blob([gz as BlobPart], { type: 'application/gzip' }), filename: `${safeName}-${date}.wwrpg.json.gz`, bytes: gz.byteLength, compressed: true };
  }
  const blob = new Blob([text], { type: 'application/json' });
  return { blob, filename: `${safeName}-${date}.wwrpg.json`, bytes: blob.size, compressed: false };
}

/* ---------------- Importação ---------------- */

/** Verifica profundidade, números não finitos, textos e quantidade de nós sem recursão. */
export function scanStructure(root: unknown): string | null {
  const stack: [unknown, number][] = [[root, 0]];
  let nodes = 0;
  while (stack.length) {
    const [v, depth] = stack.pop()!;
    if (depth > ImportLimits.maxDepth) return `Estrutura aninhada demais (mais de ${ImportLimits.maxDepth} níveis).`;
    if (typeof v === 'number' && !Number.isFinite(v)) return 'O arquivo contém números inválidos (infinitos).';
    if (typeof v === 'string' && v.length > ImportLimits.maxStringChars) return 'O arquivo contém um texto grande demais.';
    if (v && typeof v === 'object') {
      nodes += 1;
      if (nodes > ImportLimits.maxRecords * 8) return 'O arquivo tem registros demais.';
      for (const child of Array.isArray(v) ? v : Object.values(v as Record<string, unknown>)) stack.push([child, depth + 1]);
    }
  }
  return null;
}

const snapshotLoose = z.object({
  format: z.literal(SNAPSHOT_FORMAT),
  version: z.literal(1),
  revision: z.number().int().min(0),
  memorySeq: z.number().int().min(0),
  state: z.record(z.string(), z.unknown()),
  entries: z.array(memoryEntrySchema).max(ImportLimits.maxRecords),
  bodies: z.array(chapterBodySchema).max(ImportLimits.maxRecords),
  changes: z.array(changeRecordSchema).max(ImportLimits.maxRecords),
});

const fileSchema = z.object({
  format: z.literal(EXPORT_FORMAT),
  formatVersion: z.number().int().min(1),
  exportedAt: z.string().max(40),
  app: z.object({ name: z.string().max(60), version: z.string().max(20) }),
  manifest: z.object({ campaignId: z.string().max(64), name: z.string().max(120), protagonistName: z.string().max(160), counts: z.record(z.string(), z.number().int().min(0)) }).loose(),
  data: z.object({
    meta: z.record(z.string(), z.unknown()),
    snapshot: z.unknown(),
    checkpoints: z.array(z.object({ header: checkpointSchema, encoding: z.enum(['json', 'gzip-base64']), data: z.string() })).max(200),
    attachments: z.array(z.object({ id: z.string().max(80).regex(/^[a-z0-9][a-z0-9:_.-]*$/i), type: z.string().max(60).regex(/^image\/(png|jpeg|webp|gif)$/), base64: z.string().max(20_000_000), role: z.enum(['portrait', 'attachment']) })).max(50),
  }),
  integrity: z.object({ algorithm: z.literal('cyrb53'), checksum: z.string().max(40) }).loose(),
});

export interface ImportPreview {
  file: z.infer<typeof fileSchema>;
  state: CampaignRecord;
  entries: MemoryEntry[];
  bodies: ChapterBody[];
  changes: ChangeRecord[];
  checkpoints: { header: Checkpoint; payload: string | Uint8Array }[];
  attachments: ExportedAttachment[];
  meta: CampaignMeta;
  migratedFrom: number | null;
  existing: CampaignMeta | null;
  warnings: string[];
  summary: { name: string; protagonist: string; date: string; rank: string; counts: Record<string, number>; appVersion: string; exportedAt: string };
}

export type ImportStage = 'reading' | 'decompressing' | 'parsing' | 'validating' | 'migrating' | 'checking' | 'writing';

/** Passos 1–9 do fluxo (§34): até a prévia. Nada é gravado aqui. */
export async function readImportFile(db: WwDatabase, input: Blob, onStage: (s: ImportStage) => void = () => {}): Promise<ImportPreview> {
  if (input.size > ImportLimits.maxFileBytes) throw new PersistenceError('invalid', `Arquivo grande demais (${Math.round(input.size / 1048576)} MB; limite ${Math.round(ImportLimits.maxFileBytes / 1048576)} MB).`);
  onStage('reading');
  const bytes = await blobToBytes(input);
  let text: string;
  if (isGzip(bytes)) {
    onStage('decompressing');
    text = await gunzipText(bytes, ImportLimits.maxExpandedBytes);
  } else {
    text = new TextDecoder('utf-8', { fatal: false }).decode(bytes);
  }
  onStage('parsing');
  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch {
    throw new PersistenceError('invalid', 'O arquivo não é um JSON válido (incompleto ou de outro formato).');
  }
  const structural = scanStructure(raw);
  if (structural) throw new PersistenceError('invalid', structural);
  const head = raw as { format?: unknown; formatVersion?: unknown };
  if (head?.format !== EXPORT_FORMAT) throw new PersistenceError('invalid', 'Este arquivo não é uma campanha exportada do Wizarding World RPG.');
  if (typeof head.formatVersion === 'number' && head.formatVersion > EXPORT_FORMAT_VERSION)
    throw new PersistenceError('invalid', `O arquivo foi criado por uma versão mais nova do jogo (formato ${head.formatVersion}). Atualize o jogo para importá-lo.`);
  onStage('validating');
  const parsed = fileSchema.safeParse(raw);
  if (!parsed.success) {
    const i = parsed.error.issues[0];
    throw new PersistenceError('invalid', `Manifesto ou estrutura inválidos (${i?.path.slice(0, 5).join('.')}: ${i?.message}).`);
  }
  const f = parsed.data;
  const checksum = `c53-${cyrb53(JSON.stringify((raw as { data: unknown }).data))}`;
  const warnings: string[] = [];
  if (checksum !== f.integrity.checksum) throw new PersistenceError('invalid', 'A soma de verificação não confere: o arquivo foi corrompido ou alterado. Nada foi importado.');
  const snap = snapshotLoose.safeParse(f.data.snapshot);
  if (!snap.success) {
    const i = snap.error.issues[0];
    throw new PersistenceError('invalid', `Dados da campanha inválidos (${i?.path.slice(0, 5).join('.')}: ${i?.message}).`);
  }
  if (snap.data.entries.some((e) => e.schemaVersion > MEMORY_SCHEMA_VERSION)) throw new PersistenceError('invalid', 'A memória do arquivo usa uma estrutura mais nova que esta versão do jogo.');
  onStage('migrating');
  const stateRaw = snap.data.state as { schemaVersion?: unknown };
  const { migrateCampaignEnvelope } = await import('@/services/storage/campaignMigrations');
  const mig = migrateCampaignEnvelope(stateRaw.schemaVersion, stateRaw);
  if (!mig.campaign) throw new PersistenceError('invalid', `Estado incompatível: ${mig.error ?? 'versão desconhecida'}.`);
  if (mig.migratedFrom !== null) warnings.push(`Campanha da versão de esquema ${mig.migratedFrom} migrada para ${CAMPAIGN_SCHEMA_VERSION} (valores ausentes tratados como desconhecidos, nada inventado).`);
  onStage('checking');
  const checkpoints: ImportPreview['checkpoints'] = [];
  for (const c of f.data.checkpoints) {
    const payload = c.encoding === 'json' ? c.data : b64.decode(c.data);
    if (typeof payload !== 'string' && !isGzip(payload)) {
      warnings.push(`Checkpoint "${c.header.name}" ignorado (conteúdo inválido).`);
      continue;
    }
    checkpoints.push({ header: c.header, payload });
  }
  const metaParsed = campaignMetaSchema.safeParse(f.data.meta);
  const state = mig.campaign;
  const base = metaParsed.success ? metaParsed.data : null;
  if (!base) warnings.push('Metadados do arquivo incompletos: foram recriados a partir do estado.');
  const s = summaryOf(state);
  const meta: CampaignMeta = {
    ...(base ?? {
      id: state.id, name: state.name, lifecycle: 'active', ended: 'no', protagonistId: state.protagonistId, protagonistName: s.protagonistName, portrait: s.portrait, house: s.house, eraLabel: s.eraLabel,
      startDate: state.world.startDate, currentDate: state.world.currentDate, age: s.age, rank: s.rank, attributeTotal: s.attributeTotal, createdAt: state.createdAt, updatedAt: nowIso(), lastSavedAt: nowIso(),
      playTimeMs: 0, chapters: 0, versions: versionsOf(state), integrity: { status: 'ok', checkedAt: nowIso(), summary: '' }, revision: 0, memorySeq: snap.data.memorySeq, policy: policyFromRules(state.settings.rules.saving), branch: null, sizeBytes: 0,
    }),
    lifecycle: 'active',
  };
  // Consistência interna: todos os registros precisam pertencer à campanha do arquivo.
  const foreign = snap.data.entries.filter((e) => e.campaignId !== state.id).length;
  if (foreign > 0) throw new PersistenceError('invalid', `${foreign} registro(s) pertencem a outra campanha: arquivo inconsistente.`);
  const existing = (await db.campaigns.get(state.id)) ?? null;
  return {
    file: f,
    state,
    entries: snap.data.entries,
    bodies: snap.data.bodies,
    changes: snap.data.changes,
    checkpoints,
    attachments: f.data.attachments,
    meta,
    migratedFrom: mig.migratedFrom,
    existing,
    warnings,
    summary: {
      name: state.name,
      protagonist: s.protagonistName,
      date: `${state.world.currentDate.day}/${state.world.currentDate.month}/${state.world.currentDate.year}`,
      rank: s.rank,
      counts: { registros: snap.data.entries.length, textos: snap.data.bodies.length, alterações: snap.data.changes.length, checkpoints: checkpoints.length, anexos: f.data.attachments.length },
      appVersion: f.app.version,
      exportedAt: f.exportedAt,
    },
  };
}

export type ImportMode = 'new' | 'copy' | 'replace';

/** Passos 10–11: confirmação e gravação consistente (uma transação). */
export async function commitImport(db: WwDatabase, p: ImportPreview, mode: ImportMode, onStage: (s: ImportStage) => void = () => {}): Promise<CampaignMeta> {
  if (mode === 'new' && p.existing) throw new PersistenceError('conflict', 'Já existe uma campanha com este identificador: escolha importar como cópia ou substituir.');
  const targetId = mode === 'copy' ? newCampaignId() : p.state.id;
  let backupId: string | null = null;
  if (mode === 'replace' && p.existing) {
    // Backup técnico antes de substituir (existe mesmo em campanhas hardcore).
    const current = await readSnapshot(db, targetId);
    backupId = (await createCheckpoint(db, targetId, { kind: 'pre-import', name: 'Antes de importar arquivo', pinned: true, snapshot: current })).id;
  }
  onStage('writing');
  const state: CampaignRecord = { ...p.state, id: targetId, name: mode === 'copy' ? `${p.state.name} (importada)`.slice(0, 120) : p.state.name };
  const iso = nowIso();
  const rekey = <T extends { campaignId: string }>(r: T) => (mode === 'copy' ? rekeyRecord(r, targetId) : r);
  const entries = p.entries.map((e) => rekey(e));
  const keepCheckpoints = mode === 'replace' ? await db.checkpoints.where('campaignId').equals(targetId).toArray() : [];
  try {
    await db.transaction('rw', [db.campaigns, db.states, db.entries, db.bodies, db.changes, db.checkpoints, db.checkpointBlobs, db.migrations, db.operations], async () => {
      if (mode === 'replace') {
        await db.entries.where('campaignId').equals(targetId).delete();
        await db.bodies.where('campaignId').equals(targetId).delete();
        await db.changes.where('campaignId').equals(targetId).delete();
      }
      await db.entries.bulkPut(entries.map((e) => ({ ...e, ...indexOf(e) })));
      await db.bodies.bulkPut(p.bodies.map(rekey));
      await db.changes.bulkPut(p.changes.map(rekey));
      for (const c of p.checkpoints) {
        if (keepCheckpoints.some((k) => k.id === c.header.id)) continue;
        await db.checkpoints.put(rekey(c.header));
        // Conteúdo de checkpoint de outra campanha: guardado como veio; ao restaurar ele é verificado e recebe o id certo.
        await db.checkpointBlobs.put({ campaignId: targetId, id: c.header.id, payload: c.payload });
      }
      const prevRevision = p.existing?.revision ?? 0;
      const revision = prevRevision + 1;
      await db.states.put({ campaignId: targetId, revision, savedAt: iso, checksum: checksumOf(state), data: state });
      const memorySeq = Math.max(p.meta.memorySeq, ...entries.map((e) => e.seq + 1), 0);
      const meta: CampaignMeta = { ...p.meta, id: targetId, name: state.name, revision, memorySeq, updatedAt: iso, lastSavedAt: iso, lifecycle: 'active', versions: versionsOf(state), integrity: { status: 'ok', checkedAt: iso, summary: 'Importada e validada.' } };
      await db.campaigns.put(meta);
      if (p.migratedFrom !== null) {
        const rec: MigrationRecord = { id: `mig:${targetId}:${iso}`, campaignId: targetId, kind: 'campaign-schema', from: String(p.migratedFrom), to: String(CAMPAIGN_SCHEMA_VERSION), at: iso, status: 'done', backupId, message: 'Migração durante a importação.' };
        await db.migrations.put(rec);
      }
      await recordOperation(db, meta, { id: `import:${iso}`, type: `import-${mode}`, state: 'committed', worldMinute: state.state.time.clock.now, revisionAfter: revision, refs: backupId ? [backupId] : [], result: `Importada (${mode}).` });
    });
  } catch (e) {
    throw asPersistenceError(e);
  }
  for (const a of p.attachments) {
    const blob = new Blob([b64.decode(a.base64) as BlobPart], { type: a.type });
    if (a.role === 'portrait') await putPortrait(a.id, blob);
    else await db.attachments.put({ campaignId: targetId, id: a.id, type: a.type, blob });
  }
  const meta = await db.campaigns.get(targetId);
  if (!meta) throw new PersistenceError('write-failed', 'A importação não foi confirmada.');
  return meta;
}
