/**
 * Ações de salvamento usadas pela interface (§99–§102). Fachada fina sobre os serviços de
 * persistência que mantém a campanha aberta (campaignStore) coerente: termina gravações pendentes
 * antes de operações que reescrevem o estado e relê o estado depois.
 *
 * Nenhuma regra é calculada em componentes: eles chamam estas funções e exibem o resultado.
 */
import type { Viewer } from '@/engine/memory/visibility';
import type { SummaryLevel } from '@/services/validation/memorySchemas';
import { getCampaignRepository } from '@/services/storage/campaignRepository';
import { useCampaignStore } from '@/stores/campaignStore';
import type { MemorySource } from '@/engine/memory/commands';
import type { WwDatabase } from './db';
import * as campaignDb from './campaignDb';
import * as checkpoints from './checkpoints';
import * as transfer from './transfer';
import * as recovery from './recovery';
import * as storageInfo from './storageInfo';
import * as memoryDb from './memoryDb';
import type { IndexedDbRepository } from './idbRepository';

export class StorageUnavailableError extends Error {
  constructor() {
    super('O armazenamento local (IndexedDB) não está disponível neste navegador ou modo de navegação. Nada pode ser salvo, carregado ou importado aqui.');
  }
}

/** Banco da implementação ativa (somente IndexedDB oferece salvamentos, memória e importação). */
export async function getDb(): Promise<WwDatabase> {
  const repo = getCampaignRepository() as Partial<IndexedDbRepository>;
  if (repo.kind !== 'indexeddb' || !repo.database) throw new StorageUnavailableError();
  return repo.database();
}

export const persistenceAvailable = () => getCampaignRepository().kind === 'indexeddb';

const isOpen = (id: string) => useCampaignStore.getState().campaign?.id === id;
async function beforeRewrite(id: string) {
  if (isOpen(id)) await useCampaignStore.getState().flush();
}
async function afterRewrite(id: string) {
  if (isOpen(id)) await useCampaignStore.getState().reloadFromStorage();
}

/* ---------------- Campanhas ---------------- */

export async function listMetas(includeArchived = true) {
  return campaignDb.listCampaigns(await getDb(), { includeArchived });
}
export async function getMeta(id: string) {
  return (await getDb()).campaigns.get(id);
}
export async function rename(id: string, name: string) {
  await beforeRewrite(id);
  await campaignDb.renameCampaign(await getDb(), id, name);
  await afterRewrite(id);
}
export async function setArchived(id: string, archived: boolean) {
  if (archived && isOpen(id)) await useCampaignStore.getState().close();
  await campaignDb.setArchived(await getDb(), id, archived);
}
export async function duplicate(id: string, name: string) {
  await beforeRewrite(id);
  return campaignDb.duplicateCampaign(await getDb(), id, name);
}
export async function remove(id: string) {
  if (isOpen(id)) await useCampaignStore.getState().close();
  await getCampaignRepository().deleteCampaign(id);
}

/* ---------------- Checkpoints ---------------- */

export async function listCheckpoints(id: string) {
  return checkpoints.listCheckpoints(await getDb(), id);
}
export async function createManualSave(id: string, name: string, description: string) {
  await beforeRewrite(id);
  return checkpoints.createCheckpoint(await getDb(), id, { kind: 'manual', name, description });
}
export async function updateCheckpoint(id: string, cpId: string, patch: { name?: string; description?: string; pinned?: boolean }) {
  await checkpoints.updateCheckpoint(await getDb(), id, cpId, patch);
}
export async function deleteCheckpoint(id: string, cpId: string) {
  await checkpoints.deleteCheckpoint(await getDb(), id, cpId);
}
export async function verifyCheckpoint(id: string, cpId: string) {
  return checkpoints.verifyCheckpoint(await getDb(), id, cpId);
}
export async function restore(id: string, cpId: string, voluntary: boolean) {
  await beforeRewrite(id);
  const r = await checkpoints.restoreCheckpoint(await getDb(), id, cpId, { voluntary });
  await afterRewrite(id);
  return r;
}
export async function branch(id: string, cpId: string, name: string) {
  return checkpoints.branchCampaign(await getDb(), id, cpId, name);
}

/* ---------------- Exportação / importação ---------------- */

export async function exportToFile(id: string, o: transfer.ExportOptions) {
  await beforeRewrite(id);
  const file = await transfer.exportCampaign(await getDb(), id, o);
  downloadBlob(file.blob, file.filename);
  return file;
}
export async function readImport(file: Blob, onStage?: (s: transfer.ImportStage) => void) {
  return transfer.readImportFile(await getDb(), file, onStage);
}
export async function commitImport(p: transfer.ImportPreview, mode: transfer.ImportMode, onStage?: (s: transfer.ImportStage) => void) {
  const target = mode === 'replace' ? p.state.id : null;
  if (target) await beforeRewrite(target);
  const meta = await transfer.commitImport(await getDb(), p, mode, onStage);
  if (target) await afterRewrite(target);
  return meta;
}

/* ---------------- Recuperação e armazenamento ---------------- */

export async function diagnose(id: string) {
  return recovery.diagnose(await getDb(), id);
}
export async function validate(id: string) {
  return recovery.validateCampaign(await getDb(), id);
}
export async function exportDiagnostic(id: string) {
  const f = await recovery.exportDiagnostic(await getDb(), id);
  downloadBlob(f.blob, f.filename);
}
export async function retryMigration(id: string) {
  return recovery.retryMigration(await getDb(), id);
}
export async function storageReport() {
  return storageInfo.storageReport(await getDb());
}
export const requestPersistence = storageInfo.requestPersistence;

/* ---------------- Memória ---------------- */

/** Comandos de memória do jogador (notas, promessas…). Recusados em modo somente leitura. */
export async function memoryCommand(campaignId: string, command: unknown, source: MemorySource = 'player') {
  const s = useCampaignStore.getState();
  if (s.campaign?.id === campaignId && s.readOnlyReason) return { ok: false as const, code: 'read-only', message: s.readOnlyReason };
  return memoryDb.runMemoryCommand(await getDb(), campaignId, command, source);
}

/* ---------------- Utilidades ---------------- */

/** Entrega o arquivo ao navegador. Em ambientes que bloqueiam downloads, o navegador ignora. */
export function downloadBlob(blob: Blob, filename: string) {
  if (typeof document === 'undefined' || typeof URL.createObjectURL !== 'function') return;
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.rel = 'noopener';
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 30_000);
}

/** O que a exclusão removeria (mostrado na confirmação detalhada). */
export async function footprint(id: string) {
  const db = await getDb();
  const [meta, checkpointsN, entries, attachments] = await Promise.all([
    db.campaigns.get(id),
    db.checkpoints.where('campaignId').equals(id).count(),
    db.entries.where('campaignId').equals(id).count(),
    db.attachments.where('campaignId').equals(id).count(),
  ]);
  return { meta, checkpoints: checkpointsN, entries, attachments };
}

/* ---------------- Consultas da memória (somente leitura, já filtradas por visibilidade) ---------------- */

export async function queryEntries(campaignId: string, viewer: Viewer, f: memoryDb.EntryFilter) {
  return memoryDb.queryEntries(await getDb(), campaignId, viewer, f);
}
export async function getEntry(campaignId: string, id: string, viewer: Viewer) {
  return memoryDb.getEntry(await getDb(), campaignId, id, viewer);
}
/** Detalhe com navegação contextual: referências resolvidas, quem referencia e histórico de alterações. */
export async function entryDetail(campaignId: string, id: string, viewer: Viewer) {
  const db = await getDb();
  const entry = await memoryDb.getEntry(db, campaignId, id, viewer);
  if (!entry) return null;
  const refs = [];
  for (const r of entry.access === 'full' ? entry.entry.refs : []) {
    const v = await memoryDb.getEntry(db, campaignId, r.id, viewer);
    refs.push({ ref: r, entry: v });
  }
  const [back, changes, body] = await Promise.all([
    memoryDb.backlinks(db, campaignId, id, viewer),
    entry.access === 'full' ? memoryDb.changesOf(db, campaignId, id) : Promise.resolve([]),
    entry.entry.kind === 'chapter' && entry.access === 'full' ? memoryDb.getChapterBody(db, campaignId, id) : Promise.resolve(undefined),
  ]);
  return { entry, refs, backlinks: back, changes, body: body ?? null };
}
export async function timeline(campaignId: string, viewer: Viewer, group: memoryDb.TimelineGroup, opts: Parameters<typeof memoryDb.timelinePage>[4]) {
  return memoryDb.timelinePage(await getDb(), campaignId, viewer, group, opts);
}
export async function summarize(campaignId: string, level: SummaryLevel, start: number, end: number, label: string, viewer: Viewer) {
  return memoryDb.summarizeAndStore(await getDb(), campaignId, level, start, end, label, viewer);
}
